import { useEffect, useMemo, useState } from 'react';
import type { ForecastItem, ForecastResponse, Units } from '../types/weather';
import {
  capitalizeCondition,
  formatHourShort,
  formatTemp,
  formatWindSpeed,
  getWeatherIconUrl,
  groupForecastByDay,
} from '../utils/weatherFormat';

interface ForecastSectionProps {
  forecast: ForecastResponse;
  units: Units;
}

export function ForecastSection({ forecast, units }: ForecastSectionProps) {
  const timezone = forecast.city.timezone;
  const dailySummaries = useMemo(
    () => groupForecastByDay(forecast.list, timezone),
    [forecast.list, timezone],
  );

  const [selectedDayKey, setSelectedDayKey] = useState<string>('next24');
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);

  useEffect(() => {
    setSelectedDayKey('next24');
    setSelectedSlotIdx(0);
  }, [forecast.city.name, forecast.city.coord.lat, forecast.city.coord.lon]);

  const activeSlots: ForecastItem[] = useMemo(() => {
    if (selectedDayKey === 'next24') {
      return forecast.list.slice(0, 8);
    }
    const day = dailySummaries.find((d) => d.dateKey === selectedDayKey);
    return day ? day.items : forecast.list.slice(0, 8);
  }, [selectedDayKey, dailySummaries, forecast.list]);

  const safeSlotIndex = Math.min(selectedSlotIdx, Math.max(0, activeSlots.length - 1));
  const activeSlot = activeSlots[safeSlotIndex];

  // Global 5-day temperature bounds for visual range bars
  const globalMin = useMemo(
    () => Math.min(...dailySummaries.map((d) => d.minTemp)),
    [dailySummaries],
  );
  const globalMax = useMemo(
    () => Math.max(...dailySummaries.map((d) => d.maxTemp)),
    [dailySummaries],
  );
  const globalSpan = Math.max(1, globalMax - globalMin);

  // SVG Chart coordinates
  const chartWidth = 720;
  const chartHeight = 190;
  const padLeft = 36;
  const padRight = 36;
  const padTop = 28;
  const padBottom = 32;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const slotTemps = activeSlots.map((s) => s.main.temp);
  const minChartTemp = Math.min(...slotTemps) - 2;
  const maxChartTemp = Math.max(...slotTemps) + 2;
  const chartSpan = Math.max(2, maxChartTemp - minChartTemp);

  const points = activeSlots.map((item, idx) => {
    const x =
      activeSlots.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (activeSlots.length - 1)) * plotW;
    const y = padTop + (1 - (item.main.temp - minChartTemp) / chartSpan) * plotH;
    return { x, y, item, idx };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(chartHeight - padBottom).toFixed(1)} L ${points[0].x.toFixed(1)} ${(chartHeight - padBottom).toFixed(1)} Z`
      : '';

  return (
    <section id="forecast" aria-label="5-day and 3-hour weather forecast" className="scroll-mt-24">
      <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            5-Day & 3-Hour Forecast
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select a time interval or day to inspect temperature curves, precipitation chance, and wind.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Forecast interval window"
          className="flex min-w-0 max-w-full flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedDayKey === 'next24'}
            onClick={() => {
              setSelectedDayKey('next24');
              setSelectedSlotIdx(0);
            }}
            className={`min-h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
              selectedDayKey === 'next24'
                ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Next 24h
          </button>
          {dailySummaries.map((day) => (
            <button
              key={day.dateKey}
              type="button"
              role="tab"
              aria-selected={selectedDayKey === day.dateKey}
              onClick={() => {
                setSelectedDayKey(day.dateKey);
                setSelectedSlotIdx(0);
              }}
              className={`min-h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                selectedDayKey === day.dateKey
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {day.dayLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 3-Hour Temperature & Precipitation Trend Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          {activeSlot && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {getWeatherIconUrl(activeSlot.weather[0]?.icon) && (
                  <img
                    src={getWeatherIconUrl(activeSlot.weather[0]?.icon)!}
                    alt={activeSlot.weather[0]?.description || 'Forecast condition'}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11"
                  />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-950 dark:text-white">
                    {formatHourShort(activeSlot.dt, timezone)} ·{' '}
                    {capitalizeCondition(activeSlot.weather[0]?.description || '')}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    Feels like {formatTemp(activeSlot.main.feels_like)} · Humidity{' '}
                    {activeSlot.main.humidity}% · Wind {formatWindSpeed(activeSlot.wind.speed, units)}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <p className="font-display text-3xl font-semibold text-slate-950 tabular-nums dark:text-white">
                  {formatTemp(activeSlot.main.temp)}
                </p>
                <p className="font-mono text-xs text-sky-700 tabular-nums dark:text-sky-400">
                  Precip {Math.round((activeSlot.pop ?? 0) * 100)}%
                </p>
              </div>
            </div>
          )}

          {/* SVG Temperature Curve + Precipitation Bars */}
          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="h-48 w-full min-w-[460px]"
              role="img"
              aria-label="Temperature and precipitation probability chart"
            >
              <defs>
                <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1" className="text-sky-600 dark:text-sky-400">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Subtle horizontal reference lines */}
              {[0, 0.5, 1].map((t) => {
                const y = padTop + t * plotH;
                return (
                  <line
                    key={t}
                    x1={padLeft}
                    y1={y}
                    x2={chartWidth - padRight}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Precipitation probability bars */}
              {points.map((pt) => {
                const pop = pt.item.pop ?? 0;
                const barH = Math.max(0, pop * 36);
                return (
                  <rect
                    key={`bar-${pt.item.dt}`}
                    x={pt.x - 10}
                    y={chartHeight - padBottom - barH}
                    width="20"
                    height={barH}
                    rx="3"
                    className="fill-sky-500/20 dark:fill-sky-400/20"
                  />
                );
              })}

              {/* Area and curve */}
              {areaPath && <path d={areaPath} fill="url(#tempAreaGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#0284c7"
                  className="dark:stroke-sky-400"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Interactive nodes */}
              {points.map((pt) => {
                const isActive = pt.idx === safeSlotIndex;
                return (
                  <g
                    key={pt.item.dt}
                    onClick={() => setSelectedSlotIdx(pt.idx)}
                    className="cursor-pointer"
                  >
                    <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5.5 : 3.5}
                      className={
                        isActive
                          ? 'fill-sky-700 stroke-white dark:fill-sky-300 dark:stroke-slate-900'
                          : 'fill-white stroke-sky-600 dark:fill-slate-900 dark:stroke-sky-400'
                      }
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 11}
                      textAnchor="middle"
                      className={`font-mono text-[11px] font-medium tabular-nums ${
                        isActive
                          ? 'fill-slate-950 dark:fill-white'
                          : 'fill-slate-600 dark:fill-slate-400'
                      }`}
                    >
                      {formatTemp(pt.item.main.temp)}
                    </text>
                    <text
                      x={pt.x}
                      y={chartHeight - 10}
                      textAnchor="middle"
                      className="font-mono text-[11px] fill-slate-500 dark:fill-slate-400"
                    >
                      {formatHourShort(pt.item.dt, timezone)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Clickable 3-Hour Interval Strip */}
          <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-200/80 pt-3 sm:grid-cols-8 dark:border-slate-800">
            {activeSlots.map((item, idx) => {
              const isActive = idx === safeSlotIndex;
              const icon = getWeatherIconUrl(item.weather[0]?.icon);
              return (
                <button
                  key={item.dt}
                  type="button"
                  onClick={() => setSelectedSlotIdx(idx)}
                  className={`flex flex-col items-center rounded-lg px-1.5 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    isActive
                      ? 'bg-sky-50 text-slate-950 dark:bg-sky-950/60 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="font-mono text-[11px] tabular-nums">
                    {formatHourShort(item.dt, timezone)}
                  </span>
                  {icon && (
                    <img
                      src={icon}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="my-0.5 h-8 w-8"
                    />
                  )}
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {formatTemp(item.main.temp)}
                  </span>
                  <span className="font-mono text-[10px] text-sky-700 tabular-nums dark:text-sky-400">
                    {Math.round((item.pop ?? 0) * 100)}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: High-Density 5-Day Breakdown Table */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Daily Outlook
            </h3>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
            {dailySummaries.map((day) => {
              const isSelected = selectedDayKey === day.dateKey;
              const leftPct = ((day.minTemp - globalMin) / globalSpan) * 100;
              const widthPct = Math.max(8, ((day.maxTemp - day.minTemp) / globalSpan) * 100);
              const icon = getWeatherIconUrl(day.condition.icon);

              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => {
                    setSelectedDayKey(day.dateKey);
                    setSelectedSlotIdx(0);
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-sky-600 ${
                    isSelected
                      ? 'bg-sky-50/80 dark:bg-sky-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="w-20 shrink-0">
                    <p className="text-sm font-semibold text-slate-950 dark:text-white">
                      {day.dayLabel}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{day.dateShort}</p>
                  </div>

                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {icon && (
                      <img
                        src={icon}
                        alt={day.condition.description}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                        {capitalizeCondition(day.condition.description)}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {Math.round(day.maxPop * 100)}% rain · {formatWindSpeed(day.avgWind, units)}
                      </p>
                    </div>
                  </div>

                  <div className="flex w-32 items-center gap-2 shrink-0">
                    <span className="w-7 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {formatTemp(day.minTemp)}
                    </span>
                    <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="absolute inset-y-0 rounded-full bg-sky-600 dark:bg-sky-400"
                        style={{
                          left: `${leftPct}%`,
                          width: `${Math.min(100 - leftPct, widthPct)}%`,
                        }}
                      />
                    </div>
                    <span className="w-7 font-mono text-xs font-semibold text-slate-950 tabular-nums dark:text-white">
                      {formatTemp(day.maxTemp)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
