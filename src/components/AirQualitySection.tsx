import type { AirPollutionResponse } from '../types/weather';
import { formatHourShort, getAqiMeta } from '../utils/weatherFormat';

interface AirQualitySectionProps {
  airQuality: AirPollutionResponse;
  airQualityForecast: AirPollutionResponse | null;
  timezoneOffset: number;
}

interface PollutantSpec {
  key: keyof AirPollutionResponse['list'][number]['components'];
  symbol: string;
  name: string;
  referenceMax: number;
}

const POLLUTANTS: PollutantSpec[] = [
  { key: 'pm2_5', symbol: 'PM2.5', name: 'Fine Particulate Matter', referenceMax: 75 },
  { key: 'pm10', symbol: 'PM10', name: 'Coarse Particulate Matter', referenceMax: 200 },
  { key: 'o3', symbol: 'O₃', name: 'Ground-Level Ozone', referenceMax: 180 },
  { key: 'no2', symbol: 'NO₂', name: 'Nitrogen Dioxide', referenceMax: 200 },
  { key: 'so2', symbol: 'SO₂', name: 'Sulfur Dioxide', referenceMax: 350 },
  { key: 'co', symbol: 'CO', name: 'Carbon Monoxide', referenceMax: 15400 },
  { key: 'nh3', symbol: 'NH₃', name: 'Ammonia', referenceMax: 200 },
];

export function AirQualitySection({
  airQuality,
  airQualityForecast,
  timezoneOffset,
}: AirQualitySectionProps) {
  const latest = airQuality.list[0];
  if (!latest) return null;

  const aqi = latest.main.aqi;
  const meta = getAqiMeta(aqi);

  // Sample every 3 hours for next 24h (8 readings)
  const forecastStrip = (airQualityForecast?.list ?? [])
    .filter((_item, idx) => idx % 3 === 0)
    .slice(0, 8);

  return (
    <section id="air-quality" aria-label="Air quality and atmospheric pollutants" className="scroll-mt-24">
      <div className="mb-4">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
          Air Quality & Pollutants
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Real-time Air Quality Index (1–5 scale) and gas concentrations measured in μg/m³.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: AQI Rating & 24h Trend */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Current Air Quality Index
            </p>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="font-display text-5xl font-semibold text-slate-950 tabular-nums dark:text-white">
                {aqi}
              </span>
              <span className="text-sm text-slate-400 dark:text-slate-500">/ 5</span>
              <span className={`text-lg font-semibold ${meta.accentText}`}>{meta.label}</span>
            </div>

            {/* 5-step AQI Scale */}
            <div className="mt-4 grid grid-cols-5 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((step) => {
                const active = step <= aqi;
                const stepColors = [
                  'bg-emerald-600 dark:bg-emerald-400',
                  'bg-sky-600 dark:bg-sky-400',
                  'bg-amber-500 dark:bg-amber-400',
                  'bg-orange-600 dark:bg-orange-400',
                  'bg-red-600 dark:bg-red-500',
                ];
                return (
                  <div
                    key={step}
                    className={`h-2 rounded-full ${
                      active ? stepColors[aqi - 1] : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                );
              })}
            </div>

            <div className="mt-2 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>1 Good</span>
              <span>3 Moderate</span>
              <span>5 Very Poor</span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {meta.guidance}
            </p>
          </div>

          {forecastStrip.length > 0 && (
            <div className="mt-6 border-t border-slate-200/80 pt-4 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                24-Hour AQI Outlook
              </p>
              <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
                {forecastStrip.map((entry) => {
                  const entryMeta = getAqiMeta(entry.main.aqi);
                  return (
                    <div key={entry.dt} className="flex flex-col items-center text-center">
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {formatHourShort(entry.dt, timezoneOffset)}
                      </span>
                      <span className={`mt-1 font-mono text-sm font-semibold tabular-nums ${entryMeta.accentText}`}>
                        {entry.main.aqi}
                      </span>
                      <span className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                        {entryMeta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Pollutant Concentrations Table/Grid */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Atmospheric Composition
            </h3>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
            {POLLUTANTS.map((p) => {
              const rawVal = latest.components[p.key] ?? 0;
              const pct = Math.min(100, Math.max(2, (rawVal / p.referenceMax) * 100));

              return (
                <div
                  key={p.key}
                  className="grid grid-cols-12 items-center gap-4 px-5 py-3 text-sm"
                >
                  <div className="col-span-5 sm:col-span-4">
                    <span className="font-mono text-xs font-semibold text-slate-950 dark:text-white">
                      {p.symbol}
                    </span>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{p.name}</p>
                  </div>

                  <div className="col-span-4 sm:col-span-5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${meta.barFill}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="col-span-3 text-right font-mono text-xs font-medium text-slate-900 tabular-nums dark:text-slate-100">
                    {rawVal >= 100 ? Math.round(rawVal) : rawVal.toFixed(1)}{' '}
                    <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      μg/m³
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
