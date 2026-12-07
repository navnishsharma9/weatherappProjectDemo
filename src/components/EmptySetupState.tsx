import { AlertCircle, RefreshCw } from 'lucide-react';
import type { ApiErrorState } from '../types/weather';
import skyClearDay from '../assets/images/sky_clear_day_1796660411468.jpg';

interface EmptySetupStateProps {
  error: ApiErrorState;
  onRetry: () => void;
  retrying: boolean;
}

const FREE_APIS = [
  {
    name: 'Current Weather 2.5',
    detail: 'Live temperature, feels-like, wind compass, pressure, visibility, clouds, and solar arc.',
  },
  {
    name: '5-Day / 3-Hour Forecast 2.5',
    detail: '40 three-hour intervals with interactive temperature curves, precipitation probability, and daily highs/lows.',
  },
  {
    name: 'Direct & Reverse Geocoding 1.0',
    detail: 'Instant global city search autocomplete plus one-click browser geolocation lookup.',
  },
  {
    name: 'Air Pollution & Forecast 2.5',
    detail: 'Real-time Air Quality Index (1–5), 24-hour outlook, and PM2.5, PM10, O₃, NO₂, SO₂, CO, and NH₃ readings.',
  },
  {
    name: 'Weather Maps 1.0 Tile Layers',
    detail: 'Server-proxied Precipitation, Clouds, Temperature, Wind Speed, and Sea Pressure radar overlays.',
  },
];

export function EmptySetupState({ error, onRetry, retrying }: EmptySetupStateProps) {
  const isKeyIssue = error.code === 'API_KEY_MISSING' || error.code === 'API_KEY_INVALID';

  return (
    <section
      aria-label="Configuration and connection status"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Editorial Atmospheric Banner */}
      <div className="relative flex min-h-[220px] flex-col justify-end overflow-hidden bg-gradient-to-br from-slate-800 via-sky-900 to-slate-950 p-6 text-white sm:p-8">
        <img
          src={skyClearDay}
          alt="Clear daytime sky above a coastal horizon"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/30"
        />

        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center gap-2 text-sm font-medium text-sky-300">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isKeyIssue ? 'OpenWeather API key required' : 'Unable to load weather data'}
            </span>
          </div>
          <h1
            className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            {isKeyIssue
              ? 'Connect your free OpenWeatherMap API key to stream live atmospheric data.'
              : 'We could not reach OpenWeatherMap for this location.'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">
            {isKeyIssue
              ? 'Add API_KEY to your server environment variables (for example in Settings → Secrets or a local .env file). Your key stays strictly on the Express backend and is never sent to the browser.'
              : error.message}
          </p>

          <div className="mt-5">
            <button
              type="button"
              onClick={onRetry}
              disabled={retrying}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <RefreshCw
                className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{retrying ? 'Checking...' : 'Retry Connection'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Connected Free OpenWeather APIs Summary */}
      <div className="border-t border-slate-200/80 p-6 sm:p-8 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
          OpenWeatherMap Free APIs Ready on This Server
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2 lg:grid-cols-3">
          {FREE_APIS.map((api, index) => (
            <div key={api.name} className="border-t border-slate-200/80 pt-3 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                0{index + 1}. {api.name}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {api.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
