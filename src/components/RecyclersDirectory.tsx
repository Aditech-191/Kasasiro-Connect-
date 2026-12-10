import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  Factory,
  Layers,
  Leaf,
  List,
  Map as MapIcon,
  MessageCircle,
  Package,
  Plus,
  Wine,
  Wrench,
} from 'lucide-react';
import {
  KAMPALA_AREAS,
  WASTE_CATEGORIES,
  buildWhatsappLink,
  formatUgx,
  getWasteMeta,
} from '../lib/takaRules';
import type { Profile, RecyclerHub } from '../types/taka';
import { KampalaMap, type MapMarkerPin } from './KampalaMap';
import { Badge, Button, Card, Chip, EmptyState } from './ui';

interface RecyclersDirectoryProps {
  profile: Profile | null;
  recyclers: RecyclerHub[];
  onSaveMaterial: (payload: {
    wasteType: string;
    pricePerKgUgx: number;
    minKg: number;
    notes: string;
  }) => Promise<void>;
}

const BUYABLE_MATERIALS = WASTE_CATEGORIES.filter(
  (w) => w.id !== 'mixed' && w.id !== 'hazardous',
);

const MAT_ICONS: Record<string, typeof Package> = {
  plastic: Package,
  paper: Layers,
  glass: Wine,
  metal: Wrench,
  organic: Leaf,
  ewaste: Cpu,
};

export function RecyclersDirectory({
  profile,
  recyclers,
  onSaveMaterial,
}: RecyclersDirectoryProps) {
  const [materialFilter, setMaterialFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const [editMaterial, setEditMaterial] = useState('plastic');
  const [editPrice, setEditPrice] = useState('950');
  const [editMinKg, setEditMinKg] = useState('5');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const visibleRecyclers = recyclers.filter((rec) => {
    if (areaFilter !== 'all' && rec.area !== areaFilter) return false;
    if (
      materialFilter !== 'all' &&
      !rec.materials.some((m) => m.wasteType === materialFilter)
    ) {
      return false;
    }
    return true;
  });

  const markers: MapMarkerPin[] = visibleRecyclers.map((r) => ({
    id: `rec-${r.id}`,
    lat: r.lat,
    lng: r.lng,
    title: r.name,
    subtitle: `${r.area} · ${r.materials.map((m) => `${getWasteMeta(m.wasteType).id}: ${formatUgx(m.pricePerKgUgx)}/kg`).join(', ')}`,
    kind: 'recycler',
  }));

  const isRecyclerRole = profile?.role === 'recycler' || profile?.role === 'admin';

  const handlePriceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveMessage(null);
    const price = Number(editPrice);
    const minKg = Number(editMinKg);
    if (!Number.isFinite(price) || price < 50 || price > 50000) {
      setSaveError('Price per kg must be between 50 and 50,000 UGX.');
      return;
    }
    setSaving(true);
    try {
      await onSaveMaterial({
        wasteType: editMaterial,
        pricePerKgUgx: price,
        minKg: Number.isFinite(minKg) && minKg >= 1 ? minKg : 1,
        notes: editNotes,
      });
      setSaveMessage(
        `Updated ${getWasteMeta(editMaterial).label} price to ${formatUgx(price)}/kg.`,
      );
      setEditNotes('');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save price.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Material Filter Chips */}
      <Card ankoleAccent padding="md" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold font-display text-[#1F2937] dark:text-slate-100">
              Kampala Recycler Directory
            </h1>
            <p className="text-sm text-[#4B5563] dark:text-slate-400 mt-0.5">
              Filter by material, compare UGX/kg buying rates, and message buyers on WhatsApp.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter recyclers by Kampala area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="min-h-[48px] px-3 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
            >
              <option value="all">All Areas</option>
              {KAMPALA_AREAS.map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>

            <Chip
              selected={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              icon={<List className="w-4 h-4" aria-hidden="true" />}
            >
              Cards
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
          <Chip
            selected={materialFilter === 'all'}
            onClick={() => setMaterialFilter('all')}
            icon={<Factory className="w-4 h-4" aria-hidden="true" />}
          >
            All Materials
          </Chip>
          {BUYABLE_MATERIALS.map((m) => {
            const Icon = MAT_ICONS[m.id] ?? Package;
            return (
              <Chip
                key={m.id}
                selected={materialFilter === m.id}
                onClick={() => setMaterialFilter(m.id)}
                icon={<Icon className="w-4 h-4" aria-hidden="true" />}
              >
                {m.label.split(' (')[0]}
              </Chip>
            );
          })}
        </div>
      </Card>

      {/* Recycler Role Price Manager */}
      {isRecyclerRole && (
        <Card padding="md">
          <h2 className="text-base font-bold font-display text-[#1F2937] dark:text-slate-100">
            Update Your Material Buying Price
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
            Collectors across Kampala immediately see your updated UGX/kg rate.
          </p>

          <form
            onSubmit={handlePriceSubmit}
            className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label htmlFor="rec-mat" className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1">
                Material
              </label>
              <select
                id="rec-mat"
                value={editMaterial}
                onChange={(e) => setEditMaterial(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
              >
                {BUYABLE_MATERIALS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rec-price" className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1">
                Price (UGX / kg)
              </label>
              <input
                id="rec-price"
                type="number"
                min="50"
                max="50000"
                step="50"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num text-[#1F2937] dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="rec-min" className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1">
                Min Delivery (kg)
              </label>
              <input
                id="rec-min"
                type="number"
                min="1"
                max="100"
                value={editMinKg}
                onChange={(e) => setEditMinKg(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num text-[#1F2937] dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="rec-notes" className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1">
                Sorting Condition
              </label>
              <input
                id="rec-notes"
                type="text"
                placeholder="e.g. Clean rinsed PET"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
              />
            </div>
            <Button type="submit" variant="primary" disabled={saving}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Rate'}
            </Button>
          </form>

          {saveError && <p className="mt-2 text-xs text-[#D9622B]">{saveError}</p>}
          {saveMessage && (
            <p className="mt-2 text-xs text-[#1B7F3B] dark:text-emerald-400 font-semibold">
              {saveMessage}
            </p>
          )}
        </Card>
      )}

      {viewMode === 'map' && (
        <Card padding="sm">
          <KampalaMap markers={markers} heightClass="h-96" />
        </Card>
      )}

      {/* Recycler Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="recyclers-grid">
        {visibleRecyclers.length === 0 ? (
          <div className="md:col-span-2">
            <Card>
              <EmptyState
                icon={<Factory className="w-6 h-6" aria-hidden="true" />}
                title="No recyclers match this filter"
                description="Reset the material or area filter to see all verified Kampala buyers."
                actionLabel="Show All Recyclers"
                onAction={() => {
                  setMaterialFilter('all');
                  setAreaFilter('all');
                }}
              />
            </Card>
          </div>
        ) : (
          visibleRecyclers.map((rec) => {
            const waUrl = buildWhatsappLink(
              rec.phoneWhatsapp,
              `Hello ${rec.name}, I am contacting you via Kasasiro Connect regarding recyclable materials delivery.`,
            );
            return (
              <Card key={rec.id} padding="md" className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#4B5563] dark:text-slate-400">
                      {rec.area} · {rec.hours}
                    </span>
                    <Badge
                      tone="green"
                      icon={<CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      {rec.verified ? 'Verified Buyer' : 'Partner'}
                    </Badge>
                  </div>

                  <h3 className="text-lg font-bold font-display text-[#1F2937] dark:text-slate-100 mt-1.5">
                    {rec.name}
                  </h3>
                  <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
                    {rec.address}
                  </p>
                  {rec.description && (
                    <p className="text-sm text-[#4B5563] dark:text-slate-300 mt-2 leading-relaxed">
                      {rec.description}
                    </p>
                  )}

                  {/* Price per kg cards */}
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {rec.materials.map((m) => (
                      <div
                        key={m.id}
                        className="p-3 rounded-xl bg-[#F8FAF5] dark:bg-slate-800/70 border border-[#DDE5D7] dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#1F2937] dark:text-slate-100 truncate">
                            {getWasteMeta(m.wasteType).label.split(' (')[0]}
                          </div>
                          <div className="text-[11px] text-[#4B5563] dark:text-slate-400">
                            Min {m.minKg} kg
                          </div>
                        </div>
                        <div className="font-mono-num text-sm font-extrabold text-[#1B7F3B] dark:text-emerald-400 whitespace-nowrap">
                          {formatUgx(m.pricePerKgUgx)}/kg
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#DDE5D7] dark:border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono-num text-[#4B5563] dark:text-slate-400">
                    +{rec.phoneWhatsapp}
                  </span>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1B7F3B] hover:bg-[#15662F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>WhatsApp Buyer</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
