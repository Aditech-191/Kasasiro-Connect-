import { useState } from 'react';
import {
  Check,
  Coins,
  List,
  Map as MapIcon,
  MapPin,
  Package,
  Scale,
} from 'lucide-react';
import {
  KAMPALA_AREAS,
  calculateDistanceKm,
  formatUgx,
  getAreaCoords,
  getWasteMeta,
} from '../lib/takaRules';
import { t, type LanguageCode } from '../lib/i18n';
import type { PickupRequestItem, Profile, RecyclerHub } from '../types/taka';
import { KampalaMap, type MapMarkerPin } from './KampalaMap';
import { Badge, BodaIcon, Button, Card, Chip, EmptyState } from './ui';

interface CollectorWorkspaceProps {
  profile: Profile | null;
  requests: PickupRequestItem[];
  recyclers: RecyclerHub[];
  language: LanguageCode;
  onAcceptPickup: (id: number) => Promise<void>;
  onCompletePickup: (
    id: number,
    payload: {
      actualKg: number;
      sortedVerified: boolean;
      recyclerId: number | null;
      collectorNotes: string;
    },
  ) => Promise<void>;
  onOpenAuth: () => void;
}

export function CollectorWorkspace({
  profile,
  requests,
  recyclers,
  language,
  onAcceptPickup,
  onCompletePickup,
  onOpenAuth,
}: CollectorWorkspaceProps) {
  const [areaFilter, setAreaFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'accepted' | 'collected'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [actualKgInput, setActualKgInput] = useState('');
  const [sortedVerified, setSortedVerified] = useState(true);
  const [selectedRecyclerId, setSelectedRecyclerId] = useState<string>('');
  const [collectorNotes, setCollectorNotes] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const collectorOrigin = getAreaCoords(profile?.area ?? 'Kikoni');
  const isCollector = profile?.role === 'collector' || profile?.role === 'admin';

  const myCompleted = profile
    ? requests.filter((r) => r.status === 'collected' && r.collectorId === profile.id)
    : [];
  const totalKgHauled =
    Math.round(
      myCompleted.reduce((sum, r) => sum + (Number(r.actualKg) || r.estimatedKg), 0) * 10,
    ) / 10;
  const estEarningsUgx = Math.round(totalKgHauled * 650);

  const visibleRequests = requests.filter((r) => {
    if (r.status === 'cancelled') return false;
    if (areaFilter !== 'all' && r.area !== areaFilter) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    return true;
  });

  const markers: MapMarkerPin[] = visibleRequests.map((r) => ({
    id: String(r.id),
    lat: r.lat,
    lng: r.lng,
    title: `${getWasteMeta(r.wasteType).label} (${r.estimatedKg} kg)`,
    subtitle: `${r.area} · ${r.status.toUpperCase()} · ${r.parishNote || r.householdName}`,
    kind: r.status === 'collected' ? 'collected' : r.status === 'accepted' ? 'accepted' : 'open',
  }));

  const startCompleting = (req: PickupRequestItem) => {
    setCompletingId(req.id);
    setActualKgInput(String(req.estimatedKg));
    setSortedVerified(req.isSorted);
    setCollectorNotes('');
    const matchingRecycler = recyclers.find((rec) =>
      rec.materials.some((m) => m.wasteType === req.wasteType),
    );
    setSelectedRecyclerId(matchingRecycler ? String(matchingRecycler.id) : '');
    setActionError(null);
  };

  const handleAccept = async (id: number) => {
    if (!profile) {
      onOpenAuth();
      return;
    }
    setActionError(null);
    setBusyId(id);
    try {
      await onAcceptPickup(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to accept job.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteSubmit = async (id: number) => {
    const kg = Number(actualKgInput);
    if (!Number.isFinite(kg) || kg < 0.5 || kg > 500) {
      setActionError('Enter actual weight between 0.5 kg and 500 kg.');
      return;
    }
    setActionError(null);
    setBusyId(id);
    try {
      await onCompletePickup(id, {
        actualKg: kg,
        sortedVerified,
        recyclerId: selectedRecyclerId ? Number(selectedRecyclerId) : null,
        collectorNotes,
      });
      setCompletingId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to mark collected.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Collector Earnings & Route Summary */}
      <section aria-label="Collector summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Completed Jobs
          </div>
          <div className="text-2xl font-extrabold font-mono-num text-[#1F2937] dark:text-slate-100 mt-1">
            {myCompleted.length}
          </div>
          <div className="text-xs text-[#1B7F3B] dark:text-emerald-400 mt-0.5">
            From {profile?.area ?? 'Kampala'} base
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Total Hauled
          </div>
          <div className="text-2xl font-extrabold font-mono-num text-[#1B7F3B] dark:text-emerald-400 mt-1">
            {totalKgHauled} kg
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
            Verified deliveries
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Est. Delivery Value
          </div>
          <div className="text-2xl font-extrabold font-mono-num text-[#1F2937] dark:text-slate-100 mt-1">
            {formatUgx(estEarningsUgx)}
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
            At local recycler rates
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium text-[#4B5563] dark:text-slate-400">
            Collector Points
          </div>
          <div className="text-2xl font-extrabold font-mono-num text-[#7A5200] dark:text-amber-300 mt-1">
            {(profile?.points ?? 0).toLocaleString()} pts
          </div>
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
            +25 pts sorted bonus
          </div>
        </Card>
      </section>

      {/* Filters & View Toggle */}
      <Card ankoleAccent padding="md" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold font-display text-[#1F2937] dark:text-slate-100">
              {t(language, 'collectorQueueTitle')}
            </h1>
            <p className="text-sm text-[#4B5563] dark:text-slate-400 mt-0.5">
              Tap to accept nearby routes, weigh sorted sacks, and deliver to buyers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Chip
              selected={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              icon={<List className="w-4 h-4" aria-hidden="true" />}
            >
              List
            </Chip>
            <Chip
              selected={viewMode === 'map'}
              onClick={() => setViewMode('map')}
              icon={<MapIcon className="w-4 h-4" aria-hidden="true" />}
            >
              Map
            </Chip>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#DDE5D7] dark:border-slate-800">
          <select
            aria-label="Filter pickups by Kampala area"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
          >
            <option value="all">All Kampala Areas</option>
            {KAMPALA_AREAS.map((a) => (
              <option key={a.name} value={a.name}>
                {a.name}
              </option>
            ))}
          </select>

          {(['all', 'open', 'accepted', 'collected'] as const).map((status) => (
            <Chip
              key={status}
              selected={statusFilter === status}
              onClick={() => setStatusFilter(status)}
            >
              {status === 'all' ? 'All Jobs' : status.charAt(0).toUpperCase() + status.slice(1)}
            </Chip>
          ))}
        </div>
      </Card>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FCECE5] dark:bg-orange-950/60 border border-[#D9622B] text-sm text-[#7C2D12] dark:text-orange-200"
        >
          {actionError}
        </div>
      )}

      {!isCollector && (
        <Card padding="sm" className="bg-[#EAF6EE] dark:bg-emerald-950/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#145E2C] dark:text-emerald-200">
              Switch to <strong>Collector Demo (Moses Kato)</strong> to accept routes and weigh pickups.
            </p>
            <Button variant="primary" onClick={onOpenAuth}>
              Switch to Collector Role
            </Button>
          </div>
        </Card>
      )}

      {viewMode === 'map' && (
        <Card padding="sm">
          <KampalaMap
            markers={markers}
            center={[collectorOrigin.lat, collectorOrigin.lng]}
            heightClass="h-96"
          />
        </Card>
      )}

      {/* Route-Friendly Job Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="collector-requests-grid">
        {visibleRequests.length === 0 ? (
          <div className="md:col-span-2">
            <Card>
              <EmptyState
                icon={<BodaIcon className="w-6 h-6" />}
                title="No matching pickup jobs"
                description="Try clearing the area or status filter to view more Kampala requests."
                actionLabel="Reset Filters"
                onAction={() => {
                  setAreaFilter('all');
                  setStatusFilter('all');
                }}
              />
            </Card>
          </div>
        ) : (
          visibleRequests.map((req) => {
            const meta = getWasteMeta(req.wasteType);
            const distKm = calculateDistanceKm(
              collectorOrigin.lat,
              collectorOrigin.lng,
              req.lat,
              req.lng,
            );
            const matchingBuyers = recyclers.filter((rec) =>
              rec.materials.some((m) => m.wasteType === req.wasteType),
            );
            const isAssignedToMe = profile && req.collectorId === profile.id;

            return (
              <Card key={req.id} padding="md" className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        tone={
                          req.status === 'collected'
                            ? 'green'
                            : req.status === 'accepted'
                              ? 'yellow'
                              : 'neutral'
                        }
                        icon={<BodaIcon className="w-3.5 h-3.5" />}
                      >
                        {req.status === 'collected'
                          ? 'Collected'
                          : req.status === 'accepted'
                            ? 'Accepted'
                            : 'Open'}
                      </Badge>
                      <Badge
                        tone="neutral"
                        icon={<MapPin className="w-3.5 h-3.5" aria-hidden="true" />}
                      >
                        {req.area} · {distKm} km
                      </Badge>
                    </div>

                    <Badge
                      tone="green"
                      icon={<Package className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      {req.actualKg ? `${req.actualKg} kg` : `~${req.estimatedKg} kg`}
                    </Badge>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100">
                        {meta.label}
                      </h3>
                      <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
                        {req.householdName} · {req.preferredTime} ·{' '}
                        {req.isSorted ? 'Sorted' : 'Mixed'}
                      </p>
                    </div>
                    {req.photoUrl && (
                      <img
                        src={req.photoUrl}
                        alt={`Waste request ${req.id}`}
                        className="w-14 h-14 rounded-xl object-cover border border-[#DDE5D7] dark:border-slate-700 shrink-0"
                      />
                    )}
                  </div>

                  {req.parishNote && (
                    <p className="text-sm text-[#1F2937] dark:text-slate-200">
                      {req.parishNote}
                    </p>
                  )}

                  {matchingBuyers.length > 0 && req.status !== 'collected' && (
                    <div className="pt-2.5 border-t border-[#DDE5D7] dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#4B5563] dark:text-slate-400 truncate">
                        Deliver to <strong className="text-[#1F2937] dark:text-slate-100">{matchingBuyers[0].name}</strong>
                      </span>
                      <span className="font-mono-num font-bold text-[#1B7F3B] dark:text-emerald-400 whitespace-nowrap">
                        {formatUgx(
                          matchingBuyers[0].materials.find((m) => m.wasteType === req.wasteType)
                            ?.pricePerKgUgx ?? 0,
                        )}
                        /kg
                      </span>
                    </div>
                  )}
                </div>

                {/* Collector Actions */}
                {req.status === 'open' && isCollector && (
                  <Button
                    variant="accent"
                    fullWidth
                    disabled={busyId === req.id}
                    onClick={() => handleAccept(req.id)}
                  >
                    <BodaIcon className="w-4 h-4" />
                    {busyId === req.id ? 'Accepting...' : `Accept Job #${req.id}`}
                  </Button>
                )}

                {req.status === 'accepted' && isCollector && isAssignedToMe && completingId !== req.id && (
                  <Button variant="primary" fullWidth onClick={() => startCompleting(req)}>
                    <Scale className="w-4 h-4" aria-hidden="true" />
                    Mark Collected &amp; Weigh
                  </Button>
                )}

                {req.status === 'accepted' && completingId === req.id && (
                  <div className="pt-3 border-t border-[#DDE5D7] dark:border-slate-800 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor={`actual-kg-${req.id}`}
                          className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                        >
                          Actual Weight (kg)
                        </label>
                        <input
                          id={`actual-kg-${req.id}`}
                          type="number"
                          step="0.5"
                          min="0.5"
                          max="500"
                          value={actualKgInput}
                          onChange={(e) => setActualKgInput(e.target.value)}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num text-[#1F2937] dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`recycler-select-${req.id}`}
                          className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                        >
                          Deliver To Recycler
                        </label>
                        <select
                          id={`recycler-select-${req.id}`}
                          value={selectedRecyclerId}
                          onChange={(e) => setSelectedRecyclerId(e.target.value)}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                        >
                          <option value="">KCCA / General Transfer</option>
                          {recyclers.map((rec) => (
                            <option key={rec.id} value={rec.id}>
                              {rec.name} ({rec.area})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <label className="flex items-center gap-2.5 text-xs font-medium text-[#1F2937] dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sortedVerified}
                        onChange={(e) => setSortedVerified(e.target.checked)}
                        className="w-5 h-5 accent-[#1B7F3B]"
                      />
                      Verified clean &amp; sorted at pickup (awards household bonus)
                    </label>

                    <input
                      type="text"
                      placeholder="Delivery note (optional)"
                      value={collectorNotes}
                      onChange={(e) => setCollectorNotes(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                    />

                    <div className="flex items-center gap-2">
                      <Button variant="secondary" onClick={() => setCompletingId(null)}>
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        disabled={busyId === req.id}
                        onClick={() => handleCompleteSubmit(req.id)}
                        className="flex-1"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        {busyId === req.id ? 'Saving...' : 'Confirm Collected'}
                      </Button>
                    </div>
                  </div>
                )}

                {req.status === 'collected' && (
                  <div className="pt-2.5 border-t border-[#DDE5D7] dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-[#4B5563] dark:text-slate-400">
                      {req.collectorNotes || 'Verified & completed'}
                    </span>
                    <Badge tone="green" icon={<Coins className="w-3.5 h-3.5" aria-hidden="true" />}>
                      +{req.pointsAwarded ?? 0} pts awarded
                    </Badge>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
