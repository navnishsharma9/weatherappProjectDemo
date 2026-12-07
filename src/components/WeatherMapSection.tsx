import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { MapLayerId } from '../types/weather';
import { latLonToTile } from '../utils/weatherFormat';

interface WeatherMapSectionProps {
  lat: number;
  lon: number;
  cityName: string;
}

interface LayerConfig {
  id: MapLayerId;
  label: string;
  description: string;
  gradient: string;
  ticks: [string, string, string];
}

const LAYERS: LayerConfig[] = [
  {
    id: 'precipitation_new',
    label: 'Precipitation',
    description: 'Live rain and snow intensity radar layer',
    gradient: 'from-sky-200 via-blue-500 to-indigo-800',
    ticks: ['Light', 'Moderate', 'Heavy'],
  },
  {
    id: 'clouds_new',
    label: 'Clouds',
    description: 'Global cloud coverage density percentage',
    gradient: 'from-slate-200 via-slate-400 to-slate-700',
    ticks: ['0%', '50%', '100%'],
  },
  {
    id: 'temp_new',
    label: 'Temperature',
    description: 'Surface air temperature distribution',
    gradient: 'from-indigo-500 via-emerald-400 to-red-500',
    ticks: ['-20°C', '10°C', '40°C'],
  },
  {
    id: 'wind_new',
    label: 'Wind',
    description: 'Surface wind velocity field',
    gradient: 'from-cyan-200 via-teal-500 to-purple-700',
    ticks: ['Calm', 'Breeze', 'Gale'],
  },
  {
    id: 'pressure_new',
    label: 'Pressure',
    description: 'Mean sea-level barometric pressure contours',
    gradient: 'from-blue-600 via-emerald-400 to-amber-500',
    ticks: ['960 hPa', '1013 hPa', '1050 hPa'],
  },
];

export function WeatherMapSection({ lat, lon, cityName }: WeatherMapSectionProps) {
  const [layer, setLayer] = useState<MapLayerId>('precipitation_new');
  const [zoom, setZoom] = useState<number>(5);
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});

  const activeLayer = LAYERS.find((l) => l.id === layer) ?? LAYERS[0];

  const tileInfo = useMemo(() => latLonToTile(lat, lon, zoom), [lat, lon, zoom]);
  const maxTile = (1 << zoom) - 1;

  // 3x3 grid of tiles centered on city
  const gridTiles = useMemo(() => {
    const items: Array<{ key: string; x: number; y: number; valid: boolean }> = [];
    const n = 1 << zoom;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = ((tileInfo.tileX + dx) % n + n) % n;
        const ty = tileInfo.tileY + dy;
        const valid = ty >= 0 && ty <= maxTile;
        items.push({
          key: `${layer}-${zoom}-${tx}-${ty}-${dx}-${dy}`,
          x: tx,
          y: ty,
          valid,
        });
      }
    }
    return items;
  }, [layer, zoom, tileInfo.tileX, tileInfo.tileY, maxTile]);

  // Exact marker position inside the 3x3 grid (center tile occupies 33.33%..66.66%)
  const pinLeftPct = ((1 + tileInfo.offsetX) / 3) * 100;
  const pinTopPct = ((1 + tileInfo.offsetY) / 3) * 100;

  return (
    <section id="radar-map" aria-label="Live atmospheric radar map" className="scroll-mt-24">
      <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Atmospheric Radar Layers
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live OpenWeather Weather Maps 1.0 layers centered on {cityName} ({lat.toFixed(2)}°,{' '}
            {lon.toFixed(2)}°).
          </p>
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Map layer selector"
            className="flex min-w-0 max-w-full flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900"
          >
            {LAYERS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={layer === item.id}
                onClick={() => {
                  setLayer(item.id);
                  setFailedTiles({});
                }}
                className={`min-h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  layer === item.id
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="inline-flex shrink-0 items-center rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => {
                setZoom((z) => Math.max(2, z - 1));
                setFailedTiles({});
              }}
              disabled={zoom <= 2}
              aria-label="Zoom out"
              className="flex h-10 w-10 items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="border-x border-slate-200 px-3 font-mono text-xs font-medium text-slate-700 tabular-nums dark:border-slate-800 dark:text-slate-300">
              Z{zoom}
            </span>
            <button
              type="button"
              onClick={() => {
                setZoom((z) => Math.min(8, z + 1));
                setFailedTiles({});
              }}
              disabled={zoom >= 8}
              aria-label="Zoom in"
              className="flex h-10 w-10 items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* 3x3 Stitched Radar Viewport */}
        <div className="relative h-[380px] w-full overflow-hidden bg-[#4B6B8A] transition-colors sm:h-[440px] dark:bg-[#0D1829]">
          {/* Atmospheric Graticule Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(148,163,184,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.35) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />

          {/* Centered Square 3x3 Tile Matrix */}
          <div className="absolute left-1/2 top-1/2 grid aspect-square w-[max(100%,460px)] max-w-[768px] -translate-x-1/2 -translate-y-1/2 grid-cols-3 grid-rows-3">
            {gridTiles.map((tile) => {
              const tileSrc = `/api/tiles/${layer}/${zoom}/${tile.x}/${tile.y}`;
              return (
                <div key={tile.key} className="relative h-full w-full overflow-hidden">
                  {tile.valid && !failedTiles[tile.key] && (
                    <img
                      src={tileSrc}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedTiles((prev) => ({ ...prev, [tile.key]: true }))
                      }
                      className="h-full w-full object-cover opacity-90"
                    />
                  )}
                </div>
              );
            })}

            {/* Exact City Coordinate Crosshair Pin */}
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${pinLeftPct}%`, top: `${pinTopPct}%` }}
            >
              <div className="relative flex items-center justify-center">
                <span className="h-6 w-6 rounded-full border-2 border-white/90 bg-sky-500/30 shadow-md" />
                <span className="absolute h-2 w-2 rounded-full bg-white" />
              </div>
              <div className="mt-1.5 whitespace-nowrap rounded bg-slate-950/85 px-2 py-0.5 text-center font-mono text-[11px] font-medium text-white shadow">
                {cityName}
              </div>
            </div>
          </div>

          {/* Subtle Corner Coordinate Readout */}
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-slate-950/75 px-3 py-1.5 font-mono text-xs text-slate-200 backdrop-blur-sm tabular-nums">
            {lat.toFixed(4)}° N, {lon.toFixed(4)}° E · Tile {tileInfo.tileX}/{tileInfo.tileY}
          </div>
        </div>

        {/* Footer Legend Strip */}
        <div className="flex flex-col justify-between gap-4 border-t border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <p className="text-sm font-medium text-slate-950 dark:text-white">
              {activeLayer.label} Layer
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeLayer.description}
            </p>
          </div>

          <div className="w-full sm:w-64">
            <div className={`h-2 w-full rounded-full bg-gradient-to-r ${activeLayer.gradient}`} />
            <div className="mt-1.5 flex justify-between font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              <span>{activeLayer.ticks[0]}</span>
              <span>{activeLayer.ticks[1]}</span>
              <span>{activeLayer.ticks[2]}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
