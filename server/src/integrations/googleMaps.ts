import { env, isConfiguredValue } from '../config/env.js';
import { AppError } from '../utils/appError.js';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface GeocodedLocation {
  formattedAddress: string;
  approximateArea: string;
  coordinates: LatLng;
  cached: boolean;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const geocodeCache = new Map<string, CacheEntry<GeocodedLocation>>();

export function clearGeocodeCache(): void {
  geocodeCache.clear();
}

export function isGoogleMapsServerConfigured(): boolean {
  return isConfiguredValue(env.GOOGLE_MAPS_SERVER_API_KEY);
}

/**
 * Haversine great-circle distance in kilometers between two LatLng points.
 */
export function calculateDistanceKm(a: LatLng, b: LatLng): number {
  const EARTH_RADIUS_KM = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));

  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

/**
 * Converts geospatial distance into a normalized 0-100 proximity score for matching.
 */
export function computeProximityScore(distanceKm: number): number {
  if (distanceKm <= 0.5) return 100;
  if (distanceKm <= 2) return 88;
  if (distanceKm <= 5) return 75;
  if (distanceKm <= 15) return 55;
  if (distanceKm <= 30) return 30;
  if (distanceKm <= 60) return 15;
  return 5;
}

/**
 * Masks exact coordinates to ~150m-250m precision so another user's private address is never leaked.
 */
export function fuzzCoordinatesForPrivacy(coords: LatLng, seed = ''): LatLng {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const latJitter = (((hash & 0xff) / 255) - 0.5) * 0.0022;
  const lngJitter = ((((hash >> 8) & 0xff) / 255) - 0.5) * 0.0022;

  const clampLat = Math.max(-90, Math.min(90, coords.lat + latJitter));
  const clampLng = Math.max(-180, Math.min(180, coords.lng + lngJitter));

  return {
    lat: Number(clampLat.toFixed(3)),
    lng: Number(clampLng.toFixed(3))
  };
}

/**
 * Extracts coarse neighborhood/city label from a full address to protect user privacy.
 */
export function toApproximateLocationLabel(fullLocation: string): string {
  const parts = fullLocation
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 1) return fullLocation.trim();
  return parts.slice(-2).join(', ');
}

function setBoundedCache(key: string, value: GeocodedLocation): void {
  if (geocodeCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = geocodeCache.keys().next().value;
    if (oldestKey) geocodeCache.delete(oldestKey);
  }
  geocodeCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS
  });
}

export async function geocodeAddress(address: string): Promise<GeocodedLocation> {
  const normalized = address.trim().toLowerCase();
  if (!normalized) {
    throw new AppError('Address query is required.', 400, 'INVALID_ADDRESS');
  }

  const cached = geocodeCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.value, cached: true };
  }

  if (!isGoogleMapsServerConfigured()) {
    throw new AppError(
      'Google Maps geocoding is not configured on the server. Set GOOGLE_MAPS_SERVER_API_KEY to enable address lookup.',
      503,
      'MAPS_NOT_CONFIGURED'
    );
  }

  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('address', address.trim());
  url.searchParams.set('key', env.GOOGLE_MAPS_SERVER_API_KEY);

  const response = await fetch(url.toString(), { method: 'GET' });
  if (!response.ok) {
    throw new AppError(
      `Google Maps geocoding request failed with HTTP ${response.status}.`,
      502,
      'MAPS_UPSTREAM_ERROR'
    );
  }

  const data = (await response.json()) as {
    status: string;
    results?: Array<{
      formatted_address: string;
      geometry?: { location?: { lat: number; lng: number } };
    }>;
  };

  if (data.status === 'ZERO_RESULTS' || !data.results || data.results.length === 0) {
    throw new AppError('No matching location found for that address.', 404, 'LOCATION_NOT_FOUND');
  }

  if (data.status !== 'OK') {
    throw new AppError(
      `Google Maps geocoding returned status: ${data.status}.`,
      502,
      'MAPS_UPSTREAM_ERROR'
    );
  }

  const top = data.results[0];
  const loc = top.geometry?.location;
  if (!loc) {
    throw new AppError('Location coordinates unavailable in Maps response.', 502, 'MAPS_UPSTREAM_ERROR');
  }

  const result: GeocodedLocation = {
    formattedAddress: top.formatted_address,
    approximateArea: toApproximateLocationLabel(top.formatted_address),
    coordinates: { lat: loc.lat, lng: loc.lng },
    cached: false
  };

  setBoundedCache(normalized, result);
  return result;
}
