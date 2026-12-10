import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Cpu,
  Crown,
  Gift,
  Layers,
  Leaf,
  Package,
  Recycle,
  ShieldAlert,
  Sparkles,
  Sprout,
  Wine,
  Wrench,
  XCircle,
} from 'lucide-react';
import { canRedeemPerk, formatUgx, getUserLevel } from '../lib/takaRules';
import { t, type LanguageCode } from '../lib/i18n';
import type { LessonItem, Profile, RewardsPayload } from '../types/taka';
import { Badge, Button, Card, Chip, EmptyState, Modal, ProgressRing } from './ui';

interface LearnRewardsViewProps {
  profile: Profile | null;
  lessons: LessonItem[];
  rewards: RewardsPayload | null;
  language: LanguageCode;
  onSubmitQuiz: (
    lessonId: number,
    answers: number[],
  ) => Promise<{
    score: number;
    total: number;
    passed: boolean;
    bonusAwarded: number;
    alreadyCompleted: boolean;
    feedback: Array<{
      questionId: number;
      correct: boolean;
      correctIndex: number;
      explanation: string;
    }>;
  }>;
  onRedeemPerk: (
    perkId: string,
    recipientNote: string,
  ) => Promise<{
    redemption: { voucherCode: string; perkTitle: string };
    newPointsBalance: number;
  }>;
  onOpenAuth: () => void;
  requestedSubTab?: 'guide' | 'rewards';
  subTabSignal?: number;
}

const LESSON_ICON_MAP: Record<string, typeof Package> = {
  plastic: Package,
  paper: Layers,
  glass: Wine,
  metal: Wrench,
  organic: Leaf,
  ewaste: Cpu,
  hazardous: ShieldAlert,
};

const BIN_STYLES: Record<
  string,
  { borderTop: string; iconBg: string; binLabel: string }
> = {
  plastic: {
    borderTop: 'border-t-4 border-t-[#1B7F3B]',
    iconBg: 'bg-[#EAF6EE] dark:bg-emerald-950/70 text-[#1B7F3B] dark:text-emerald-300',
    binLabel: 'Yellow / Bottle Sack',
  },
  paper: {
    borderTop: 'border-t-4 border-t-[#0284C7]',
    iconBg: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300',
    binLabel: 'Blue / Dry Carton Bin',
  },
  glass: {
    borderTop: 'border-t-4 border-t-[#0D9488]',
    iconBg: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300',
    binLabel: 'Teal / Crate Bin',
  },
  metal: {
    borderTop: 'border-t-4 border-t-[#FFC72C]',
    iconBg: 'bg-[#FFF6DB] dark:bg-amber-950/70 text-[#7A5200] dark:text-amber-300',
    binLabel: 'Gold / Scrap Bin',
  },
  organic: {
    borderTop: 'border-t-4 border-t-[#1B7F3B]',
    iconBg: 'bg-[#EAF6EE] dark:bg-emerald-950/70 text-[#1B7F3B] dark:text-emerald-300',
    binLabel: 'Green / Compost Bucket',
  },
  ewaste: {
    borderTop: 'border-t-4 border-t-[#6366F1]',
    iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300',
    binLabel: 'Drop-off / E-Waste Box',
  },
  hazardous: {
    borderTop: 'border-t-4 border-t-[#D9622B]',
    iconBg: 'bg-[#FCECE5] dark:bg-orange-950/70 text-[#B44314] dark:text-orange-300',
    binLabel: 'Terracotta / Hazard Safe',
  },
};

const BADGE_ICON_MAP: Record<string, typeof Award> = {
  Sprout,
  Recycle,
  Award,
  Crown,
};

const LEVELS: Array<'Seedling' | 'Sorter' | 'Eco Champion'> = [
  'Seedling',
  'Sorter',
  'Eco Champion',
];

export function LearnRewardsView({
  profile,
  lessons,
  rewards,
  language,
  onSubmitQuiz,
  onRedeemPerk,
  onOpenAuth,
  requestedSubTab,
  subTabSignal = 0,
}: LearnRewardsViewProps) {
  const [activeTab, setActiveTab] = useState<'guide' | 'rewards'>(requestedSubTab ?? 'guide');

  useEffect(() => {
    if (subTabSignal > 0 && requestedSubTab) {
      setActiveTab(requestedSubTab);
    }
  }, [subTabSignal, requestedSubTab]);
  const [activeLesson, setActiveLesson] = useState<LessonItem | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<{
    score: number;
    total: number;
    passed: boolean;
    bonusAwarded: number;
    alreadyCompleted: boolean;
    feedback: Array<{
      questionId: number;
      correct: boolean;
      correctIndex: number;
      explanation: string;
    }>;
  } | null>(null);
  const [quizBusy, setQuizBusy] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  const [redeemPhone, setRedeemPhone] = useState(profile?.phone ?? '');
  const [redeemBusyId, setRedeemBusyId] = useState<string | null>(null);
  const [redeemFeedback, setRedeemFeedback] = useState<string | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  const [imgFallback, setImgFallback] = useState(false);

  const openQuizModal = (lesson: LessonItem) => {
    setActiveLesson(lesson);
    setSelectedAnswers({});
    setQuizResult(null);
    setQuizError(null);
  };

  const handleQuizSubmit = async () => {
    if (!activeLesson) return;
    if (!profile) {
      onOpenAuth();
      return;
    }
    const answers = activeLesson.questions.map((_, idx) => selectedAnswers[idx] ?? -1);
    if (answers.some((a) => a < 0)) {
      setQuizError('Please answer every question before submitting.');
      return;
    }

    setQuizError(null);
    setQuizBusy(true);
    try {
      const res = await onSubmitQuiz(activeLesson.id, answers);
      setQuizResult(res);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Unable to submit quiz.');
    } finally {
      setQuizBusy(false);
    }
  };

  const handleRedeem = async (perkId: string) => {
    if (!profile) {
      onOpenAuth();
      return;
    }
    setRedeemError(null);
    setRedeemFeedback(null);
    setRedeemBusyId(perkId);
    try {
      const res = await onRedeemPerk(perkId, redeemPhone);
      setRedeemFeedback(
        `Redeemed ${res.redemption.perkTitle}. Voucher code: ${res.redemption.voucherCode}`,
      );
    } catch (err) {
      setRedeemError(err instanceof Error ? err.message : 'Could not redeem perk.');
    } finally {
      setRedeemBusyId(null);
    }
  };

  const pointsBalance = profile ? profile.points : rewards?.pointsBalance ?? 0;
  const levelInfo = getUserLevel(pointsBalance);

  return (
    <div className="space-y-6">
      {/* Header Banner with Progress Ring & Level Tier */}
      <Card padding="none" ankoleAccent>
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div>
              <div className="text-xs font-semibold text-[#1B7F3B] dark:text-emerald-400">
                Kasasiro Connect Academy · English &amp; Luganda [Luganda review]
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-[#1F2937] dark:text-slate-100 mt-1.5 text-balance">
                {t(language, 'sortingGuideTitle')} &amp; Rewards Hub
              </h1>
              <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 mt-2 max-w-2xl leading-relaxed">
                Sort waste cleanly with Kampala bin rules, pass quick quizzes for bonus points, level up from Seedling to Eco Champion, and redeem mobile airtime or compost perks.
              </p>
            </div>

            {/* Level Progress & Ring */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#F8FAF5] dark:bg-slate-800/70 border border-[#DDE5D7] dark:border-slate-700">
              <ProgressRing
                percent={levelInfo.progressPercent}
                label={`${levelInfo.level} · ${pointsBalance.toLocaleString()} pts`}
                sublabel={
                  levelInfo.nextLevel
                    ? `${levelInfo.pointsToNext} pts to ${levelInfo.nextLevel}`
                    : 'Top Kampala Eco Champion'
                }
              />

              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                {LEVELS.map((tier, idx) => {
                  const active = tier === levelInfo.level;
                  return (
                    <span key={tier} className="inline-flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-1 rounded-lg ${
                          active
                            ? 'bg-[#FFC72C] text-[#1F2937]'
                            : 'bg-white dark:bg-slate-900 text-[#4B5563] dark:text-slate-400 border border-[#DDE5D7] dark:border-slate-700'
                        }`}
                      >
                        {tier}
                      </span>
                      {idx < LEVELS.length - 1 && (
                        <span className="text-[#4B5563] dark:text-slate-500" aria-hidden="true">
                          &gt;
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Sub-tab Chips */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Chip
                selected={activeTab === 'guide'}
                onClick={() => setActiveTab('guide')}
                icon={<BookOpen className="w-4 h-4" aria-hidden="true" />}
              >
                Sorting Bins &amp; Quizzes
              </Chip>
              <Chip
                selected={activeTab === 'rewards'}
                onClick={() => setActiveTab('rewards')}
                icon={<Gift className="w-4 h-4" aria-hidden="true" />}
              >
                {t(language, 'rewardsTitle')} ({pointsBalance} pts)
              </Chip>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[220px] bg-[#E8EFE5] dark:bg-slate-800">
            {!imgFallback ? (
              <img
                src="/src/assets/images/sorting_station_preview_1796937169617.jpg"
                alt="Clean household waste sorting baskets for plastic, cardboard, and organic scraps in Kampala"
                referrerPolicy="no-referrer"
                onError={() => setImgFallback(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#1B7F3B] dark:text-emerald-400">
                <Recycle className="w-10 h-10 mb-2" aria-hidden="true" />
                <span className="text-sm font-semibold">Clean 3-Basket Household Sorting</span>
              </div>
            )}
          </div>
        </div>
      </Card>

      {activeTab === 'guide' ? (
        lessons.length === 0 ? (
          <Card>
            <EmptyState
              icon={<BookOpen className="w-6 h-6" aria-hidden="true" />}
              title="No sorting lessons loaded"
              description="Refresh in a moment to view the Kampala sorting guides."
            />
          </Card>
        ) : (
          <section
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
            data-testid="sorting-guide-grid"
          >
            {lessons.map((lesson) => {
              const Icon = LESSON_ICON_MAP[lesson.wasteType] ?? Package;
              const binStyle = BIN_STYLES[lesson.wasteType] ?? BIN_STYLES.plastic;
              const passed = Boolean(lesson.completion?.passed);

              return (
                <Card
                  key={lesson.id}
                  padding="md"
                  className={`flex flex-col justify-between gap-4 ${binStyle.borderTop}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${binStyle.iconBg}`}
                        >
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <span className="text-xs font-semibold text-[#4B5563] dark:text-slate-400">
                          {binStyle.binLabel}
                        </span>
                      </div>

                      {passed ? (
                        <Badge
                          tone="green"
                          icon={<CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          Passed
                        </Badge>
                      ) : (
                        <Badge tone="yellow">+{lesson.pointsReward} pts</Badge>
                      )}
                    </div>

                    <div>
                      <h2 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100">
                        {lesson.title}
                      </h2>
                      {lesson.titleLg && (
                        <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400 mt-0.5">
                          Luganda: {lesson.titleLg} [Luganda review]
                        </div>
                      )}
                      <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-2 leading-relaxed">
                        {lesson.summary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#DDE5D7] dark:border-slate-800 space-y-2.5 text-xs">
                      <div>
                        <div className="font-semibold text-[#1B7F3B] dark:text-emerald-400 mb-1">
                          Do
                        </div>
                        <ul className="space-y-1 text-[#1F2937] dark:text-slate-200">
                          {lesson.dos.map((d, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-[#1B7F3B] dark:text-emerald-400 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{d}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <div className="font-semibold text-[#D9622B] dark:text-orange-400 mb-1">
                          Don&apos;t
                        </div>
                        <ul className="space-y-1 text-[#4B5563] dark:text-slate-300">
                          {lesson.donts.map((d, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <XCircle
                                className="w-3.5 h-3.5 text-[#D9622B] dark:text-orange-400 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{d}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-2 border-t border-[#DDE5D7] dark:border-slate-800">
                        <span className="font-semibold text-[#1F2937] dark:text-slate-100">
                          Where does it go?{' '}
                        </span>
                        <span className="text-[#4B5563] dark:text-slate-300">
                          {lesson.whereItGoes}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Button
                    variant={passed ? 'secondary' : 'primary'}
                    fullWidth
                    onClick={() => openQuizModal(lesson)}
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    {passed ? 'Review Lesson Quiz' : `Take Quiz (+${lesson.pointsReward} pts)`}
                  </Button>
                </Card>
              );
            })}
          </section>
        )
      ) : (
        <div className="space-y-6">
          {/* Perks + Badges + Leaderboard */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Card className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DDE5D7] dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100">
                    Redeem Points for Perks
                  </h2>
                  <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
                    Mocked Kampala partner perks issue instant voucher codes.
                  </p>
                </div>
                <Badge tone="green">{pointsBalance.toLocaleString()} pts available</Badge>
              </div>

              <div>
                <label
                  htmlFor="redeem-phone"
                  className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                >
                  Mobile Number / Delivery Note for Voucher
                </label>
                <input
                  id="redeem-phone"
                  type="text"
                  placeholder="e.g. 0772 104 512"
                  value={redeemPhone}
                  onChange={(e) => setRedeemPhone(e.target.value)}
                  className="w-full sm:max-w-xs min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                />
              </div>

              {redeemError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FCECE5] dark:bg-orange-950/60 border border-[#D9622B] text-sm text-[#7C2D12] dark:text-orange-200"
                >
                  {redeemError}
                </div>
              )}
              {redeemFeedback && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-[#EAF6EE] dark:bg-emerald-950/60 border border-[#1B7F3B] text-sm text-[#14532D] dark:text-emerald-200 font-medium"
                >
                  {redeemFeedback}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" data-testid="perks-grid">
                {(rewards?.perks ?? []).map((perk) => {
                  const affordable =
                    Boolean(profile) && canRedeemPerk(pointsBalance, perk.pointsCost);
                  return (
                    <div
                      key={perk.id}
                      className="p-4 rounded-xl border border-[#DDE5D7] dark:border-slate-800 bg-[#F8FAF5] dark:bg-slate-800/50 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs text-[#4B5563] dark:text-slate-400">
                          <span>{perk.provider}</span>
                          <span className="font-mono-num font-semibold text-[#1F2937] dark:text-slate-100">
                            {formatUgx(perk.valueUgx)}
                          </span>
                        </div>
                        <div className="text-base font-bold font-display text-[#1F2937] dark:text-slate-100 mt-1">
                          {perk.title}
                        </div>
                        <p className="text-xs text-[#4B5563] dark:text-slate-300 mt-1">
                          {perk.description}
                        </p>
                      </div>

                      <Button
                        variant={!profile || affordable ? 'primary' : 'secondary'}
                        fullWidth
                        disabled={redeemBusyId === perk.id || (Boolean(profile) && !affordable)}
                        onClick={() => handleRedeem(perk.id)}
                      >
                        <Gift className="w-4 h-4" aria-hidden="true" />
                        {redeemBusyId === perk.id
                          ? 'Issuing...'
                          : !profile
                            ? `Sign in (${perk.pointsCost} pts)`
                            : affordable
                              ? `Redeem · ${perk.pointsCost} pts`
                              : `Need ${perk.pointsCost} pts`}
                      </Button>
                    </div>
                  );
                })}
              </div>

              {(rewards?.redemptions.length ?? 0) > 0 && (
                <div className="pt-4 border-t border-[#DDE5D7] dark:border-slate-800">
                  <h3 className="text-sm font-bold font-display text-[#1F2937] dark:text-slate-100 mb-2">
                    Your Issued Vouchers
                  </h3>
                  <ul className="divide-y divide-[#DDE5D7] dark:divide-slate-800 text-sm">
                    {rewards!.redemptions.map((red) => (
                      <li key={red.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-medium text-[#1F2937] dark:text-slate-100">
                            {red.perkTitle}
                          </div>
                          <div className="text-xs text-[#4B5563] dark:text-slate-400">
                            {red.recipientNote}
                          </div>
                        </div>
                        <span className="font-mono-num font-bold text-[#1B7F3B] dark:text-emerald-400">
                          {red.voucherCode}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            <div className="lg:col-span-5 space-y-5">
              <Card>
                <h2 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100 pb-3 border-b border-[#DDE5D7] dark:border-slate-800">
                  Sorting Badges
                </h2>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  {(rewards?.badges ?? []).map((b) => {
                    const BadgeIcon = BADGE_ICON_MAP[b.iconName] ?? Award;
                    return (
                      <div
                        key={b.id}
                        className={`p-3.5 rounded-xl border ${
                          b.earned
                            ? 'border-[#1B7F3B] bg-[#EAF6EE] dark:bg-emerald-950/50'
                            : 'border-[#DDE5D7] dark:border-slate-800 bg-[#F8FAF5] dark:bg-slate-800/40 opacity-80'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <BadgeIcon
                            className={`w-5 h-5 ${
                              b.earned
                                ? 'text-[#1B7F3B] dark:text-emerald-400'
                                : 'text-[#4B5563] dark:text-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-mono-num text-[#4B5563] dark:text-slate-400">
                            {b.minPoints} pts
                          </span>
                        </div>
                        <div className="text-sm font-bold font-display text-[#1F2937] dark:text-slate-100 mt-2">
                          {b.name}
                        </div>
                        <p className="text-xs text-[#4B5563] dark:text-slate-300 mt-0.5">
                          {b.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <h2 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100 pb-3 border-b border-[#DDE5D7] dark:border-slate-800">
                  Kampala Area Leaderboard
                </h2>
                <ul className="divide-y divide-[#DDE5D7] dark:divide-slate-800 mt-2">
                  {(rewards?.areaLeaderboard ?? []).map((row, index) => (
                    <li key={row.area} className="py-2.5 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num text-xs font-bold text-[#4B5563] dark:text-slate-400 w-5">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div>
                          <div className="font-semibold text-[#1F2937] dark:text-slate-100">
                            {row.area}
                          </div>
                          <div className="text-xs text-[#4B5563] dark:text-slate-400">
                            {row.members} active member{row.members === 1 ? '' : 's'}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num font-bold text-[#1B7F3B] dark:text-emerald-400">
                        {row.totalPoints.toLocaleString()} pts
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>

          {profile && (rewards?.ledger.length ?? 0) > 0 && (
            <Card>
              <h2 className="text-base font-bold font-display text-[#1F2937] dark:text-slate-100 pb-3 border-b border-[#DDE5D7] dark:border-slate-800">
                Recent Points Activity
              </h2>
              <ul className="divide-y divide-[#DDE5D7] dark:divide-slate-800 mt-1 text-sm">
                {rewards!.ledger.map((item) => (
                  <li key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                    <span className="text-[#1F2937] dark:text-slate-200">{item.reason}</span>
                    <span
                      className={`font-mono-num font-bold whitespace-nowrap ${
                        item.delta >= 0
                          ? 'text-[#1B7F3B] dark:text-emerald-400'
                          : 'text-[#D9622B] dark:text-orange-400'
                      }`}
                    >
                      {item.delta >= 0 ? `+${item.delta}` : item.delta} pts
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {/* Interactive Quiz Modal */}
      <Modal
        isOpen={Boolean(activeLesson)}
        onClose={() => setActiveLesson(null)}
        title={activeLesson?.title ?? 'Sorting Check'}
        subtitle="Quick Sorting Check — instant feedback & bonus points"
      >
        {activeLesson && (
          <div className="space-y-5">
            {quizError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FCECE5] dark:bg-orange-950/60 border border-[#D9622B] text-sm text-[#7C2D12] dark:text-orange-200 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{quizError}</span>
              </div>
            )}

            {activeLesson.questions.map((q, qIdx) => {
              const feedbackItem = quizResult?.feedback.find((f) => f.questionId === q.id);
              return (
                <div key={q.id} className="space-y-2.5">
                  <div className="text-sm font-semibold text-[#1F2937] dark:text-slate-100">
                    {qIdx + 1}. {q.question}
                  </div>
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = selectedAnswers[qIdx] === optIdx;
                      const isCorrect = feedbackItem && feedbackItem.correctIndex === optIdx;
                      const isWrongSelection =
                        feedbackItem && isSelected && !feedbackItem.correct;

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={Boolean(quizResult)}
                          onClick={() =>
                            setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                          }
                          className={`w-full text-left min-h-[48px] px-3.5 py-2.5 rounded-xl border text-sm transition-colors cursor-pointer ${
                            isCorrect
                              ? 'border-[#1B7F3B] bg-[#EAF6EE] dark:bg-emerald-950/70 text-[#14532D] dark:text-emerald-200 font-semibold'
                              : isWrongSelection
                                ? 'border-[#D9622B] bg-[#FCECE5] dark:bg-orange-950/60 text-[#7C2D12] dark:text-orange-200'
                                : isSelected
                                  ? 'border-[#1B7F3B] bg-[#EAF6EE] dark:bg-emerald-950/50 text-[#1F2937] dark:text-slate-100 font-medium'
                                  : 'border-[#DDE5D7] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#1B7F3B] text-[#1F2937] dark:text-slate-200'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {feedbackItem && (
                    <p className="text-xs text-[#4B5563] dark:text-slate-300 pt-1">
                      {feedbackItem.explanation}
                    </p>
                  )}
                </div>
              );
            })}

            {quizResult ? (
              <div className="relative p-4 rounded-xl bg-[#EAF6EE] dark:bg-emerald-950/60 border border-[#1B7F3B] space-y-2.5 overflow-hidden">
                {quizResult.passed && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-1 flex justify-around kc-confetti-burst"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FFC72C]" />
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#1B7F3B]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D9622B]" />
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#FFC72C]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1B7F3B]" />
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="font-bold font-display text-[#14532D] dark:text-emerald-200 inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#FFC72C]" aria-hidden="true" />
                    Score: {quizResult.score}/{quizResult.total}
                  </span>
                  {quizResult.bonusAwarded > 0 && (
                    <span className="font-mono-num font-bold text-[#1B7F3B] dark:text-emerald-300">
                      +{quizResult.bonusAwarded} pts earned
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#14532D] dark:text-emerald-200">
                  {quizResult.passed
                    ? quizResult.alreadyCompleted
                      ? 'Lesson already completed previously. Great refresher!'
                      : 'Passed! Bonus points added to your Kasasiro Connect balance.'
                    : 'Review the explanations above and try again to earn the quiz bonus.'}
                </p>
                <Button variant="primary" fullWidth onClick={() => setActiveLesson(null)}>
                  Done
                </Button>
              </div>
            ) : (
              <Button variant="accent" fullWidth disabled={quizBusy} onClick={handleQuizSubmit}>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                {quizBusy ? 'Checking Answers...' : 'Submit Quiz Answers'}
              </Button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
