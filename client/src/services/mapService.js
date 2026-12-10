import { apiService } from './apiService';
import { resolveLocationCoords } from '../utils/geoUtils';

const clientGeocodeCache = new Map();
const clientRouteCache = new Map();

export const mapService = {
  async resolveAddressCoords(address, existingCoords = null, offsetSeed = 0) {
    if (existingCoords && typeof existingCoords.lat === 'number' && typeof existingCoords.lng === 'number') {
      return [existingCoords.lat, existingCoords.lng];
    }

    const clean = String(address || '').trim();
    if (!clean) return resolveLocationCoords('', null, offsetSeed);

    const cacheKey = clean.toLowerCase();
    if (clientGeocodeCache.has(cacheKey)) {
      return clientGeocodeCache.get(cacheKey);
    }

    try {
      const res = await apiService.geocodeAddress(clean);
      if (typeof res?.lat === 'number' && typeof res?.lng === 'number') {
        const coords = [res.lat, res.lng];
        clientGeocodeCache.set(cacheKey, coords);
        return coords;
      }
    } catch {
      // Fallback to local landmark / embedded GPS resolver when offline
    }

    const fallback = resolveLocationCoords(clean, null, offsetSeed);
    clientGeocodeCache.set(cacheKey, fallback);
    return fallback;
  },

  async fetchRoadRoute(fromCoords, toCoords) {
    if (!Array.isArray(fromCoords) || !Array.isArray(toCoords)) return null;
    const key = `${fromCoords[0].toFixed(4)},${fromCoords[1].toFixed(4)}->${toCoords[0].toFixed(4)},${toCoords[1].toFixed(4)}`;
    if (clientRouteCache.has(key)) {
      return clientRouteCache.get(key);
    }

    try {
      const route = await apiService.getLiveRoute(fromCoords[0], fromCoords[1], toCoords[0], toCoords[1]);
      if (route && Array.isArray(route.coordinates) && route.coordinates.length >= 2) {
        clientRouteCache.set(key, route);
        return route;
      }
    } catch {
      // Fallback to straight line
    }

    return {
      distanceKm: null,
      durationMins: null,
      coordinates: [fromCoords, toCoords],
      source: 'LOCAL_FALLBACK'
    };
  }
};
