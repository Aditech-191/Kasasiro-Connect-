import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { KAMPALA_AREAS } from '../lib/takaRules';

export interface MapMarkerPin {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle: string;
  kind: 'open' | 'accepted' | 'collected' | 'recycler' | 'selected';
}

interface KampalaMapProps {
  markers: MapMarkerPin[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  selectable?: boolean;
  selectedPin?: { lat: number; lng: number } | null;
  onSelectCoord?: (lat: number, lng: number) => void;
  onMarkerClick?: (id: string) => void;
}

const COLOR_BY_KIND: Record<MapMarkerPin['kind'], { fill: string; ring: string }> = {
  open: { fill: '#1B7F3B', ring: '#EAF6EE' },
  accepted: { fill: '#FFC72C', ring: '#1F2937' },
  collected: { fill: '#4B5563', ring: '#E5E7EB' },
  recycler: { fill: '#D9622B', ring: '#FCECE5' },
  selected: { fill: '#15662F', ring: '#FFC72C' },
};

export function KampalaMap({
  markers,
  center = [0.326, 32.588],
  zoom = 12,
  heightClass = 'h-72 sm:h-80',
  selectable = false,
  selectedPin = null,
  onSelectCoord,
  onMarkerClick,
}: KampalaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectCoordRef = useRef(onSelectCoord);
  const onMarkerClickRef = useRef(onMarkerClick);

  onSelectCoordRef.current = onSelectCoord;
  onMarkerClickRef.current = onMarkerClick;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center,
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    if (selectable) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onSelectCoordRef.current?.(
          Math.round(e.latlng.lat * 10000) / 10000,
          Math.round(e.latlng.lng * 10000) / 10000,
        );
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, [selectable]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(center, map.getZoom(), { animate: true });
  }, [center[0], center[1]]);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    const allMarkers: MapMarkerPin[] = [...markers];
    if (selectedPin) {
      allMarkers.push({
        id: 'selected-pin',
        lat: selectedPin.lat,
        lng: selectedPin.lng,
        title: 'Selected Pickup Location',
        subtitle: `${selectedPin.lat.toFixed(4)}, ${selectedPin.lng.toFixed(4)}`,
        kind: 'selected',
      });
    }

    for (const m of allMarkers) {
      const palette = COLOR_BY_KIND[m.kind];
      const icon = L.divIcon({
        className: 'taka-pin-marker',
        html: `<div style="width:22px;height:22px;border-radius:9999px;background:${palette.fill};border:3px solid ${palette.ring};box-shadow:0 2px 6px rgba(0,0,0,0.28);"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const marker = L.marker([m.lat, m.lng], { icon });
      marker.bindPopup(
        `<div style="min-width:160px;font-family:Inter,sans-serif;">
          <div style="font-weight:700;color:#1F2937;margin-bottom:2px;">${m.title.replace(/</g, '&lt;')}</div>
          <div style="font-size:12px;color:#4B5563;">${m.subtitle.replace(/</g, '&lt;')}</div>
        </div>`,
      );
      if (m.id !== 'selected-pin') {
        marker.on('click', () => onMarkerClickRef.current?.(m.id));
      }
      marker.addTo(group);
    }
  }, [markers, selectedPin]);

  const jumpToArea = (lat: number, lng: number) => {
    mapRef.current?.setView([lat, lng], 14, { animate: true });
    if (selectable) {
      onSelectCoordRef.current?.(lat, lng);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {KAMPALA_AREAS.map((area) => (
            <button
              key={area.name}
              type="button"
              onClick={() => jumpToArea(area.lat, area.lng)}
              className="min-h-[44px] px-3 py-1.5 text-xs font-semibold text-[#1F2937] dark:text-slate-100 bg-white dark:bg-slate-800 border border-[#D4DDD0] dark:border-slate-700 rounded-xl hover:border-[#1B7F3B] hover:text-[#1B7F3B] dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {area.name}
            </button>
          ))}
        </div>
        {selectable && (
          <span className="text-xs text-[#4B5563] dark:text-slate-400">
            Tap anywhere on the map to place your pin
          </span>
        )}
      </div>

      <div
        ref={containerRef}
        data-testid="kampala-map"
        className={`w-full ${heightClass} rounded-xl border border-[#DDE5D7] dark:border-slate-800 overflow-hidden`}
      />
    </div>
  );
}
