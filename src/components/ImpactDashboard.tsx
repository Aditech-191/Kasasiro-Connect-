import { useState } from 'react';
import { Check, Copy, Factory, Share2 } from 'lucide-react';
import { getWasteMeta } from '../lib/takaRules';
import type { ImpactPayload } from '../types/taka';
import { Badge, Button, Card, DashboardSkeleton, Logo } from './ui';

interface ImpactDashboardProps {
  impact: ImpactPayload | null;
  onShareSuccess?: (message: string) => void;
}

export function ImpactDashboard({ impact, onShareSuccess }: ImpactDashboardProps) {
  const [imgFallback, setImgFallback] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!impact) {
    return <DashboardSkeleton />;
  }

  const maxAreaKg = Math.max(1, ...impact.topAreas.map((a) => a.collectedKg));
  const maxMaterialKg = Math.max(1, ...impact.byWasteType.map((m) => m.kg));
  const topArea = impact.topAreas[0]?.area ?? 'Kampala';

  const shareSummary = `Kasasiro Connect Kampala Impact: ${impact.totalKgCollected.toLocaleString()} kg collected across ${impact.pickupsCompleted} pickups with a ${impact.recyclingRate}% sorted recycling rate! Top parish: ${topArea}. Sort it. Send it. Earn from it.`;

  const handleShareImpact = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareSummary);
      }
      setCopied(true);
      onShareSuccess?.('Impact card summary copied to clipboard!');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      onShareSuccess?.('Impact summary ready to share.');
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" data-testid="impact-kpis">
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Total Waste Collected
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#1F2937] dark:text-slate-100 mt-1">
            {impact.totalKgCollected.toLocaleString()} kg
          </div>
          <div className="text-xs font-medium text-[#1B7F3B] dark:text-emerald-400 mt-1">
            Verified Kampala weigh-ins
          </div>
        </Card>

        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Pickups Completed
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#1F2937] dark:text-slate-100 mt-1">
            {impact.pickupsCompleted}
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-1">
            {impact.openRequestsCount} open right now
          </div>
        </Card>

        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Sorted Recycling Rate
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#1B7F3B] dark:text-emerald-400 mt-1">
            {impact.recyclingRate}%
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-1">
            Diverted from landfill
          </div>
        </Card>

        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Active Recyclers
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#1F2937] dark:text-slate-100 mt-1">
            {impact.activeRecyclersCount}
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-1">
            Across 5 Kampala divisions
          </div>
        </Card>
      </section>

      {/* Top Kampala Areas & Material Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7">
          <div className="pb-4 border-b border-[#DDE5D7] dark:border-slate-800">
            <h2 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100">
              Top Kampala Parishes &amp; Areas
            </h2>
            <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
              Verified collection volume and pending requests by neighborhood.
            </p>
          </div>

          <div className="mt-4 space-y-4">
            {impact.topAreas.map((area) => {
              const pct = Math.round((area.collectedKg / maxAreaKg) * 100);
              return (
                <div key={area.area} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-[#1F2937] dark:text-slate-100">
                      {area.area}
                    </span>
                    <span className="text-xs text-[#4B5563] dark:text-slate-400 font-mono-num">
                      {area.collectedKg} kg · {area.pickupsCompleted} completed · {area.openRequests}{' '}
                      active
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-[#F8FAF5] dark:bg-slate-800 overflow-hidden border border-[#DDE5D7] dark:border-slate-700">
                    <div
                      className="h-full rounded-full bg-[#1B7F3B]"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <div className="pb-4 border-b border-[#DDE5D7] dark:border-slate-800">
            <h2 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100">
              Recovered Material Mix
            </h2>
            <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
              Breakdown by waste stream from completed pickups.
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {impact.byWasteType.length === 0 ? (
              <p className="text-sm text-[#4B5563] dark:text-slate-400 py-4">
                No completed pickups logged yet.
              </p>
            ) : (
              impact.byWasteType.map((item) => {
                const meta = getWasteMeta(item.wasteType);
                const pct = Math.round((item.kg / maxMaterialKg) * 100);
                return (
                  <div key={item.wasteType} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1F2937] dark:text-slate-200">
                        {meta.label}
                      </span>
                      <span className="font-mono-num font-semibold text-[#1F2937] dark:text-slate-100">
                        {item.kg} kg
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F8FAF5] dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          meta.recyclable ? 'bg-[#1B7F3B]' : 'bg-[#D9622B]'
                        }`}
                        style={{ width: `${Math.max(6, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Shareable Social Impact Card */}
      <Card ankoleAccent className="bg-gradient-to-br from-[#1B7F3B] to-[#135A2A] text-white border-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <Logo size="md" showWordmark={false} />
              <div>
                <div className="font-display font-bold text-base">Kasasiro Connect · Kampala</div>
                <div className="text-xs text-[#FFC72C] font-semibold">
                  Sort it. Send it. Earn from it.
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-6 pt-1">
              <div>
                <div className="text-3xl sm:text-4xl font-extrabold font-mono-num text-[#FFC72C]">
                  {impact.totalKgCollected.toLocaleString()} kg
                </div>
                <div className="text-xs text-emerald-100">Community waste recovered</div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-extrabold font-mono-num text-white">
                  {impact.recyclingRate}%
                </div>
                <div className="text-xs text-emerald-100">Sorted clean before pickup</div>
              </div>
              <div>
                <Badge tone="yellow">{topArea} Leading Parish</Badge>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <Button variant="accent" onClick={handleShareImpact}>
              {copied ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Copied Share Card!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy Social Impact Card</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </Card>

      {/* Editorial Field Spotlight */}
      <Card padding="none">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 min-h-[200px] bg-[#E8EFE5] dark:bg-slate-800">
            {!imgFallback ? (
              <img
                src="/src/assets/images/recycler_hub_uganda_1796937169643.jpg"
                alt="Compressed PET plastic bottle and aluminum can bales at a Kampala materials recovery facility"
                referrerPolicy="no-referrer"
                onError={() => setImgFallback(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[#1B7F3B] dark:text-emerald-400">
                <Factory className="w-10 h-10 mb-2" aria-hidden="true" />
                <span className="text-sm font-semibold">Kampala Recovery Hub</span>
              </div>
            )}
          </div>
          <div className="md:col-span-7 p-6 flex flex-col justify-center">
            <div className="text-xs font-semibold text-[#1B7F3B] dark:text-emerald-400">
              Closing the Loop in Kampala
            </div>
            <h3 className="text-xl font-bold font-display text-[#1F2937] dark:text-slate-100 mt-1.5">
              Cleaner Parishes, Fair Collector Incomes
            </h3>
            <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-2 leading-relaxed">
              When households rinse and sort PET bottles, cartons, and kitchen peelings before pickup, collectors skip hours of dirty sorting and deliver higher-grade bales directly to Nakawa, Wandegeya, and Makindye buyers.
            </p>
          </div>
        </div>
      </Card>

      {/* Kasa Assistant Anonymized Question Analytics */}
      {impact.kasaAnalytics && (
        <Card data-testid="kasa-analytics-card">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DDE5D7] dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100">
                Kasa Guide Insights (Anonymous)
              </h2>
              <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
                Top community questions and sorting-guide gaps to help improve local lessons.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="green">
                {impact.kasaAnalytics.totalQuestions} questions logged
              </Badge>
              <Badge tone={impact.kasaAnalytics.unansweredCount > 0 ? 'yellow' : 'neutral'}>
                {impact.kasaAnalytics.unansweredCount} unanswered
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
            <div>
              <h3 className="text-sm font-bold font-display text-[#1F2937] dark:text-slate-100 mb-2">
                Top Questions Asked
              </h3>
              <ul className="divide-y divide-[#DDE5D7] dark:divide-slate-800 text-xs">
                {impact.kasaAnalytics.topQuestions.map((item) => (
                  <li key={item.question} className="py-2 flex items-center justify-between gap-3">
                    <span className="text-[#1F2937] dark:text-slate-200">{item.question}</span>
                    <span className="font-mono-num font-semibold text-[#1B7F3B] dark:text-emerald-400 shrink-0">
                      {item.count}x · {item.topic}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-bold font-display text-[#D9622B] dark:text-orange-400 mb-2">
                Unanswered / Sorting Guide Gaps
              </h3>
              {impact.kasaAnalytics.unansweredQuestions.length === 0 ? (
                <p className="text-xs text-[#4B5563] dark:text-slate-400">
                  No unanswered sorting questions logged yet.
                </p>
              ) : (
                <ul className="divide-y divide-[#DDE5D7] dark:divide-slate-800 text-xs">
                  {impact.kasaAnalytics.unansweredQuestions.map((item) => (
                    <li key={item.question} className="py-2 flex items-center justify-between gap-3">
                      <span className="text-[#1F2937] dark:text-slate-200">{item.question}</span>
                      <span className="font-mono-num font-semibold text-[#D9622B] dark:text-orange-400 shrink-0">
                        {item.count}x ({item.language.toUpperCase()})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
