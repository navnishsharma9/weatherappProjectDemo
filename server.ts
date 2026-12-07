import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OPENWEATHER_API_BASE = 'https://api.openweathermap.org';
const OPENWEATHER_TILE_BASE = 'https://tile.openweathermap.org/map';

const ALLOWED_UNITS = new Set(['metric', 'imperial']);
const ALLOWED_TILE_LAYERS = new Set([
  'clouds_new',
  'precipitation_new',
  'pressure_new',
  'wind_new',
  'temp_new',
]);

function getApiKey(): string {
  return (process.env.API_KEY || process.env.OPENWEATHER_API_KEY || '').trim();
}

function parseCoordinate(raw: unknown, min: number, max: number): number | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

async function fetchOpenWeatherJson(endpointPath: string, params: Record<string, string | number>) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false as const,
      status: 503,
      code: 'API_KEY_MISSING',
      message: 'OpenWeather API key is not configured. Set API_KEY in your environment.',
    };
  }

  const url = new URL(endpointPath, OPENWEATHER_API_BASE);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  url.searchParams.set('appid', apiKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const upstreamMsg =
        data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
          ? data.message
          : 'Unable to fetch data from OpenWeatherMap.';

      const code = response.status === 401 ? 'API_KEY_INVALID' : 'UPSTREAM_ERROR';
      return {
        ok: false as const,
        status: response.status,
        code,
        message: upstreamMsg,
      };
    }

    return { ok: true as const, status: 200, data };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false as const,
      status: 504,
      code: isAbort ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
      message: isAbort
        ? 'The OpenWeatherMap request timed out.'
        : 'Unable to reach OpenWeatherMap right now.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  // 1. Configuration status check (never exposes secrets)
  app.get('/api/status', (_req: Request, res: Response) => {
    res.json({ configured: Boolean(getApiKey()) });
  });

  // 2. Direct Geocoding API (city search autocomplete)
  app.get('/api/geo/direct', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery || rawQuery.length > 100) {
      res.status(400).json({
        code: 'INVALID_QUERY',
        message: 'Provide a city search query between 1 and 100 characters.',
      });
      return;
    }

    const rawLimit = Number(req.query.limit ?? 5);
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 5 ? rawLimit : 5;

    const result = await fetchOpenWeatherJson('/geo/1.0/direct', { q: rawQuery, limit });
    if (!result.ok) {
      res.status(result.status).json({ code: result.code, message: result.message });
      return;
    }

    const locations = Array.isArray(result.data)
      ? result.data.map((item: Record<string, unknown>) => ({
          name: typeof item.name === 'string' ? item.name : '',
          state: typeof item.state === 'string' ? item.state : undefined,
          country: typeof item.country === 'string' ? item.country : '',
          lat: typeof item.lat === 'number' ? item.lat : 0,
          lon: typeof item.lon === 'number' ? item.lon : 0,
        }))
      : [];

    res.json({ results: locations });
  });

  // 3. Reverse Geocoding API (browser geolocation -> city name)
  app.get('/api/geo/reverse', async (req: Request, res: Response) => {
    const lat = parseCoordinate(req.query.lat, -90, 90);
    const lon = parseCoordinate(req.query.lon, -180, 180);

    if (lat === null || lon === null) {
      res.status(400).json({
        code: 'INVALID_COORDINATES',
        message: 'Valid lat (-90..90) and lon (-180..180) parameters are required.',
      });
      return;
    }

    const result = await fetchOpenWeatherJson('/geo/1.0/reverse', { lat, lon, limit: 1 });
    if (!result.ok) {
      res.status(result.status).json({ code: result.code, message: result.message });
      return;
    }

    const first = Array.isArray(result.data) && result.data[0] ? result.data[0] : null;
    res.json({
      location: first
        ? {
            name: typeof first.name === 'string' ? first.name : 'Current Location',
            state: typeof first.state === 'string' ? first.state : undefined,
            country: typeof first.country === 'string' ? first.country : '',
            lat: typeof first.lat === 'number' ? first.lat : lat,
            lon: typeof first.lon === 'number' ? first.lon : lon,
          }
        : { name: 'Current Location', country: '', lat, lon },
    });
  });

  // 4. Unified OpenWeather Free Bundle:
  //    Current Weather 2.5 + 5-Day/3-Hour Forecast 2.5 + Air Pollution Current & Forecast 2.5
  app.get('/api/weather/bundle', async (req: Request, res: Response) => {
    const rawUnits = typeof req.query.units === 'string' ? req.query.units : 'metric';
    const units = ALLOWED_UNITS.has(rawUnits) ? rawUnits : 'metric';

    const parsedLat = parseCoordinate(req.query.lat, -90, 90);
    const parsedLon = parseCoordinate(req.query.lon, -180, 180);
    let lat: number;
    let lon: number;
    let resolvedLocation: {
      name: string;
      state?: string;
      country: string;
      lat: number;
      lon: number;
    } | null = null;

    if (parsedLat === null || parsedLon === null) {
      const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
      if (!city || city.length > 100) {
        res.status(400).json({
          code: 'INVALID_LOCATION',
          message: 'Provide either valid lat/lon coordinates or a city name.',
        });
        return;
      }

      const geoResult = await fetchOpenWeatherJson('/geo/1.0/direct', { q: city, limit: 1 });
      if (!geoResult.ok) {
        res.status(geoResult.status).json({ code: geoResult.code, message: geoResult.message });
        return;
      }

      const match = Array.isArray(geoResult.data) ? geoResult.data[0] : null;
      if (!match || typeof match.lat !== 'number' || typeof match.lon !== 'number') {
        res.status(404).json({
          code: 'CITY_NOT_FOUND',
          message: `No matching location found for "${city}".`,
        });
        return;
      }

      lat = match.lat;
      lon = match.lon;
      resolvedLocation = {
        name: typeof match.name === 'string' ? match.name : city,
        state: typeof match.state === 'string' ? match.state : undefined,
        country: typeof match.country === 'string' ? match.country : '',
        lat,
        lon,
      };
    } else {
      lat = parsedLat;
      lon = parsedLon;
    }

    const [currentRes, forecastRes, aqiRes, aqiForecastRes] = await Promise.all([
      fetchOpenWeatherJson('/data/2.5/weather', { lat, lon, units }),
      fetchOpenWeatherJson('/data/2.5/forecast', { lat, lon, units }),
      fetchOpenWeatherJson('/data/2.5/air_pollution', { lat, lon }),
      fetchOpenWeatherJson('/data/2.5/air_pollution/forecast', { lat, lon }),
    ]);

    if (!currentRes.ok) {
      res.status(currentRes.status).json({ code: currentRes.code, message: currentRes.message });
      return;
    }

    res.json({
      location: resolvedLocation,
      units,
      current: currentRes.data,
      forecast: forecastRes.ok ? forecastRes.data : null,
      airQuality: aqiRes.ok ? aqiRes.data : null,
      airQualityForecast: aqiForecastRes.ok ? aqiForecastRes.data : null,
      fetchedAt: Date.now(),
    });
  });

  // 5. OpenWeather Weather Maps 1.0 Free Tile Proxy (keeps API_KEY strictly server-side)
  app.get('/api/tiles/:layer/:z/:x/:y', async (req: Request, res: Response) => {
    const { layer, z, x, y } = req.params;
    if (typeof layer !== 'string' || !ALLOWED_TILE_LAYERS.has(layer)) {
      res.status(400).json({ code: 'INVALID_LAYER', message: 'Unsupported map layer.' });
      return;
    }

    const zoom = Number(z);
    const tileX = Number(x);
    const tileY = Number(y);
    if (
      !Number.isInteger(zoom) ||
      zoom < 0 ||
      zoom > 10 ||
      !Number.isInteger(tileX) ||
      !Number.isInteger(tileY)
    ) {
      res.status(400).json({ code: 'INVALID_TILE', message: 'Invalid tile coordinates.' });
      return;
    }

    const maxTile = (1 << zoom) - 1;
    if (tileX < 0 || tileX > maxTile || tileY < 0 || tileY > maxTile) {
      res.status(400).json({ code: 'TILE_OUT_OF_RANGE', message: 'Tile coordinate out of range.' });
      return;
    }

    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(503).end();
      return;
    }

    const tileUrl = `${OPENWEATHER_TILE_BASE}/${layer}/${zoom}/${tileX}/${tileY}.png?appid=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const upstream = await fetch(tileUrl, { signal: controller.signal });
      if (!upstream.ok) {
        res.status(upstream.status).end();
        return;
      }

      const arrayBuffer = await upstream.arrayBuffer();
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(Buffer.from(arrayBuffer));
    } catch {
      res.status(502).end();
    } finally {
      clearTimeout(timeout);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server is running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
