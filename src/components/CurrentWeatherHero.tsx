import { useState } from 'react';
import { Bookmark, BookmarkCheck, RefreshCw } from 'lucide-react';
import type { CurrentWeatherResponse, GeoLocation, Units } from '../types/weather';
import {
  capitalizeCondition,
  formatLocalDateTime,
  formatLocalTime,
  formatTemp,
  formatVisibility,
  formatWindDirection,
  formatWindSpeed,
  getWeatherIconUrl,
  selectAtmosphereImage,
} from '../utils/weatherFormat';

interface CurrentWeatherHeroProps {
  current: CurrentWeatherResponse;
  location: GeoLocation | null;
  units: Units;
  isSaved: boolean;
  onToggleSave: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}

function WindCompass({ deg, speed, gust, units }: { deg: number; speed: number; gust?: number; units: Units }) {
  const cardinal = formatWindDirection(deg);
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Wind</p>
        <p className="mt-1 font-display text-2xl font-semibold text-slate-950 tabular-nums dark:text-white">
          {formatWindSpeed(speed, units)}
        </p>
        <p className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
          {cardinal} ({Math.round(deg)}°)
          {typeof gust === 'number' ? ` · Gust ${formatWindSpeed(gust, units)}` : ''}
        </p>
      </div>

      <svg
        viewBox="0 0 88 88"
        className="h-20 w-20 shrink-0 text-slate-400 dark:text-slate-600"
        role="img"
        aria-label={`Wind blowing from ${cardinal} at ${Math.round(deg)} degrees`}
      >
        <circle cx="44" cy="44" r="36" fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="2 3" />
        <circle cx="44" cy="44" r="24" fill="none" stroke="currentColor" strokeWidth="0.75" opacity="0.4" />
        <text x="44" y="13" textAnchor="middle" className="fill-slate-600 text-[9px] font-semibold dark:fill-slate-400">N</text>
        <text x="76" y="47" textAnchor="middle" className="fill-slate-400 text-[8px] dark:fill-slate-500">E</text>
        <text x="44" y="82" textAnchor="middle" className="fill-slate-400 text-[8px] dark:fill-slate-500">S</text>
        <text x="12" y="47" textAnchor="middle" className="fill-slate-400 text-[8px] dark:fill-slate-500">W</text>
        <g transform={`rotate(${deg} 44 44)`}>
          <line
            x1="44"
            y1="62"
            x2="44"
            y2="23"
            className="stroke-sky-600 dark:stroke-sky-400"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <polygon points="44,18 39.5,27 48.5,27" className="fill-sky-600 dark:fill-sky-400" />
          <circle cx="44" cy="44" r="3" className="fill-sky-600 dark:fill-sky-400" />
        </g>
      </svg>
    </div>
  );
}

function DaylightArc({
  nowUnix,
  sunriseUnix,
  sunsetUnix,
  timezone,
}: {
  nowUnix: number;
  sunriseUnix: number;
  sunsetUnix: number;
  timezone: number;
}) {
  const totalDaylight = Math.max(1, sunsetUnix - sunriseUnix);
  const rawProgress = (nowUnix - sunriseUnix) / totalDaylight;
  const clampedProgress = Math.max(0, Math.min(1, rawProgress));
  const isDaytime = nowUnix >= sunriseUnix && nowUnix <= sunsetUnix;

  // Semi-circle from x=12..108, y=52, radius=48
  const angle = Math.PI * (1 - clampedProgress);
  const cx = 60 + 46 * Math.cos(angle);
  const cy = 52 - 40 * Math.sin(angle);

  const daylightHours = Math.floor(totalDaylight / 3600);
  const daylightMinutes = Math.round((totalDaylight % 3600) / 60);

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Daylight</p>
        <p className="mt-1 font-display text-2xl font-semibold text-slate-950 tabular-nums dark:text-white">
          {daylightHours}h {String(daylightMinutes).padStart(2, '0')}m
        </p>
        <p className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
          Rise {formatLocalTime(sunriseUnix, timezone)} · Set {formatLocalTime(sunsetUnix, timezone)}
        </p>
      </div>

      <svg
        viewBox="0 0 120 66"
        className="h-16 w-28 shrink-0"
        role="img"
        aria-label={`Sunrise at ${formatLocalTime(sunriseUnix, timezone)}, sunset at ${formatLocalTime(sunsetUnix, timezone)}`}
      >
        <line
          x1="8"
          y1="52"
          x2="112"
          y2="52"
          stroke="currentColor"
          className="text-slate-300 dark:text-slate-700"
          strokeWidth="1"
        />
        <path
          d="M 14 52 A 46 40 0 0 1 106 52"
          fill="none"
          stroke="currentColor"
          className="text-slate-300 dark:text-slate-700"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        {isDaytime && (
          <circle
            cx={cx}
            cy={cy}
            r="5"
            className="fill-amber-500 stroke-white dark:stroke-slate-900"
            strokeWidth="2"
          />
        )}
        <circle cx="14" cy="52" r="2.2" className="fill-slate-400 dark:fill-slate-500" />
        <circle cx="106" cy="52" r="2.2" className="fill-slate-400 dark:fill-slate-500" />
      </svg>
    </div>
  );
}

export function CurrentWeatherHero({
  current,
  location,
  units,
  isSaved,
  onToggleSave,
  onRefresh,
  refreshing,
}: CurrentWeatherHeroProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const primaryCondition = current.weather[0] ?? {
    id: 800,
    main: 'Clear',
    description: 'clear sky',
    icon: '01d',
  };

  const backdrop = selectAtmosphereImage(primaryCondition.id, primaryCondition.icon);
  const iconUrl = getWeatherIconUrl(primaryCondition.icon);

  const displayName = location?.name || current.name;
  const regionParts = [location?.state, location?.country || current.sys.country].filter(Boolean);
  const precip1h = current.rain?.['1h'] ?? current.snow?.['1h'];

  return (
    <section id="overview" aria-label="Current weather overview" className="scroll-mt-24">
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Dominant Focal Anchor: Atmospheric Current Weather Stage */}
        <div className="relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 bg-gradient-to-br from-slate-800 via-sky-900 to-slate-950 p-6 text-white sm:p-8 lg:col-span-7 dark:border-slate-800">
          {!imgFailed && (
            <img
              src={backdrop.src}
              alt={backdrop.alt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
          )}
          {/* Measured contrast scrim for guaranteed >= 4.5:1 legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/88 via-slate-950/45 to-slate-950/35"
          />

          {/* Top Bar inside Hero: Location + Actions */}
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1
                className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                {displayName}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-200">
                {regionParts.length > 0 && <span>{regionParts.join(', ')}</span>}
                {regionParts.length > 0 && <span aria-hidden="true">·</span>}
                <span className="tabular-nums">
                  {formatLocalDateTime(current.dt, current.timezone)} local
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleSave}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-slate-950/55 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-slate-950/75 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
              >
                {isSaved ? (
                  <BookmarkCheck className="h-4 w-4 text-sky-300" aria-hidden="true" />
                ) : (
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{isSaved ? 'Saved' : 'Save City'}</span>
              </button>

              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                aria-label="Refresh weather data"
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-slate-950/55 text-white backdrop-blur-sm transition-colors hover:bg-slate-950/75 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-white"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Bottom Temperature & Condition Display */}
          <div className="relative z-10 mt-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="font-display text-7xl font-semibold leading-none tracking-tight text-white tabular-nums sm:text-8xl">
                {formatTemp(current.main.temp)}
              </span>
              {iconUrl && (
                <img
                  src={iconUrl}
                  alt={primaryCondition.description}
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 -my-2 drop-shadow-md"
                />
              )}
            </div>

            <div className="sm:text-right">
              <p className="text-xl font-medium text-white">
                {capitalizeCondition(primaryCondition.description)}
              </p>
              <p className="mt-1 text-sm text-slate-200 tabular-nums">
                Feels like {formatTemp(current.main.feels_like)} · High{' '}
                {formatTemp(current.main.temp_max)} · Low {formatTemp(current.main.temp_min)}
              </p>
              {typeof precip1h === 'number' && (
                <p className="mt-1 font-mono text-xs text-sky-200 tabular-nums">
                  Precipitation (1h): {precip1h.toFixed(1)} mm
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Telemetry Panel: Single Elevation, Hairline Dividers */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
            <div className="p-5 sm:p-6">
              <WindCompass
                deg={current.wind.deg ?? 0}
                speed={current.wind.speed}
                gust={current.wind.gust}
                units={units}
              />
            </div>

            <div className="p-5 sm:p-6">
              <DaylightArc
                nowUnix={current.dt}
                sunriseUnix={current.sys.sunrise}
                sunsetUnix={current.sys.sunset}
                timezone={current.timezone}
              />
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-slate-200/80 sm:grid-cols-3 dark:divide-slate-800">
              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Humidity</p>
                <p className="mt-1.5 font-mono text-lg font-semibold text-slate-950 tabular-nums dark:text-white">
                  {current.main.humidity}%
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pressure</p>
                <p className="mt-1.5 font-mono text-lg font-semibold text-slate-950 tabular-nums dark:text-white">
                  {current.main.pressure}{' '}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">hPa</span>
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Visibility</p>
                <p className="mt-1.5 font-mono text-lg font-semibold text-slate-950 tabular-nums dark:text-white">
                  {formatVisibility(current.visibility, units)}
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cloud cover</p>
                <p className="mt-1.5 font-mono text-lg font-semibold text-slate-950 tabular-nums dark:text-white">
                  {current.clouds.all}%
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {current.main.sea_level ? 'Sea level' : 'Temp spread'}
                </p>
                <p className="mt-1.5 font-mono text-lg font-semibold text-slate-950 tabular-nums dark:text-white">
                  {current.main.sea_level ? (
                    <>
                      {current.main.sea_level}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        hPa
                      </span>
                    </>
                  ) : (
                    `${formatTemp(current.main.temp_min)} / ${formatTemp(current.main.temp_max)}`
                  )}
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Coordinates</p>
                <p className="mt-1.5 font-mono text-sm font-medium text-slate-900 tabular-nums dark:text-slate-200">
                  {current.coord.lat.toFixed(2)}°, {current.coord.lon.toFixed(2)}°
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
