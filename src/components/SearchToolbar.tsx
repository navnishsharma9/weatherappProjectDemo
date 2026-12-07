import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Loader2, Monitor, Moon, Search, Sun, X } from 'lucide-react';
import type { GeoLocation, Units } from '../types/weather';
import type { ThemePreference } from '../App';

interface SearchToolbarProps {
  units: Units;
  onUnitsChange: (units: Units) => void;
  theme: ThemePreference;
  onThemeChange: (theme: ThemePreference) => void;
  savedCities: GeoLocation[];
  activeLocation: GeoLocation | null;
  onSelectLocation: (loc: GeoLocation) => void;
  onRemoveSavedCity: (loc: GeoLocation) => void;
  onSearchDirectCity: (query: string) => void;
}

export function SearchToolbar({
  units,
  onUnitsChange,
  theme,
  onThemeChange,
  savedCities,
  activeLocation,
  onSelectLocation,
  onRemoveSavedCity,
  onSearchDirectCity,
}: SearchToolbarProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeoLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchMessage(null);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchMessage(null);
      try {
        const res = await fetch(
          `/api/geo/direct?q=${encodeURIComponent(trimmed)}&limit=5`,
          { signal: controller.signal },
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setSuggestions([]);
          setSearchMessage(data?.message || 'Unable to search cities.');
          return;
        }
        const results: GeoLocation[] = Array.isArray(data?.results) ? data.results : [];
        setSuggestions(results);
        setHighlightIndex(results.length > 0 ? 0 : -1);
        if (results.length === 0) {
          setSearchMessage(`No matching locations for "${trimmed}".`);
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setSuggestions([]);
        setSearchMessage('Search unavailable right now.');
      } finally {
        setSearching(false);
      }
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function pickLocation(loc: GeoLocation) {
    onSelectLocation(loc);
    setQuery('');
    setSuggestions([]);
    setOpen(false);
    setHighlightIndex(-1);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setOpen(true);
        setHighlightIndex((prev) => (prev + 1) % suggestions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setOpen(true);
        setHighlightIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && highlightIndex >= 0 && suggestions[highlightIndex]) {
        pickLocation(suggestions[highlightIndex]);
      } else if (query.trim().length > 0) {
        onSearchDirectCity(query.trim());
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <section
      aria-label="City search and display preferences"
      className="border-b border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900/60"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Live Geocoding Search Input */}
          <div ref={containerRef} className="relative w-full lg:max-w-md">
            <label htmlFor="city-search-input" className="sr-only">
              Search city, region, or postal code
            </label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                id="city-search-input"
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={handleKeyDown}
                placeholder="Search any city worldwide (e.g. Tokyo, Zurich, Austin)..."
                autoComplete="off"
                role="combobox"
                aria-expanded={open && (suggestions.length > 0 || Boolean(searchMessage))}
                aria-controls="city-search-listbox"
                className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600/20 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:bg-slate-950"
              />
              {searching ? (
                <Loader2
                  className="absolute right-3.5 h-4 w-4 animate-spin text-slate-400"
                  aria-hidden="true"
                />
              ) : query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSuggestions([]);
                    setSearchMessage(null);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            {open && query.trim().length >= 2 && (suggestions.length > 0 || searchMessage) && (
              <div
                id="city-search-listbox"
                role="listbox"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                {suggestions.length > 0 ? (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {suggestions.map((loc, idx) => {
                      const active = idx === highlightIndex;
                      return (
                        <li key={`${loc.lat}-${loc.lon}-${loc.name}`}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => pickLocation(loc)}
                            onMouseEnter={() => setHighlightIndex(idx)}
                            className={`flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left text-sm transition-colors ${
                              active
                                ? 'bg-sky-50 text-slate-950 dark:bg-sky-950/60 dark:text-white'
                                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70'
                            }`}
                          >
                            <span className="truncate font-medium">
                              {loc.name}
                              {loc.state ? `, ${loc.state}` : ''}
                              {loc.country ? ` · ${loc.country}` : ''}
                            </span>
                            <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0 dark:text-slate-400">
                              {loc.lat.toFixed(2)}, {loc.lon.toFixed(2)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
                    {searchMessage}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right Controls: Unit Toggle & Theme Toggle */}
          <div className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-3">
            <div
              role="group"
              aria-label="Temperature units"
              className="inline-flex max-w-full items-center rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-950"
            >
              <button
                type="button"
                aria-pressed={units === 'metric'}
                onClick={() => onUnitsChange('metric')}
                className={`min-h-8 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 sm:px-3 ${
                  units === 'metric'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <span>°C</span>
                <span className="hidden sm:inline"> · km/h</span>
              </button>
              <button
                type="button"
                aria-pressed={units === 'imperial'}
                onClick={() => onUnitsChange('imperial')}
                className={`min-h-8 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 sm:px-3 ${
                  units === 'imperial'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <span>°F</span>
                <span className="hidden sm:inline"> · mph</span>
              </button>
            </div>

            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex max-w-full items-center rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-950"
            >
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => onThemeChange('light')}
                aria-label="Switch to light theme"
                title="Light theme"
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  theme === 'light'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </button>
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => onThemeChange('dark')}
                aria-label="Switch to dark theme"
                title="Dark theme"
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  theme === 'dark'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </button>
              <button
                type="button"
                aria-pressed={theme === 'system'}
                onClick={() => onThemeChange('system')}
                aria-label="Match system theme"
                title="Auto (System theme)"
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  theme === 'system'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Auto</span>
              </button>
            </div>
          </div>
        </div>

        {/* Saved / Quick Cities Selector */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0 dark:text-slate-400">
            Saved cities
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            /
          </span>
          <div className="flex items-center gap-1.5">
            {savedCities.map((city) => {
              const isSelected =
                activeLocation &&
                Math.abs(activeLocation.lat - city.lat) < 0.05 &&
                Math.abs(activeLocation.lon - city.lon) < 0.05;
              return (
                <div
                  key={`${city.name}-${city.lat.toFixed(2)}-${city.lon.toFixed(2)}`}
                  className={`inline-flex items-center rounded-md border text-xs font-medium transition-colors shrink-0 ${
                    isSelected
                      ? 'border-sky-600/40 bg-sky-50 text-sky-900 dark:border-sky-400/40 dark:bg-sky-950/60 dark:text-sky-200'
                      : 'border-slate-200 bg-transparent text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectLocation(city)}
                    className="min-h-8 px-2.5 py-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                  >
                    {city.name}
                    {city.country ? `, ${city.country}` : ''}
                  </button>
                  {savedCities.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveSavedCity(city)}
                      aria-label={`Remove ${city.name} from saved cities`}
                      className="flex h-8 w-6 items-center justify-center pr-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
