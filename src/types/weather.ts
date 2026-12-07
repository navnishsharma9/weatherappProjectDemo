export type Units = 'metric' | 'imperial';

export type MapLayerId =
  | 'precipitation_new'
  | 'clouds_new'
  | 'temp_new'
  | 'wind_new'
  | 'pressure_new';

export interface GeoLocation {
  name: string;
  state?: string;
  country: string;
  lat: number;
  lon: number;
}

export interface WeatherCondition {
  id: number;
  main: string;
  description: string;
  icon: string;
}

export interface CurrentWeatherResponse {
  coord: { lon: number; lat: number };
  weather: WeatherCondition[];
  main: {
    temp: number;
    feels_like: number;
    temp_min: number;
    temp_max: number;
    pressure: number;
    humidity: number;
    sea_level?: number;
    grnd_level?: number;
  };
  visibility: number;
  wind: {
    speed: number;
    deg: number;
    gust?: number;
  };
  clouds: { all: number };
  rain?: { '1h'?: number; '3h'?: number };
  snow?: { '1h'?: number; '3h'?: number };
  dt: number;
  sys: {
    country?: string;
    sunrise: number;
    sunset: number;
  };
  timezone: number;
  name: string;
}

export interface ForecastItem {
  dt: number;
  main: {
    temp: number;
    feels_like: number;
    temp_min: number;
    temp_max: number;
    pressure: number;
    humidity: number;
  };
  weather: WeatherCondition[];
  clouds: { all: number };
  wind: {
    speed: number;
    deg: number;
    gust?: number;
  };
  visibility?: number;
  pop: number;
  rain?: { '3h'?: number };
  snow?: { '3h'?: number };
  dt_txt: string;
}

export interface ForecastResponse {
  list: ForecastItem[];
  city: {
    name: string;
    country: string;
    timezone: number;
    sunrise: number;
    sunset: number;
    coord: { lat: number; lon: number };
  };
}

export interface DailyForecastSummary {
  dateKey: string;
  dayLabel: string;
  dateShort: string;
  minTemp: number;
  maxTemp: number;
  maxPop: number;
  avgHumidity: number;
  avgWind: number;
  condition: WeatherCondition;
  items: ForecastItem[];
}

export interface AirPollutionComponents {
  co: number;
  no: number;
  no2: number;
  o3: number;
  so2: number;
  pm2_5: number;
  pm10: number;
  nh3: number;
}

export interface AirPollutionItem {
  dt: number;
  main: { aqi: number };
  components: AirPollutionComponents;
}

export interface AirPollutionResponse {
  coord: { lon: number; lat: number };
  list: AirPollutionItem[];
}

export interface WeatherBundleResponse {
  location: GeoLocation | null;
  units: Units;
  current: CurrentWeatherResponse;
  forecast: ForecastResponse | null;
  airQuality: AirPollutionResponse | null;
  airQualityForecast: AirPollutionResponse | null;
  fetchedAt: number;
}

export interface ApiErrorState {
  code: string;
  message: string;
}
