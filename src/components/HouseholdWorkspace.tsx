import { useEffect, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Leaf,
  MapPin,
  Package,
  Plus,
  ShieldAlert,
  Trash2,
  Wine,
  Wrench,
} from 'lucide-react';
import {
  KAMPALA_AREAS,
  PREFERRED_TIMES,
  WASTE_CATEGORIES,
  calculatePickupPoints,
  getAreaCoords,
  getUserLevel,
  getWasteMeta,
} from '../lib/takaRules';
import { t, type LanguageCode } from '../lib/i18n';
import type { LessonItem, PickupRequestItem, Profile } from '../types/taka';
import { KampalaMap } from './KampalaMap';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Modal,
  ProgressRing,
  Stepper,
  Timeline,
} from './ui';

interface HouseholdWorkspaceProps {
  profile: Profile | null;
  requests: PickupRequestItem[];
  lessons: LessonItem[];
  language: LanguageCode;
  onCreatePickup: (payload: {
    wasteType: string;
    estimatedKg: number;
    area: string;
    parishNote: string;
    preferredTime: string;
    lat: number;
    lng: number;
    isSorted: boolean;
    photoUrl: string;
  }) => Promise<void>;
  onCancelPickup: (id: number) => Promise<void>;
  onOpenAuth: () => void;
  onGoToLearn: () => void;
  openWizardSignal?: number;
}

const WASTE_ICONS: Record<string, typeof Package> = {
  plastic: Package,
  paper: Layers,
  glass: Wine,
  metal: Wrench,
  organic: Leaf,
  ewaste: Cpu,
  hazardous: ShieldAlert,
  mixed: Package,
};

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => reject(new Error('Could not read selected photo.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to load photo file.'));
    reader.readAsDataURL(file);
  });
}

export function HouseholdWorkspace({
  profile,
  requests,
  lessons,
  language,
  onCreatePickup,
  onCancelPickup,
  onOpenAuth,
  onGoToLearn,
  openWizardSignal = 0,
}: HouseholdWorkspaceProps) {
  const initialArea = profile?.area || 'Wandegeya';
  const initialCoords = getAreaCoords(initialArea);

  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [wasteType, setWasteType] = useState('plastic');
  const [estimatedKg, setEstimatedKg] = useState('6');
  const [area, setArea] = useState(initialArea);
  const [parishNote, setParishNote] = useState('');
  const [preferredTime, setPreferredTime] = useState(PREFERRED_TIMES[0]);
  const [isSorted, setIsSorted] = useState(true);
  const [pin, setPin] = useState<{ lat: number; lng: number }>({
    lat: initialCoords.lat,
    lng: initialCoords.lng,
  });
  const [photoUrl, setPhotoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [wizardError, setWizardError] = useState<string | null>(null);

  const myRequests = profile
    ? requests.filter((r) => r.householdId === profile.id)
    : [];
  const activeRequest = myRequests.find(
    (r) => r.status === 'open' || r.status === 'accepted',
  );
  const nextLesson =
    lessons.find((l) => !l.completion?.passed) ?? lessons[0] ?? null;

  const levelInfo = getUserLevel(profile?.points ?? 0);
  const estimatedPoints = calculatePickupPoints(
    Number(estimatedKg) || 1,
    wasteType,
    isSorted,
  );

  const openWizard = () => {
    if (!profile) {
      onOpenAuth();
      return;
    }
    const coords = getAreaCoords(profile.area || 'Wandegeya');
    setArea(profile.area || 'Wandegeya');
    setPin({ lat: coords.lat, lng: coords.lng });
    setStep(0);
    setWizardError(null);
    setWizardOpen(true);
  };

  useEffect(() => {
    if (openWizardSignal > 0 && profile) {
      const coords = getAreaCoords(profile.area || 'Wandegeya');
      setArea(profile.area || 'Wandegeya');
      setPin({ lat: coords.lat, lng: coords.lng });
      setStep(0);
      setWizardError(null);
      setWizardOpen(true);
    }
  }, [openWizardSignal, profile]);

  const handleAreaChange = (newArea: string) => {
    setArea(newArea);
    const coords = getAreaCoords(newArea);
    setPin({ lat: coords.lat, lng: coords.lng });
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : 'Unable to attach image.');
    }
  };

  const handleNextStep = () => {
    setWizardError(null);
    if (step === 0) {
      const kgNum = Number(estimatedKg);
      if (!Number.isFinite(kgNum) || kgNum < 0.5 || kgNum > 500) {
        setWizardError('Enter an estimated weight between 0.5 kg and 500 kg.');
        return;
      }
      setStep(1);
      return;
    }
    if (step === 1) {
      if (!area || !preferredTime) {
        setWizardError('Select a Kampala area and pickup window.');
        return;
      }
      setStep(2);
    }
  };

  const handleConfirmSubmit = async () => {
    setWizardError(null);
    const kgNum = Number(estimatedKg);
    if (!Number.isFinite(kgNum) || kgNum < 0.5 || kgNum > 500) {
      setWizardError('Enter an estimated weight between 0.5 kg and 500 kg.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreatePickup({
        wasteType,
        estimatedKg: kgNum,
        area,
        parishNote,
        preferredTime,
        lat: pin.lat,
        lng: pin.lng,
        isSorted,
        photoUrl,
      });
      setParishNote('');
      setPhotoUrl('');
      setWizardOpen(false);
    } catch (err) {
      setWizardError(
        err instanceof Error ? err.message : 'Failed to post pickup request.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action + Points + Next Lesson */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Big Primary CTA Card */}
        <Card ankoleAccent className="lg:col-span-6 flex flex-col justify-between gap-5">
          <div>
            <div className="text-xs font-semibold text-[#1B7F3B] dark:text-emerald-400">
              Household Home · {profile?.area ?? 'Kampala'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-[#1F2937] dark:text-slate-100 mt-1.5">
              Ready for a pickup?
            </h1>
            <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-1.5 leading-relaxed">
              Sort your waste at home, drop a pin in 3 quick steps, and earn points as soon as a Kampala collector weighs it.
            </p>
          </div>

          <div className="space-y-2">
            <Button
              variant="accent"
              fullWidth
              onClick={openWizard}
              className="min-h-[54px] text-base"
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
              <span>{t(language, 'requestPickupCta')}</span>
            </Button>
            <p className="text-xs text-center text-[#4B5563] dark:text-slate-400">
              {t(language, 'requestPickupLugandaHint')}
            </p>
          </div>
        </Card>

        {/* Points Balance + Level Ring */}
        <Card className="lg:col-span-3 flex flex-col justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#4B5563] dark:text-slate-400">
              Points Balance
            </div>
            <div className="text-3xl font-extrabold font-mono-num text-[#1B7F3B] dark:text-emerald-400 mt-1">
              {(profile?.points ?? 0).toLocaleString()} pts
            </div>
          </div>

          <ProgressRing
            percent={levelInfo.progressPercent}
            label={levelInfo.level}
            sublabel={
              levelInfo.nextLevel
                ? `${levelInfo.pointsToNext} pts to ${levelInfo.nextLevel}`
                : 'Top Kampala tier'
            }
          />
        </Card>

        {/* Next Lesson Card */}
        <Card className="lg:col-span-3 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#7A5200] dark:text-amber-300">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Next Sorting Lesson</span>
            </div>
            <h2 className="text-base font-bold font-display text-[#1F2937] dark:text-slate-100 mt-2">
              {nextLesson ? nextLesson.title : 'Sorting Mastery'}
            </h2>
            <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-1 line-clamp-2">
              {nextLesson
                ? nextLesson.summary
                : 'Review Kampala sorting tips and earn quiz bonuses.'}
            </p>
          </div>

          <Button variant="secondary" fullWidth onClick={onGoToLearn}>
            {nextLesson ? `Learn & Earn +${nextLesson.pointsReward} pts` : 'Open Learn Hub'}
          </Button>
        </Card>
      </div>

      {/* Active Request Tracker */}
      {activeRequest && (
        <Card padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-[#1B7F3B] dark:text-emerald-400">
                Active Pickup Tracker
              </span>
              <h2 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100">
                {getWasteMeta(activeRequest.wasteType).label} · ~{activeRequest.estimatedKg} kg in{' '}
                {activeRequest.area}
              </h2>
            </div>
            <Badge
              tone={activeRequest.status === 'accepted' ? 'yellow' : 'green'}
              icon={<Clock className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              {activeRequest.status === 'accepted' ? 'Collector On The Way' : 'Waiting for Collector'}
            </Badge>
          </div>

          <Timeline status={activeRequest.status} />
        </Card>
      )}

      {/* Pickup Request History */}
      <Card padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DDE5D7] dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold font-display text-[#1F2937] dark:text-slate-100">
              My Pickup Requests
            </h2>
            <p className="text-sm text-[#4B5563] dark:text-slate-400 mt-0.5">
              Follow each request from Requested to Collected.
            </p>
          </div>
          <Button variant="primary" onClick={openWizard}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Request
          </Button>
        </div>

        {!profile ? (
          <EmptyState
            icon={<Package className="w-6 h-6" aria-hidden="true" />}
            title="Sign in to track your pickups"
            description="Sign in with your phone number, Google, or the Wandegeya Household demo to post and track pickups."
            actionLabel="Sign in / Choose Demo"
            onAction={onOpenAuth}
          />
        ) : myRequests.length === 0 ? (
          <EmptyState
            icon={<Package className="w-6 h-6" aria-hidden="true" />}
            title="No pickup requests yet"
            description="Tap Request Pickup above to schedule your first sorted waste collection in Kampala."
            actionLabel="Request Pickup"
            onAction={openWizard}
          />
        ) : (
          <ul
            className="divide-y divide-[#DDE5D7] dark:divide-slate-800 mt-2"
            data-testid="household-requests-list"
          >
            {myRequests.map((req) => {
              const meta = getWasteMeta(req.wasteType);
              return (
                <li key={req.id} className="py-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          tone={
                            req.status === 'collected'
                              ? 'green'
                              : req.status === 'accepted'
                                ? 'yellow'
                                : req.status === 'cancelled'
                                  ? 'terracotta'
                                  : 'neutral'
                          }
                          icon={<CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          {req.status === 'collected'
                            ? t(language, 'collectedStatus')
                            : req.status === 'accepted'
                              ? t(language, 'onTheWayStatus')
                              : req.status === 'cancelled'
                                ? t(language, 'cancelledStatus')
                                : t(language, 'openStatus')}
                        </Badge>
                        <span className="text-xs text-[#4B5563] dark:text-slate-400">
                          {req.area} ·{' '}
                          <span className="font-mono-num">
                            {req.actualKg ? `${req.actualKg} kg actual` : `~${req.estimatedKg} kg est.`}
                          </span>{' '}
                          · {req.isSorted ? t(language, 'sortedLabel') : t(language, 'unsortedLabel')}
                        </span>
                      </div>

                      <div className="text-base font-bold font-display text-[#1F2937] dark:text-slate-100">
                        {meta.label}
                      </div>
                      {req.parishNote && (
                        <p className="text-sm text-[#4B5563] dark:text-slate-300">
                          {req.parishNote}
                        </p>
                      )}
                      <div className="text-xs text-[#4B5563] dark:text-slate-400">
                        {req.preferredTime}
                      </div>
                      {req.collectorNotes && (
                        <p className="text-xs font-medium text-[#1B7F3B] dark:text-emerald-400">
                          Collector note: {req.collectorNotes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {req.photoUrl && (
                        <img
                          src={req.photoUrl}
                          alt={`Waste photo for request ${req.id}`}
                          className="w-16 h-16 rounded-xl object-cover border border-[#DDE5D7] dark:border-slate-700"
                        />
                      )}
                      {req.status === 'collected' && req.pointsAwarded ? (
                        <Badge
                          tone="green"
                          icon={<CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          +{req.pointsAwarded} pts
                        </Badge>
                      ) : req.status === 'open' ? (
                        <Button
                          variant="secondary"
                          onClick={() => onCancelPickup(req.id)}
                          aria-label={`Cancel pickup request ${req.id}`}
                          className="text-[#D9622B]"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                          <span>Cancel</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {req.status !== 'cancelled' && <Timeline status={req.status} />}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* 3-Step Pickup Request Wizard Modal */}
      <Modal
        isOpen={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Request a Waste Pickup"
        subtitle="3 quick steps to connect with a nearby Kampala collector."
        maxWidthClass="sm:max-w-2xl"
      >
        <div className="space-y-5">
          <Stepper
            steps={['What waste', 'Where & when', 'Confirm']}
            currentStep={step}
          />

          {wizardError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FCECE5] dark:bg-orange-950/60 border border-[#D9622B] text-sm text-[#7C2D12] dark:text-orange-200"
            >
              {wizardError}
            </div>
          )}

          {step === 0 && (
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-semibold text-[#4B5563] dark:text-slate-400 mb-2">
                  Select Waste Type
                </span>
                <div className="flex flex-wrap gap-2">
                  {WASTE_CATEGORIES.map((w) => {
                    const Icon = WASTE_ICONS[w.id] ?? Package;
                    return (
                      <Chip
                        key={w.id}
                        selected={wasteType === w.id}
                        onClick={() => setWasteType(w.id)}
                        icon={<Icon className="w-4 h-4" aria-hidden="true" />}
                      >
                        {w.label.split(' (')[0]}
                      </Chip>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="wizard-weight"
                    className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                  >
                    Estimated Weight (kg)
                  </label>
                  <input
                    id="wizard-weight"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="500"
                    value={estimatedKg}
                    onChange={(e) => setEstimatedKg(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num text-[#1F2937] dark:text-slate-100"
                  />
                </div>
                <div className="flex items-end">
                  <label className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[#DDE5D7] dark:border-slate-700 flex items-center justify-between gap-2 text-sm font-medium text-[#1F2937] dark:text-slate-100 cursor-pointer">
                    <span>Pre-sorted &amp; clean (+bonus)</span>
                    <input
                      type="checkbox"
                      checked={isSorted}
                      onChange={(e) => setIsSorted(e.target.checked)}
                      className="w-5 h-5 accent-[#1B7F3B] cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="min-h-[48px] px-4 py-2.5 rounded-xl border border-dashed border-[#1B7F3B] text-xs font-semibold text-[#1B7F3B] dark:text-emerald-400 inline-flex items-center gap-2 cursor-pointer">
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>{photoUrl ? 'Change Bag Photo' : 'Add Photo of Sorted Bags (Optional)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>

                {photoUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-[#DDE5D7] h-32">
                    <img
                      src={photoUrl}
                      alt="Uploaded waste bag preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoUrl('')}
                      className="absolute top-2 right-2 min-h-[40px] px-3 rounded-lg bg-white/95 text-xs font-semibold text-[#D9622B] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="wizard-area"
                    className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                  >
                    Kampala Area
                  </label>
                  <select
                    id="wizard-area"
                    value={area}
                    onChange={(e) => handleAreaChange(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                  >
                    {KAMPALA_AREAS.map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name} ({a.division})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="wizard-time"
                    className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                  >
                    Preferred Time Window
                  </label>
                  <select
                    id="wizard-time"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                  >
                    {PREFERRED_TIMES.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="wizard-landmark"
                  className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                >
                  Parish / Landmark Note
                </label>
                <input
                  id="wizard-landmark"
                  type="text"
                  placeholder="e.g. Katanga Stage, green gate opposite mosque"
                  value={parishNote}
                  onChange={(e) => setParishNote(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                />
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1.5">
                  <MapPin className="w-4 h-4 text-[#1B7F3B]" aria-hidden="true" />
                  <span>
                    Pickup Pin: <span className="font-mono-num">{pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}</span>
                  </span>
                </div>
                <KampalaMap
                  markers={[]}
                  center={[pin.lat, pin.lng]}
                  heightClass="h-52"
                  selectable
                  selectedPin={pin}
                  onSelectCoord={(lat, lng) => setPin({ lat, lng })}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F8FAF5] dark:bg-slate-800/70 border border-[#DDE5D7] dark:border-slate-700 space-y-2.5 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#4B5563] dark:text-slate-400">Waste Type</span>
                  <span className="font-semibold text-[#1F2937] dark:text-slate-100">
                    {getWasteMeta(wasteType).label}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#4B5563] dark:text-slate-400">Estimated Weight</span>
                  <span className="font-mono-num font-semibold text-[#1F2937] dark:text-slate-100">
                    {estimatedKg} kg ({isSorted ? 'Pre-sorted' : 'Mixed'})
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#4B5563] dark:text-slate-400">Kampala Location</span>
                  <span className="font-semibold text-[#1F2937] dark:text-slate-100">
                    {area} {parishNote ? `· ${parishNote}` : ''}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#4B5563] dark:text-slate-400">Pickup Window</span>
                  <span className="text-[#1F2937] dark:text-slate-100">{preferredTime}</span>
                </div>
                <div className="pt-2 border-t border-[#DDE5D7] dark:border-slate-700 flex justify-between gap-3">
                  <span className="font-semibold text-[#1B7F3B] dark:text-emerald-400">
                    Estimated Reward
                  </span>
                  <span className="font-mono-num font-bold text-[#1B7F3B] dark:text-emerald-400">
                    ~{estimatedPoints.totalPoints} pts
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#DDE5D7] dark:border-slate-800">
            {step > 0 ? (
              <Button variant="secondary" onClick={() => setStep((s) => s - 1)}>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Back
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setWizardOpen(false)}>
                Cancel
              </Button>
            )}

            {step < 2 ? (
              <Button variant="primary" onClick={handleNextStep}>
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                variant="accent"
                disabled={submitting}
                onClick={handleConfirmSubmit}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'Posting Request...' : 'Confirm Pickup Request'}
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
