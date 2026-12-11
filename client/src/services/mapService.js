import { apiService } from './apiService';
import { resolveLocationCoords } from '../utils/geoUtils';

const clientGeocodeCache = new Map();
const clientRouteCache = new Map();

export const mapService = {
  async resolveAddressDetails(address, existingCoords = null, offsetSeed = 0, city = '') {
    if (existingCoords && typeof existingCoords.lat === 'number' && typeof existingCoords.lng === 'number') {
      return {
        coords: [existingCoords.lat, existingCoords.lng],
        displayName: String(address || 'Pinned Location'),
        source: 'EXISTING_PIN',
        matchQuality: 'EXACT'
      };
    }

    const clean = String(address || '').trim();
    if (!clean) {
      return {
        coords: resolveLocationCoords('', null, offsetSeed),
        displayName: 'Maharashtra Center',
        source: 'DEFAULT_FALLBACK',
        matchQuality: 'CITY_FALLBACK'
      };
    }

    const cacheKey = `${clean.toLowerCase()}|${String(city || '').toLowerCase()}`;
    if (clientGeocodeCache.has(cacheKey)) {
      return clientGeocodeCache.get(cacheKey);
    }

    try {
      const res = await apiService.geocodeAddress(clean, city);
      if (typeof res?.lat === 'number' && typeof res?.lng === 'number') {
        const detail = {
          coords: [res.lat, res.lng],
          displayName: res.displayName || clean,
          source: res.source || 'LIVE_GEOCODER',
          matchQuality: res.matchQuality || 'APPROXIMATE'
        };
        if (detail.matchQuality !== 'CITY_FALLBACK') {
          clientGeocodeCache.set(cacheKey, detail);
        }
        return detail;
      }
    } catch {
      // Fallback to local landmark / embedded GPS resolver when offline
    }

    const fallbackCoords = resolveLocationCoords(clean, null, offsetSeed);
    return {
      coords: fallbackCoords,
      displayName: clean,
      source: 'LOCAL_LANDMARK',
      matchQuality: 'CITY_FALLBACK'
    };
  },

  async resolveAddressCoords(address, existingCoords = null, offsetSeed = 0, city = '') {
    const detail = await this.resolveAddressDetails(address, existingCoords, offsetSeed, city);
    return detail.coords;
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
