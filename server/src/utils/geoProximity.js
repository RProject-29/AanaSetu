// Server-side Geo & Volunteer Route-Proximity Matching Helper

const MAHARASHTRA_LANDMARKS = [
  { keywords: ['pune', 'shivajinagar', 'deccan', 'kothrud', 'swargate', 'hinjewadi', 'baner', 'aundh', 'hadapsar', 'viman nagar', 'kharadi'], lat: 18.5204, lng: 73.8567 },
  { keywords: ['pimpri', 'chinchwad', 'pcmc', 'nigdi', 'bhosari'], lat: 18.6298, lng: 73.7997 },
  { keywords: ['mumbai', 'dadar', 'bandra', 'andheri', 'borivali', 'cst', 'colaba', 'worli', 'powai', 'ghatkopar', 'kurla'], lat: 19.0760, lng: 72.8777 },
  { keywords: ['navi mumbai', 'vashi', 'nerul', 'kharghar', 'panvel'], lat: 19.0330, lng: 73.0297 },
  { keywords: ['thane', 'ghodbunder', 'majiwada', 'kalyan', 'dombivli'], lat: 19.2183, lng: 72.9781 },
  { keywords: ['nagpur', 'sitabuldi', 'dharampeth', 'wardha rd', 'mihan', 'ajni', 'kamptee'], lat: 21.1458, lng: 79.0882 },
  { keywords: ['nashik', 'college road', 'gangapur', 'panchavati', 'dwarka', 'satpur'], lat: 19.9975, lng: 73.7898 },
  { keywords: ['sambhajinagar', 'aurangabad', 'jalna road', 'kranti chowk', 'cidco', 'waluj'], lat: 19.8762, lng: 75.3433 },
  { keywords: ['dhule', 'deopur', 'agra road', 'sakri', 'shirpur'], lat: 20.9042, lng: 74.7749 },
  { keywords: ['jalgaon', 'bhusawal', 'ajanta chaufuli', 'akashwani', 'midc', 'shivaji nagar jalgaon', 'ring road jalgaon'], lat: 21.0077, lng: 75.5626 },
  { keywords: ['kolhapur', 'rajarampuri', 'tarabai park'], lat: 16.7050, lng: 74.2433 },
  { keywords: ['solapur', 'saat rasta', 'hotgi'], lat: 17.6599, lng: 75.9064 },
  { keywords: ['satara', 'karad'], lat: 17.6805, lng: 74.0183 },
  { keywords: ['sangli', 'miraj'], lat: 16.8524, lng: 74.5815 },
  { keywords: ['amravati', 'badnera'], lat: 20.9320, lng: 77.7523 },
  { keywords: ['nanded'], lat: 19.1383, lng: 77.3210 },
  { keywords: ['akola'], lat: 20.7002, lng: 77.0082 },
  { keywords: ['latur'], lat: 18.4088, lng: 76.5604 },
  { keywords: ['ahmednagar', 'ahilyanagar'], lat: 19.0948, lng: 74.7480 },
  { keywords: ['ratnagiri', 'konkan'], lat: 16.9902, lng: 73.3120 }
];

const toRad = (deg) => (deg * Math.PI) / 180;

export const haversineKm = (lat1, lng1, lat2, lng2) => {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
};

export const pointToSegmentKm = (pt, a, b) => {
  if (!pt || !a || !b) return null;
  const distA = haversineKm(pt[0], pt[1], a[0], a[1]);
  const distB = haversineKm(pt[0], pt[1], b[0], b[1]);
  if (distA === null || distB === null) return null;

  // Planar projection in km around midpoint latitude
  const avgLatRad = toRad((a[0] + b[0]) / 2);
  const kx = 111.32 * Math.cos(avgLatRad);
  const ky = 110.574;
  const ax = a[1] * kx;
  const ay = a[0] * ky;
  const bx = b[1] * kx;
  const by = b[0] * ky;
  const px = pt[1] * kx;
  const py = pt[0] * ky;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return distA;

  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const distKm = Math.hypot(px - projX, py - projY);
  return Number(Math.min(distKm, distA, distB).toFixed(1));
};

export const resolveTextCoords = (text = '', fallbackCoords = null) => {
  if (fallbackCoords && typeof fallbackCoords.lat === 'number' && typeof fallbackCoords.lng === 'number') {
    return [fallbackCoords.lat, fallbackCoords.lng];
  }

  const coordMatch = String(text).match(/(\d{1,2}\.\d+)[^\d]+(\d{1,3}\.\d+)/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1]);
    const lng = parseFloat(coordMatch[2]);
    if (lat > 8 && lat < 38 && lng > 68 && lng < 98) {
      return [lat, lng];
    }
  }

  const lower = String(text).toLowerCase();
  const matched = MAHARASHTRA_LANDMARKS.find(item => item.keywords.some(kw => lower.includes(kw)));
  return matched ? [matched.lat, matched.lng] : null;
};

export const extractRouteTokens = (vol) => {
  const raw = `${vol?.preferableRoute || ''} ${Array.isArray(vol?.serviceAreas) ? vol.serviceAreas.join(' ') : vol?.serviceAreas || ''}`.toLowerCase();
  return raw
    .split(/[^a-z0-9]+/)
    .map(t => t.trim())
    .filter(t => t.length >= 4 && !['maharashtra', 'india', 'route', 'custom', 'road'].includes(t));
};

/**
 * Finds active verified volunteers whose live GPS or commute route stops/segments
 * pass near the donor's pickup location.
 */
export const findVolunteersNearDonation = (donation, volunteers = [], liveLocations = []) => {
  const pickupCoords = resolveTextCoords(donation?.pickupAddress || '', donation?.pickupCoordinates);
  const pickupLower = String(donation?.pickupAddress || '').toLowerCase();
  const liveMap = new Map();
  (Array.isArray(liveLocations) ? liveLocations : Object.values(liveLocations || {})).forEach(loc => {
    if (loc?.volunteerId && typeof loc.lat === 'number' && typeof loc.lng === 'number') {
      liveMap.set(loc.volunteerId, [loc.lat, loc.lng]);
    }
  });

  const declinedSet = new Set(Array.isArray(donation?.declinedByVolunteerIds) ? donation.declinedByVolunteerIds : []);
  const matches = [];

  for (const vol of volunteers) {
    if (!vol || vol.status !== 'VERIFIED_ACTIVE' || vol.isAvailable === false) continue;
    const volId = vol.id || String(vol._id || '');
    if (declinedSet.has(volId)) continue;

    const radiusKm = Math.max(Number(vol.maximumDistanceKm) || 12, 12);
    const points = [];

    const livePt = liveMap.get(volId);
    if (livePt) points.push(livePt);

    const routeText = `${vol.preferableRoute || ''} ${Array.isArray(vol.serviceAreas) ? vol.serviceAreas.join(' ') : ''}`;
    const routePt = resolveTextCoords(routeText);
    if (routePt) points.push(routePt);

    let minDist = null;
    if (pickupCoords && points.length > 0) {
      if (points.length >= 2) {
        for (let i = 0; i < points.length - 1; i++) {
          const segDist = pointToSegmentKm(pickupCoords, points[i], points[i + 1]);
          if (segDist !== null && (minDist === null || segDist < minDist)) minDist = segDist;
        }
      }
      for (const pt of points) {
        const d = haversineKm(pickupCoords[0], pickupCoords[1], pt[0], pt[1]);
        if (d !== null && (minDist === null || d < minDist)) minDist = d;
      }
    }

    const tokens = extractRouteTokens(vol);
    const tokenMatch = tokens.some(tok => pickupLower.includes(tok));

    if ((minDist !== null && minDist <= radiusKm) || tokenMatch) {
      matches.push({
        volunteer: { ...vol, id: volId },
        distanceKm: minDist,
        matchReason: tokenMatch && (minDist === null || minDist <= 5) ? 'ON_CORRIDOR_PATH' : 'WITHIN_RADIUS'
      });
    }
  }

  return matches.sort((a, b) => {
    if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
    if (a.distanceKm !== null) return -1;
    if (b.distanceKm !== null) return 1;
    return 0;
  });
};
