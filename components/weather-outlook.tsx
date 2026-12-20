'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Droplets,
  LocateFixed,
  MapPin,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';

type WeatherLocation = {
  label: string;
  latitude: number;
  longitude: number;
  source: 'zip' | 'device';
};

type DailyForecast = {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  precipitation_probability_max: number[];
  precipitation_sum: number[];
  wind_speed_10m_max: number[];
};

type WeatherData = {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  daily: DailyForecast;
};

type GeocodingResult = {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
};

const LOCATION_KEY = 'drivercalc-weather-location';

function condition(code: number): { label: string; Icon: typeof Sun } {
  if (code === 0) return { label: 'Clear sky', Icon: Sun };
  if (code <= 2) return { label: code === 1 ? 'Mainly clear' : 'Partly cloudy', Icon: Cloud };
  if (code === 3) return { label: 'Overcast', Icon: Cloud };
  if (code === 45 || code === 48) return { label: 'Fog', Icon: CloudFog };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', Icon: CloudDrizzle };
  if (code >= 61 && code <= 67) return { label: 'Rain', Icon: CloudRain };
  if (code >= 71 && code <= 77) return { label: 'Snow', Icon: CloudSnow };
  if (code >= 80 && code <= 82) return { label: 'Rain showers', Icon: CloudRain };
  if (code >= 85 && code <= 86) return { label: 'Snow showers', Icon: CloudSnow };
  if (code >= 95) return { label: 'Thunderstorm', Icon: CloudLightning };
  return { label: 'Variable conditions', Icon: Cloud };
}

function dateLabel(value: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(undefined, options).format(new Date(value + 'T12:00:00'));
}

function operationalFlags(day: DailyForecast, index: number): string[] {
  const flags: string[] = [];
  const code = day.weather_code[index];
  const rainChance = day.precipitation_probability_max[index] ?? 0;
  const wind = day.wind_speed_10m_max[index] ?? 0;
  const low = day.temperature_2m_min[index] ?? 100;
  const high = day.temperature_2m_max[index] ?? 0;

  if (rainChance >= 60) flags.push('High rain chance');
  if (wind >= 25) flags.push('Strong wind');
  if ((code >= 71 && code <= 86) || code >= 95) flags.push('Snow or storm risk');
  if (low <= 32) flags.push('Freezing temperatures');
  if (high >= 95) flags.push('Extreme heat');
  return flags;
}

export default function WeatherOutlook() {
  const [location, setLocation] = useState<WeatherLocation | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [zip, setZip] = useState('');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOCATION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WeatherLocation;
        if (Number.isFinite(parsed.latitude) && Number.isFinite(parsed.longitude)) {
          // Restore the saved browser location after hydration.\n          // eslint-disable-next-line react-hooks/set-state-in-effect\n          setLocation(parsed);
        }
      }
    } catch {
      localStorage.removeItem(LOCATION_KEY);
    }
  }, []);

  useEffect(() => {
    if (!location) return;
    let cancelled = false;

    async function loadForecast() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          latitude: String(location!.latitude),
          longitude: String(location!.longitude),
          current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
          daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max',
          temperature_unit: 'fahrenheit',
          wind_speed_unit: 'mph',
          precipitation_unit: 'inch',
          forecast_days: '7',
          timezone: 'auto',
        });
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
        if (!response.ok) throw new Error('Weather service is temporarily unavailable.');
        const result = (await response.json()) as WeatherData;
        if (!cancelled) setWeather(result);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load the forecast.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadForecast();
    return () => { cancelled = true; };
  }, [location]);

  useEffect(() => {
    if (location) localStorage.setItem(LOCATION_KEY, JSON.stringify(location));
  }, [location]);

  const useDeviceLocation = useCallback(() => {
    setError('');
    if (!navigator.geolocation) {
      setError('Location access is not supported by this browser. Enter a ZIP code instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          label: 'Current location',
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          source: 'device',
        });
        setLocating(false);
      },
      () => {
        setError('Location permission was denied or unavailable. Enter a ZIP code instead.');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }, []);

  const submitZip = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = zip.trim();
    if (!/^\d{5}$/.test(value)) {
      setError('Enter a valid 5-digit US ZIP code.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ name: value, count: '1', language: 'en', countryCode: 'US' });
      const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`);
      if (!response.ok) throw new Error('ZIP lookup failed. Try again.');
      const result = await response.json() as { results?: GeocodingResult[] };
      const match = result.results?.[0];
      if (!match) throw new Error('No location found for that ZIP code.');
      setLocation({
        label: [match.name, match.admin1].filter(Boolean).join(', '),
        latitude: match.latitude,
        longitude: match.longitude,
        source: 'zip',
      });
      setZip('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to find that ZIP code.');
    } finally {
      setLoading(false);
    }
  }, [zip]);

  const refresh = useCallback(() => {
    if (!location) return;
    setWeather(null);
    setError('');
    setLocation({ ...location });
  }, [location]);

  const alerts = weather
    ? weather.daily.time.flatMap((day, index) =>
        operationalFlags(weather!.daily, index).map((flag) => ({
          day,
          flag,
        })),
      ).slice(0, 4)
    : [];

  return (
    <section className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6" aria-label="Weather outlook">
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary"><Sun className="h-5 w-5" /></div>
            <div>
              <h2 className="font-display text-lg font-semibold">Weather outlook</h2>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3" /> {location?.label ?? 'Set an operating location'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={submitZip} className="flex gap-2">
              <input
                aria-label="ZIP code"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
                placeholder="ZIP code"
                value={zip}
                onChange={(event) => setZip(event.target.value.replace(/\D/g, '').slice(0, 5))}
                className="h-9 w-28 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <button type="submit" disabled={loading} className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50">
                Set ZIP
              </button>
            </form>
            <button type="button" onClick={useDeviceLocation} disabled={locating} className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-muted disabled:opacity-50">
              <LocateFixed className="h-4 w-4" /> {locating ? 'Locating…' : 'Use my location'}
            </button>
            {location && (
              <button type="button" onClick={refresh} disabled={loading} aria-label="Refresh forecast" className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input hover:bg-muted disabled:opacity-50">
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {error && <p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}

          {!location && (
            <div className="py-6 text-center">
              <p className="text-sm text-muted-foreground">Allow location access or enter a ZIP code to load local conditions and a 7-day forecast.</p>
            </div>
          )}

          {location && loading && !weather && (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading local forecast…</div>
          )}

          {location && weather && (
            <div className="space-y-5">
              <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
                <div className="flex items-center gap-4 rounded-lg bg-muted/50 p-4">
                  {(() => {
                    const { Icon, label } = condition(weather.current.weather_code);
                    return (
                      <>
                        <Icon className="h-12 w-12 shrink-0 text-primary" />
                        <div>
                          <p className="text-3xl font-semibold tabular-nums">{Math.round(weather.current.temperature_2m)}°F</p>
                          <p className="text-sm text-muted-foreground">{label}</p>
                          <p className="text-xs text-muted-foreground">Feels like {Math.round(weather.current.apparent_temperature)}°F</p>
                        </div>
                      </>
                    );
                  })()}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-border p-3">
                    <Thermometer className="mb-2 h-4 w-4 text-primary" />
                    <p className="text-xs text-muted-foreground">Feels like</p>
                    <p className="font-mono text-lg font-semibold">{Math.round(weather.current.apparent_temperature)}°F</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <Wind className="mb-2 h-4 w-4 text-primary" />
                    <p className="text-xs text-muted-foreground">Current wind</p>
                    <p className="font-mono text-lg font-semibold">{Math.round(weather.current.wind_speed_10m)} mph</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <Droplets className="mb-2 h-4 w-4 text-primary" />
                    <p className="text-xs text-muted-foreground">Today’s rain chance</p>
                    <p className="font-mono text-lg font-semibold">{weather.daily.precipitation_probability_max[0] ?? 0}%</p>
                  </div>
                </div>
              </div>

              {alerts.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <AlertTriangle className="h-4 w-4 text-amber-600" /> Potential operational impacts
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {alerts.map((alert, index) => (
                      <span key={`${alert.day}-${alert.flag}-${index}`} className="rounded-md bg-amber-500/10 px-2 py-1 text-xs">
                        {dateLabel(alert.day, { weekday: 'short' })}: {alert.flag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-3 text-sm font-semibold">7-day forecast</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                  {weather.daily.time.map((day, index) => {
                    const { Icon, label } = condition(weather.daily.weather_code[index]);
                    return (
                      <div key={day} className="rounded-lg border border-border p-3">
                        <p className="text-xs font-semibold">{dateLabel(day, { weekday: 'short', month: 'numeric', day: 'numeric' })}</p>
                        <Icon className="my-3 h-6 w-6 text-primary" />
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <p className="mt-2 font-mono text-sm font-semibold">
                          {Math.round(weather.daily.temperature_2m_max[index])}° <span className="font-normal text-muted-foreground">{Math.round(weather.daily.temperature_2m_min[index])}°</span>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">{weather.daily.precipitation_probability_max[index] ?? 0}% rain</p>
                        <p className="text-xs text-muted-foreground">{Math.round(weather.daily.wind_speed_10m_max[index])} mph wind</p>
                      </div>
                    );
                  })}
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Forecast data by <a className="underline underline-offset-2" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>. Operational flags are planning indicators, not official weather warnings.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
