import { recordVolunteerLocation, getLiveVolunteerLocations } from '../realtime/socketServer.js';

const geocodeCache = new Map();
const routeCache = new Map();

const toRadians = (deg) => (deg * Math.PI) / 180;

const haversineKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const geocodeAddress = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ error: 'Query parameter q is required.' });
    }

    const cacheKey = q.toLowerCase();
    if (geocodeCache.has(cacheKey)) {
      return res.json(geocodeCache.get(cacheKey));
    }

    const googleKey = process.env.GOOGLE_MAPS_API_KEY;
    if (googleKey) {
      const gRes = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q)}&key=${encodeURIComponent(googleKey)}`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (gRes.ok) {
        const gData = await gRes.json();
        const first = gData.results?.[0];
        if (first?.geometry?.location) {
          const result = {
            lat: first.geometry.location.lat,
            lng: first.geometry.location.lng,
            displayName: first.formatted_address,
            source: 'GOOGLE_MAPS'
          };
          geocodeCache.set(cacheKey, result);
          return res.json(result);
        }
      }
    }

    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
    const nomRes = await fetch(nomUrl, {
      headers: {
        'User-Agent': 'AnnaSetu-FoodRescue/1.0 (contact@annasetu.org)',
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(4500)
    });

    if (nomRes.ok) {
      const items = await nomRes.json();
      if (Array.isArray(items) && items.length > 0) {
        const result = {
          lat: parseFloat(items[0].lat),
          lng: parseFloat(items[0].lon),
          displayName: items[0].display_name,
          source: 'OSM_NOMINATIM'
        };
        geocodeCache.set(cacheKey, result);
        return res.json(result);
      }
    }

    res.status(404).json({ error: 'Location not found via live geocoding.' });
  } catch (err) {
    res.status(502).json({ error: `Geocoding service unavailable: ${err.message}` });
  }
};

export const reverseGeocode = async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    }

    const cacheKey = `rev:${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (geocodeCache.has(cacheKey)) {
      return res.json(geocodeCache.get(cacheKey));
    }

    const googleKey = process.env.GOOGLE_MAPS_API_KEY;
    if (googleKey) {
      const gRes = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(googleKey)}`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (gRes.ok) {
        const gData = await gRes.json();
        const first = gData.results?.[0];
        if (first?.formatted_address) {
          const result = { lat, lng, displayName: first.formatted_address, source: 'GOOGLE_MAPS' };
          geocodeCache.set(cacheKey, result);
          return res.json(result);
        }
      }
    }

    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
    const nomRes = await fetch(nomUrl, {
      headers: {
        'User-Agent': 'AnnaSetu-FoodRescue/1.0 (contact@annasetu.org)',
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(4500)
    });

    if (nomRes.ok) {
      const data = await nomRes.json();
      if (data?.display_name) {
        const result = { lat, lng, displayName: data.display_name, source: 'OSM_NOMINATIM' };
        geocodeCache.set(cacheKey, result);
        return res.json(result);
      }
    }

    res.json({
      lat,
      lng,
      displayName: `GPS Pin (${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E)`,
      source: 'COORDS_FALLBACK'
    });
  } catch (err) {
    res.status(502).json({ error: `Reverse geocoding failed: ${err.message}` });
  }
};

export const getLiveRoute = async (req, res) => {
  try {
    const fromLat = parseFloat(req.query.fromLat);
    const fromLng = parseFloat(req.query.fromLng);
    const toLat = parseFloat(req.query.toLat);
    const toLng = parseFloat(req.query.toLng);

    if ([fromLat, fromLng, toLat, toLng].some(Number.isNaN)) {
      return res.status(400).json({ error: 'Valid fromLat, fromLng, toLat, and toLng are required.' });
    }

    const cacheKey = `${fromLat.toFixed(4)},${fromLng.toFixed(4)}->${toLat.toFixed(4)},${toLng.toFixed(4)}`;
    if (routeCache.has(cacheKey)) {
      return res.json(routeCache.get(cacheKey));
    }

    const googleKey = process.env.GOOGLE_MAPS_API_KEY;
    if (googleKey) {
      try {
        const gDirUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${fromLat},${fromLng}&destination=${toLat},${toLng}&departure_time=now&key=${encodeURIComponent(googleKey)}`;
        const gRes = await fetch(gDirUrl, { signal: AbortSignal.timeout(4500) });
        if (gRes.ok) {
          const gData = await gRes.json();
          const leg = gData.routes?.[0]?.legs?.[0];
          const steps = leg?.steps || [];
          if (leg && steps.length > 0) {
            const coords = [[leg.start_location.lat, leg.start_location.lng]];
            steps.forEach(s => coords.push([s.end_location.lat, s.end_location.lng]));
            const secs = leg.duration_in_traffic?.value || leg.duration?.value || 600;
            const result = {
              distanceKm: Math.round((leg.distance.value / 1000) * 10) / 10,
              durationMins: Math.max(1, Math.round(secs / 60)),
              coordinates: coords,
              source: 'GOOGLE_DIRECTIONS_LIVE'
            };
            routeCache.set(cacheKey, result);
            return res.json(result);
          }
        }
      } catch {
        // Fall through to OSRM
      }
    }

    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
      const osrmRes = await fetch(osrmUrl, { signal: AbortSignal.timeout(4500) });
      if (osrmRes.ok) {
        const data = await osrmRes.json();
        const bestRoute = data.routes?.[0];
        if (bestRoute?.geometry?.coordinates?.length >= 2) {
          const result = {
            distanceKm: Math.round((bestRoute.distance / 1000) * 10) / 10,
            durationMins: Math.max(1, Math.round(bestRoute.duration / 60)),
            coordinates: bestRoute.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
            source: 'OSRM_LIVE'
          };
          routeCache.set(cacheKey, result);
          return res.json(result);
        }
      }
    } catch {
      // Fall through to Haversine fallback
    }

    const distKm = Math.round(haversineKm(fromLat, fromLng, toLat, toLng) * 10) / 10;
    const durationMins = Math.max(2, Math.round(distKm * 3.2));
    res.json({
      distanceKm: distKm,
      durationMins,
      coordinates: [
        [fromLat, fromLng],
        [toLat, toLng]
      ],
      source: 'HAVERSINE_FALLBACK'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const postLiveLocation = async (req, res) => {
  try {
    const { volunteerId, name, lat, lng, accuracy, heading, speed, donationId } = req.body;
    const resolvedVolId = volunteerId || req.user?.sub;
    const numLat = Number(lat);
    const numLng = Number(lng);

    if (!resolvedVolId || Number.isNaN(numLat) || Number.isNaN(numLng)) {
      return res.status(400).json({ error: 'volunteerId, numeric lat, and numeric lng are required.' });
    }

    if (req.user?.role === 'VOLUNTEER' && req.user.sub !== resolvedVolId) {
      return res.status(403).json({ error: 'Volunteers can only publish their own live GPS location.' });
    }

    const location = recordVolunteerLocation({
      volunteerId: resolvedVolId,
      name: name || req.user?.name || 'Volunteer',
      lat: numLat,
      lng: numLng,
      accuracy: accuracy ?? null,
      heading: heading ?? null,
      speed: speed ?? null,
      donationId: donationId || null
    });

    res.json({ success: true, location });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const fetchLiveLocations = async (req, res) => {
  res.json(getLiveVolunteerLocations());
};
