import { useCallback, useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { SearchToolbar } from './components/SearchToolbar';
import { CurrentWeatherHero } from './components/CurrentWeatherHero';
import { ForecastSection } from './components/ForecastSection';
import { AirQualitySection } from './components/AirQualitySection';
import { WeatherMapSection } from './components/WeatherMapSection';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { EmptySetupState } from './components/EmptySetupState';
import type {
  ApiErrorState,
  GeoLocation,
  Units,
  WeatherBundleResponse,
} from './types/weather';

const DEFAULT_CITIES: GeoLocation[] = [
  { name: 'London', state: 'England', country: 'GB', lat: 51.5073, lon: -0.1276 },
  { name: 'Tokyo', country: 'JP', lat: 35.6762, lon: 139.6503 },
  { name: 'New York', state: 'New York', country: 'US', lat: 40.7128, lon: -74.006 },
  { name: 'San Francisco', state: 'California', country: 'US', lat: 37.7749, lon: -122.4194 },
  { name: 'Reykjavik', country: 'IS', lat: 64.1466, lon: -21.9426 },
];

const STORAGE_KEYS = {
  savedCities: 'atmos_saved_cities_v1',
  units: 'atmos_units_v1',
  theme: 'atmos_theme_v1',
};

function loadInitialSavedCities(): GeoLocation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.savedCities);
    if (!raw) return DEFAULT_CITIES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter(
        (c): c is GeoLocation =>
          c && typeof c.name === 'string' && typeof c.lat === 'number' && typeof c.lon === 'number',
      );
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_CITIES;
}

function loadInitialUnits(): Units {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.units);
    if (stored === 'imperial' || stored === 'metric') return stored;
  } catch {
    // Ignore storage read errors
  }
  return 'metric';
}

export type ThemePreference = 'light' | 'dark' | 'system';

function loadInitialTheme(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.theme);
    if (stored === 'dark' || stored === 'light' || stored === 'system') return stored;
  } catch {
    // Ignore storage read errors
  }
  return 'system';
}

export function App() {
  const [savedCities, setSavedCities] = useState<GeoLocation[]>(loadInitialSavedCities);
  const [activeLocation, setActiveLocation] = useState<GeoLocation>(() => loadInitialSavedCities()[0] ?? DEFAULT_CITIES[0]);
  const [units, setUnits] = useState<Units>(loadInitialUnits);
  const [theme, setTheme] = useState<ThemePreference>(loadInitialTheme);

  const [bundle, setBundle] = useState<WeatherBundleResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [locating, setLocating] = useState<boolean>(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [error, setError] = useState<ApiErrorState | null>(null);
  const [activeSection, setActiveSection] = useState<string>('overview');

  // Sync Tailwind dark class and native colorScheme on <html>
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    function applyTheme() {
      const resolvedDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      document.documentElement.classList.toggle('dark', resolvedDark);
      document.documentElement.style.colorScheme = resolvedDark ? 'dark' : 'light';
    }

    applyTheme();
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage write errors
    }

    if (theme === 'system') {
      mediaQuery.addEventListener('change', applyTheme);
      return () => mediaQuery.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.units, units);
    } catch {
      // Ignore storage write errors
    }
  }, [units]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.savedCities, JSON.stringify(savedCities));
    } catch {
      // Ignore storage write errors
    }
  }, [savedCities]);

  const fetchWeather = useCallback(
    async (loc: GeoLocation, selectedUnits: Units, isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams({
          lat: String(loc.lat),
          lon: String(loc.lon),
          units: selectedUnits,
        });
        const response = await fetch(`/api/weather/bundle?${params.toString()}`);
        const payload = await response.json().catch(() => null);

        if (!response.ok) {
          setBundle(null);
          setError({
            code: payload?.code || 'UPSTREAM_ERROR',
            message: payload?.message || 'Unable to load weather data for this location.',
          });
          return;
        }

        setBundle(payload as WeatherBundleResponse);
      } catch {
        setBundle(null);
        setError({
          code: 'NETWORK_ERROR',
          message: 'Network error while communicating with the weather server.',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    fetchWeather(activeLocation, units);
  }, [activeLocation, units, fetchWeather]);

  // Track active section during scroll
  useEffect(() => {
    const sectionIds = ['overview', 'forecast', 'air-quality', 'radar-map'];
    function handleScroll() {
      const scrollY = window.scrollY + 180;
      let current = 'overview';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollY) {
          current = id;
        }
      }
      setActiveSection(current);
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  function handleNavigate(sectionId: string) {
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function handleSearchDirectCity(cityQuery: string) {
    setLoading(true);
    setError(null);
    setGeoNotice(null);

    try {
      const params = new URLSearchParams({ city: cityQuery, units });
      const response = await fetch(`/api/weather/bundle?${params.toString()}`);
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        setError({
          code: payload?.code || 'CITY_NOT_FOUND',
          message: payload?.message || `Could not find "${cityQuery}".`,
        });
        setBundle(null);
        return;
      }

      const resolved: GeoLocation = payload.location || {
        name: payload.current?.name || cityQuery,
        country: payload.current?.sys?.country || '',
        lat: payload.current?.coord?.lat ?? 0,
        lon: payload.current?.coord?.lon ?? 0,
      };
      setActiveLocation(resolved);
      setBundle(payload as WeatherBundleResponse);
    } catch {
      setError({
        code: 'NETWORK_ERROR',
        message: 'Network error while searching for that city.',
      });
    } finally {
      setLoading(false);
    }
  }

  function handleUseLocation() {
    setGeoNotice(null);
    if (!('geolocation' in navigator)) {
      setGeoNotice('Geolocation is not supported in this browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const res = await fetch(
            `/api/geo/reverse?lat=${encodeURIComponent(String(latitude))}&lon=${encodeURIComponent(String(longitude))}`,
          );
          const data = await res.json().catch(() => null);
          if (res.ok && data?.location) {
            setActiveLocation(data.location as GeoLocation);
          } else {
            setActiveLocation({
              name: 'Current Location',
              country: '',
              lat: latitude,
              lon: longitude,
            });
          }
        } catch {
          setActiveLocation({
            name: 'Current Location',
            country: '',
            lat: latitude,
            lon: longitude,
          });
        } finally {
          setLocating(false);
        }
      },
      (geoErr) => {
        setLocating(false);
        setGeoNotice(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission was declined. You can search for any city below.'
            : 'Unable to determine your current location right now.',
        );
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  const isCurrentSaved = savedCities.some(
    (c) =>
      Math.abs(c.lat - activeLocation.lat) < 0.05 &&
      Math.abs(c.lon - activeLocation.lon) < 0.05,
  );

  function handleToggleSave() {
    if (isCurrentSaved) {
      if (savedCities.length <= 1) return;
      setSavedCities((prev) =>
        prev.filter(
          (c) =>
            !(
              Math.abs(c.lat - activeLocation.lat) < 0.05 &&
              Math.abs(c.lon - activeLocation.lon) < 0.05
            ),
        ),
      );
    } else {
      const cityToSave: GeoLocation = {
        name: activeLocation.name || bundle?.current.name || 'Saved City',
        state: activeLocation.state,
        country: activeLocation.country || bundle?.current.sys.country || '',
        lat: activeLocation.lat,
        lon: activeLocation.lon,
      };
      setSavedCities((prev) => [cityToSave, ...prev].slice(0, 10));
    }
  }

  function handleRemoveSavedCity(city: GeoLocation) {
    setSavedCities((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter(
        (c) => !(Math.abs(c.lat - city.lat) < 0.05 && Math.abs(c.lon - city.lon) < 0.05),
      );
    });
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900 transition-colors dark:bg-[#0B1120] dark:text-slate-100">
      <TopBar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onUseLocation={handleUseLocation}
        locating={locating}
      />

      <SearchToolbar
        units={units}
        onUnitsChange={setUnits}
        theme={theme}
        onThemeChange={setTheme}
        savedCities={savedCities}
        activeLocation={activeLocation}
        onSelectLocation={(loc) => {
          setGeoNotice(null);
          setActiveLocation(loc);
        }}
        onRemoveSavedCity={handleRemoveSavedCity}
        onSearchDirectCity={handleSearchDirectCity}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {geoNotice && (
          <div
            role="status"
            className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <span>{geoNotice}</span>
            <button
              type="button"
              onClick={() => setGeoNotice(null)}
              className="text-xs font-semibold underline hover:no-underline whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && !bundle ? (
          <LoadingSkeleton />
        ) : error ? (
          <EmptySetupState
            error={error}
            onRetry={() => fetchWeather(activeLocation, units, true)}
            retrying={refreshing || loading}
          />
        ) : bundle ? (
          <div className="space-y-12">
            <CurrentWeatherHero
              current={bundle.current}
              location={activeLocation}
              units={units}
              isSaved={isCurrentSaved}
              onToggleSave={handleToggleSave}
              onRefresh={() => fetchWeather(activeLocation, units, true)}
              refreshing={refreshing}
            />

            {bundle.forecast && (
              <ForecastSection forecast={bundle.forecast} units={units} />
            )}

            {bundle.airQuality && (
              <AirQualitySection
                airQuality={bundle.airQuality}
                airQualityForecast={bundle.airQualityForecast}
                timezoneOffset={bundle.current.timezone}
              />
            )}

            <WeatherMapSection
              lat={bundle.current.coord.lat}
              lon={bundle.current.coord.lon}
              cityName={activeLocation.name || bundle.current.name}
            />
          </div>
        ) : null}
      </main>

      <footer className="mt-16 border-t border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-950/40">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8 dark:text-slate-400">
          <p>
            Atmos · Powered by OpenWeatherMap Free APIs (Current Weather, 5-Day Forecast, Geocoding, Air Pollution, Weather Maps)
          </p>
          {bundle && (
            <p className="font-mono tabular-nums">
              Updated {new Date(bundle.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}

export default App;
