import type { DailyForecastSummary, ForecastItem, Units } from '../types/weather';

import skyClearDay from '../assets/images/sky_clear_day_1796660411468.jpg';
import skyOvercastClouds from '../assets/images/sky_overcast_clouds_1796660409663.jpg';
import skyRainStorm from '../assets/images/sky_rain_storm_1796660409771.jpg';
import skyClearNight from '../assets/images/sky_clear_night_1796660412243.jpg';

const SAFE_ICON_RE = /^[0-9]{2}[dn]$/;

export function getWeatherIconUrl(icon: string | undefined): string | null {
  if (!icon || !SAFE_ICON_RE.test(icon)) return null;
  return `https://openweathermap.org/img/wn/${icon}@2x.png`;
}

export function selectAtmosphereImage(weatherId: number, iconCode: string): {
  src: string;
  alt: string;
} {
  const isNight = iconCode.endsWith('n');

  if (weatherId >= 200 && weatherId < 623) {
    return {
      src: skyRainStorm,
      alt: 'Rain clouds and precipitation over a calm horizon',
    };
  }

  if (isNight) {
    return {
      src: skyClearNight,
      alt: 'Clear deep-indigo night sky over a quiet mountain horizon',
    };
  }

  if (weatherId === 800 || weatherId === 801) {
    return {
      src: skyClearDay,
      alt: 'Clear cerulean daytime sky with light sunlit cirrus clouds',
    };
  }

  return {
    src: skyOvercastClouds,
    alt: 'Layered stratocumulus clouds drifting across an alpine ridge',
  };
}

function getShiftedDate(unixSeconds: number, timezoneOffsetSeconds: number): Date {
  return new Date((unixSeconds + timezoneOffsetSeconds) * 1000);
}

export function formatLocalTime(unixSeconds: number, timezoneOffsetSeconds: number): string {
  const d = getShiftedDate(unixSeconds, timezoneOffsetSeconds);
  const hours = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  return `${h12}:${minutes} ${suffix}`;
}

export function formatHourShort(unixSeconds: number, timezoneOffsetSeconds: number): string {
  const d = getShiftedDate(unixSeconds, timezoneOffsetSeconds);
  const hours = d.getUTCHours();
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const suffix = hours >= 12 ? 'p' : 'a';
  return `${h12}${suffix}`;
}

export function formatLocalDateTime(unixSeconds: number, timezoneOffsetSeconds: number): string {
  const d = getShiftedDate(unixSeconds, timezoneOffsetSeconds);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = days[d.getUTCDay()];
  const month = months[d.getUTCMonth()];
  const date = d.getUTCDate();
  return `${day}, ${month} ${date} · ${formatLocalTime(unixSeconds, timezoneOffsetSeconds)}`;
}

export function formatWindDirection(deg: number): string {
  const directions = [
    'N', 'NNE', 'NE', 'ENE',
    'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW',
    'W', 'WNW', 'NW', 'NNW',
  ];
  const normalized = ((deg % 360) + 360) % 360;
  return directions[Math.round(normalized / 22.5) % 16];
}

export function formatWindSpeed(speed: number, units: Units): string {
  if (units === 'imperial') {
    return `${Math.round(speed)} mph`;
  }
  return `${Math.round(speed * 3.6)} km/h`;
}

export function formatVisibility(meters: number, units: Units): string {
  if (!Number.isFinite(meters)) return '—';
  if (units === 'imperial') {
    const miles = meters / 1609.34;
    return `${miles >= 10 ? Math.round(miles) : miles.toFixed(1)} mi`;
  }
  const km = meters / 1000;
  return `${km >= 10 ? Math.round(km) : km.toFixed(1)} km`;
}

export function formatTemp(temp: number): string {
  return `${Math.round(temp)}°`;
}

export function capitalizeCondition(text: string): string {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function groupForecastByDay(
  list: ForecastItem[],
  timezoneOffsetSeconds: number,
): DailyForecastSummary[] {
  const buckets = new Map<string, ForecastItem[]>();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  for (const item of list) {
    const d = getShiftedDate(item.dt, timezoneOffsetSeconds);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.push(item);
    } else {
      buckets.set(key, [item]);
    }
  }

  const summaries: DailyForecastSummary[] = [];
  let index = 0;

  for (const [dateKey, items] of buckets.entries()) {
    const firstDate = getShiftedDate(items[0].dt, timezoneOffsetSeconds);
    const dayLabel = index === 0 ? 'Today' : days[firstDate.getUTCDay()];
    const dateShort = `${months[firstDate.getUTCMonth()]} ${firstDate.getUTCDate()}`;

    const minTemp = Math.min(...items.map((i) => i.main.temp_min));
    const maxTemp = Math.max(...items.map((i) => i.main.temp_max));
    const maxPop = Math.max(...items.map((i) => i.pop ?? 0));
    const avgHumidity = Math.round(
      items.reduce((acc, i) => acc + i.main.humidity, 0) / items.length,
    );
    const avgWind = items.reduce((acc, i) => acc + i.wind.speed, 0) / items.length;

    // Pick midday entry (closest to 12:00 local) for representative icon
    let representative = items[0];
    let bestHourDiff = Infinity;
    for (const item of items) {
      const hour = getShiftedDate(item.dt, timezoneOffsetSeconds).getUTCHours();
      const diff = Math.abs(hour - 12);
      if (diff < bestHourDiff) {
        bestHourDiff = diff;
        representative = item;
      }
    }

    summaries.push({
      dateKey,
      dayLabel,
      dateShort,
      minTemp,
      maxTemp,
      maxPop,
      avgHumidity,
      avgWind,
      condition: representative.weather[0] ?? {
        id: 800,
        main: 'Clear',
        description: 'clear sky',
        icon: '01d',
      },
      items,
    });

    index += 1;
    if (summaries.length >= 5) break;
  }

  return summaries;
}

export function getAqiMeta(aqi: number): {
  label: string;
  guidance: string;
  accentText: string;
  barFill: string;
} {
  switch (aqi) {
    case 1:
      return {
        label: 'Good',
        guidance: 'Air quality is clean with minimal risk for outdoor activities.',
        accentText: 'text-emerald-700 dark:text-emerald-400',
        barFill: 'bg-emerald-600 dark:bg-emerald-400',
      };
    case 2:
      return {
        label: 'Fair',
        guidance: 'Air quality is acceptable; unusually sensitive individuals should monitor symptoms.',
        accentText: 'text-sky-700 dark:text-sky-400',
        barFill: 'bg-sky-600 dark:bg-sky-400',
      };
    case 3:
      return {
        label: 'Moderate',
        guidance: 'Sensitive groups should consider moderating prolonged outdoor exertion.',
        accentText: 'text-amber-700 dark:text-amber-400',
        barFill: 'bg-amber-500 dark:bg-amber-400',
      };
    case 4:
      return {
        label: 'Poor',
        guidance: 'Elevated pollutant levels; reduce strenuous outdoor activity if sensitive.',
        accentText: 'text-orange-700 dark:text-orange-400',
        barFill: 'bg-orange-600 dark:bg-orange-400',
      };
    default:
      return {
        label: 'Very Poor',
        guidance: 'Unhealthy pollutant concentrations; avoid extended outdoor exposure.',
        accentText: 'text-red-700 dark:text-red-400',
        barFill: 'bg-red-600 dark:bg-red-500',
      };
  }
}

export function latLonToTile(lat: number, lon: number, zoom: number): {
  tileX: number;
  tileY: number;
  offsetX: number;
  offsetY: number;
} {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;

  const exactX = ((lon + 180) / 360) * n;
  const exactY =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const tileX = Math.floor(exactX);
  const tileY = Math.floor(exactY);

  return {
    tileX: ((tileX % n) + n) % n,
    tileY: Math.max(0, Math.min(n - 1, tileY)),
    offsetX: exactX - Math.floor(exactX),
    offsetY: exactY - Math.floor(exactY),
  };
}
