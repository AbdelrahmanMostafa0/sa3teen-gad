import countries from "@/data/countries.json";
import { logger } from "./logger";

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

const RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;
const failures = new Map<string, number>();

/**
 * Resolves a city to coordinates with Open-Meteo's free geocoding API (no key).
 * Returns null on any failure; callers degrade to client-side prayer times.
 * Failed lookups aren't retried for an hour so a bad city can't hammer the API.
 */
export async function geocodeCity(city: string, countryIso3: string): Promise<GeoPoint | null> {
  const key = `${city}|${countryIso3}`.toLowerCase();
  const failedAt = failures.get(key);
  if (failedAt && Date.now() - failedAt < RETRY_AFTER_FAILURE_MS) return null;

  const iso2 = countries.find((c) => c.iso3 === countryIso3.toUpperCase())?.iso2;
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", city);
  url.searchParams.set("count", "1");
  url.searchParams.set("format", "json");
  if (iso2) url.searchParams.set("countryCode", iso2);

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`geocoding responded ${res.status}`);
    const body = (await res.json()) as { results?: { latitude: number; longitude: number }[] };
    const hit = body.results?.[0];
    if (!hit) throw new Error("no geocoding result");
    failures.delete(key);
    return { latitude: hit.latitude, longitude: hit.longitude };
  } catch (err) {
    failures.set(key, Date.now());
    logger.warn({ err, city, country: countryIso3 }, "geocoding failed");
    return null;
  }
}
