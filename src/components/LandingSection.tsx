import { useState } from 'react';
import { ArrowRight, Coins, Factory, Home, Recycle, Sparkles } from 'lucide-react';
import { t, type LanguageCode } from '../lib/i18n';
import type { ImpactPayload } from '../types/taka';
import { BodaIcon, Button, Card, MatookeBasketIcon } from './ui';

interface LandingSectionProps {
  impact: ImpactPayload | null;
  language: LanguageCode;
  busy: boolean;
  onDemoLogin: (role: 'household' | 'collector' | 'recycler') => Promise<void>;
  onOpenAuth: () => void;
}

export function LandingSection({
  impact,
  language,
  busy,
  onDemoLogin,
  onOpenAuth,
}: LandingSectionProps) {
  const [heroImgFallback, setHeroImgFallback] = useState(false);

  return (
    <div className="space-y-6">
      {/* 1. Hero with Tagline & Primary CTA */}
      <Card padding="none" ankoleAccent>
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs font-semibold text-[#1B7F3B] dark:text-emerald-400">
                Kampala, Uganda · Wandegeya · Kikoni · Ntinda · Makindye · Nakawa
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold font-display text-[#1F2937] dark:text-slate-100 tracking-tight leading-[1.12] mt-2 text-balance">
                Sort it. Send it. Earn from it.
              </h1>
              <p className="text-base text-[#4B5563] dark:text-slate-300 mt-3 max-w-xl leading-relaxed">
                Kasasiro Connect links Kampala homes and shops with trusted boda and bicycle collectors and paying recyclers. Keep your parish clean and earn mobile airtime or market rewards.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="accent"
                  disabled={busy}
                  onClick={() => onDemoLogin('household')}
                  className="text-base px-6"
                >
                  <span>{t(language, 'requestPickupCta')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
                <Button variant="secondary" disabled={busy} onClick={onOpenAuth}>
                  Sign In with Phone or Google
                </Button>
              </div>
              <p className="text-xs text-[#4B5563] dark:text-slate-400">
                Luganda: {t(language, 'requestPickupLugandaHint')}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[240px] bg-[#E8EFE5] dark:bg-slate-800">
            {!heroImgFallback ? (
              <img
                src="/src/assets/images/kampala_hero_collection_1796937169963.jpg"
                alt="Kampala waste collector loading sorted plastic bottle sacks onto a cargo bicycle"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFallback(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-[#1B7F3B] dark:text-emerald-400">
                <Recycle className="w-12 h-12 mb-2" aria-hidden="true" />
                <span className="font-display font-bold text-base">
                  Kampala Community Recycling
                </span>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* 2. Live Impact Counter Strip */}
      <section aria-label="Live Kampala impact counter" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Waste Collected
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#1B7F3B] dark:text-emerald-400 mt-1">
            {impact ? `${impact.totalKgCollected.toLocaleString()} kg` : '—'}
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
            Weighed across Kampala
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Pickups Completed
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#1F2937] dark:text-slate-100 mt-1">
            {impact ? impact.pickupsCompleted : '—'}
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
            {impact ? `${impact.openRequestsCount} open now` : 'Live feed'}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Sorted Rate
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#1B7F3B] dark:text-emerald-400 mt-1">
            {impact ? `${impact.recyclingRate}%` : '—'}
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
            Diverted from landfill
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Local Buyers
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#1F2937] dark:text-slate-100 mt-1">
            {impact ? impact.activeRecyclersCount : '—'}
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
            Verified UGX recyclers
          </div>
        </Card>
      </section>

      {/* 3. How It Works (3-step Kampala workflow) */}
      <section aria-labelledby="how-it-works-heading" className="space-y-3">
        <h2
          id="how-it-works-heading"
          className="text-xl font-bold font-display text-[#1F2937] dark:text-slate-100"
        >
          How Kasasiro Connect Works
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card padding="md">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-[#EAF6EE] dark:bg-emerald-950/60 text-[#1B7F3B] dark:text-emerald-300 flex items-center justify-center shrink-0">
                <MatookeBasketIcon className="w-6 h-6" />
              </span>
              <div>
                <div className="text-xs font-mono-num font-bold text-[#1B7F3B] dark:text-emerald-400">
                  Step 01
                </div>
                <h3 className="text-base font-bold font-display text-[#1F2937] dark:text-slate-100">
                  Sort at Home
                </h3>
              </div>
            </div>
            <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-3 leading-relaxed">
              Separate plastics, cartons, glass, metal, or matooke peelings into clean sacks and post a 3-step pickup request.
            </p>
          </Card>

          <Card padding="md">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-[#FFF6DB] dark:bg-amber-950/60 text-[#7A5200] dark:text-amber-300 flex items-center justify-center shrink-0">
                <BodaIcon className="w-6 h-6" />
              </span>
              <div>
                <div className="text-xs font-mono-num font-bold text-[#7A5200] dark:text-amber-300">
                  Step 02
                </div>
                <h3 className="text-base font-bold font-display text-[#1F2937] dark:text-slate-100">
                  Boda Collector Arrives
                </h3>
              </div>
            </div>
            <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-3 leading-relaxed">
              A nearby parish collector accepts your pin, weighs your sorted bag on arrival, and delivers it to a paying recycler.
            </p>
          </Card>

          <Card padding="md">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-[#EAF6EE] dark:bg-emerald-950/60 text-[#1B7F3B] dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Coins className="w-6 h-6" />
              </span>
              <div>
                <div className="text-xs font-mono-num font-bold text-[#1B7F3B] dark:text-emerald-400">
                  Step 03
                </div>
                <h3 className="text-base font-bold font-display text-[#1F2937] dark:text-slate-100">
                  Earn Points &amp; Perks
                </h3>
              </div>
            </div>
            <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-3 leading-relaxed">
              Collect points per kg and quiz bonuses, level up to Eco Champion, and redeem MTN/Airtel airtime or compost bags.
            </p>
          </Card>
        </div>
      </section>

      {/* 4. Role Cards */}
      <section aria-labelledby="role-cards-heading" className="space-y-3">
        <h2
          id="role-cards-heading"
          className="text-xl font-bold font-display text-[#1F2937] dark:text-slate-100"
        >
          Choose Your Kampala Role
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card padding="md" className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#1B7F3B] dark:text-emerald-400">
                <Home className="w-5 h-5" aria-hidden="true" />
                <span className="text-xs font-semibold">Wandegeya Demo · Sarah Namukasa</span>
              </div>
              <h3 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100 mt-2">
                Household &amp; Shop
              </h3>
              <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-1">
                Book waste pickups, follow live arrival timelines, learn sorting, and claim rewards.
              </p>
            </div>
            <Button
              variant="primary"
              fullWidth
              disabled={busy}
              onClick={() => onDemoLogin('household')}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Enter Household Demo
            </Button>
          </Card>

          <Card padding="md" className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#7A5200] dark:text-amber-300">
                <BodaIcon className="w-5 h-5" />
                <span className="text-xs font-semibold">Kikoni Demo · Moses Kato</span>
              </div>
              <h3 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100 mt-2">
                Collector
              </h3>
              <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-1">
                View nearby pickup pins, accept routes, enter actual weights, and check buyer prices.
              </p>
            </div>
            <Button
              variant="secondary"
              fullWidth
              disabled={busy}
              onClick={() => onDemoLogin('collector')}
            >
              Enter Collector Demo
            </Button>
          </Card>

          <Card padding="md" className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#1B7F3B] dark:text-emerald-400">
                <Factory className="w-5 h-5" aria-hidden="true" />
                <span className="text-xs font-semibold">Nakawa Demo · Kampala Green Plastics</span>
              </div>
              <h3 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100 mt-2">
                Recycler / Buyer
              </h3>
              <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-1">
                Set UGX/kg buying rates for sorted materials and receive verified deliveries.
              </p>
            </div>
            <Button
              variant="secondary"
              fullWidth
              disabled={busy}
              onClick={() => onDemoLogin('recycler')}
            >
              Enter Recycler Demo
            </Button>
          </Card>
        </div>
      </section>
    </div>
  );
}
