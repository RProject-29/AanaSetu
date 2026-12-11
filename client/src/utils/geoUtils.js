// Maharashtra & Pan-India Geo-Coordinates & Route Helpers for Live Maps & Navigation Links
import { MAHARASHTRA_CENTER, MAHARASHTRA_CITIES } from '../constants/maharashtraCities.js';

export const DEFAULT_CENTER = MAHARASHTRA_CENTER;
export { MAHARASHTRA_CENTER, MAHARASHTRA_CITIES };

export const MAHARASHTRA_SUB_LOCALITIES = [
  { keywords: ['phule market', 'golani market', 'mg road jalgaon', 'mahatma gandhi road jalgaon'], lat: 21.0137, lng: 75.5646, label: 'Phule / Golani Market, Jalgaon' },
  { keywords: ['jalgaon railway', 'jalgaon junction', 'railway station jalgaon', 'railway station, jalgaon'], lat: 21.0180, lng: 75.5633, label: 'Jalgaon Junction Railway Station' },
  { keywords: ['bus stand jalgaon', 'new bus stand jalgaon', 'cbs jalgaon'], lat: 21.0062, lng: 75.5641, label: 'New Bus Stand, Jalgaon' },
  { keywords: ['akashwani', 'akashvani'], lat: 20.9989, lng: 75.5615, label: 'Akashwani Chowk, Jalgaon' },
  { keywords: ['ajanta chaufuli', 'ajanta chowk'], lat: 21.0042, lng: 75.5735, label: 'Ajanta Chaufuli, Jalgaon' },
  { keywords: ['ganpati nagar jalgaon', 'ganpati hospital jalgaon'], lat: 20.9996, lng: 75.5601, label: 'Ganpati Nagar, Jalgaon' },
  { keywords: ['shivaji nagar jalgaon', 'shivaji nagar, jalgaon'], lat: 21.0173, lng: 75.5667, label: 'Shivaji Nagar, Jalgaon' },
  { keywords: ['mehrun'], lat: 20.9858, lng: 75.5568, label: 'Mehrun, Jalgaon' },
  { keywords: ['midc jalgaon'], lat: 20.9935, lng: 75.5865, label: 'MIDC, Jalgaon' },
  { keywords: ['polan peth'], lat: 21.0112, lng: 75.5614, label: 'Polan Peth, Jalgaon' },
  { keywords: ['ramanand nagar'], lat: 20.9942, lng: 75.5458, label: 'Ramanand Nagar, Jalgaon' },
  { keywords: ['pimprala'], lat: 21.0068, lng: 75.5378, label: 'Pimprala, Jalgaon' },
  { keywords: ['bhusawal', 'bhusaval'], lat: 21.0458, lng: 75.7874, label: 'Bhusawal' },
  { keywords: ['deopur', 'datta mandir dhule'], lat: 20.9165, lng: 74.7695, label: 'Deopur, Dhule' },
  { keywords: ['agra road dhule'], lat: 20.9042, lng: 74.7749, label: 'Agra Road, Dhule' },
  { keywords: ['sakri road', 'sakri rd'], lat: 20.8965, lng: 74.7565, label: 'Sakri Road, Dhule' },
  { keywords: ['hinjewadi', 'wakad'], lat: 18.5913, lng: 73.7389, label: 'Hinjewadi / Wakad, Pune' },
  { keywords: ['kothrud'], lat: 18.5074, lng: 73.8077, label: 'Kothrud, Pune' },
  { keywords: ['swargate'], lat: 18.5018, lng: 73.8636, label: 'Swargate, Pune' },
  { keywords: ['viman nagar'], lat: 18.5679, lng: 73.9143, label: 'Viman Nagar, Pune' },
  { keywords: ['hadapsar', 'magarpatta'], lat: 18.5089, lng: 73.9259, label: 'Hadapsar, Pune' },
  { keywords: ['baner', 'aundh'], lat: 18.5590, lng: 73.7868, label: 'Baner / Aundh, Pune' },
  { keywords: ['shivajinagar', 'deccan', 'fc road'], lat: 18.5308, lng: 73.8475, label: 'Shivajinagar / Deccan, Pune' },
  { keywords: ['dadar'], lat: 19.0178, lng: 72.8478, label: 'Dadar, Mumbai' },
  { keywords: ['bandra'], lat: 19.0596, lng: 72.8295, label: 'Bandra, Mumbai' },
  { keywords: ['andheri'], lat: 19.1136, lng: 72.8697, label: 'Andheri, Mumbai' },
  { keywords: ['borivali'], lat: 19.2307, lng: 72.8567, label: 'Borivali, Mumbai' },
  { keywords: ['powai'], lat: 19.1176, lng: 72.9060, label: 'Powai, Mumbai' },
  { keywords: ['kurla'], lat: 19.0726, lng: 72.8793, label: 'Kurla, Mumbai' },
  { keywords: ['panchavati'], lat: 20.0086, lng: 73.7955, label: 'Panchavati, Nashik' },
  { keywords: ['college road nashik', 'gangapur'], lat: 20.0049, lng: 73.7689, label: 'College Road, Nashik' },
  { keywords: ['sitabuldi'], lat: 21.1436, lng: 79.0825, label: 'Sitabuldi, Nagpur' },
  { keywords: ['dharampeth'], lat: 21.1396, lng: 79.0605, label: 'Dharampeth, Nagpur' },
  { keywords: ['mihan'], lat: 21.0592, lng: 79.0480, label: 'MIHAN, Nagpur' },
  { keywords: ['kranti chowk'], lat: 19.8739, lng: 75.3270, label: 'Kranti Chowk, Ch. Sambhajinagar' },
  { keywords: ['waluj'], lat: 19.8400, lng: 75.2520, label: 'Waluj, Ch. Sambhajinagar' }
];

export const MAHARASHTRA_LANDMARKS = [
  { keywords: ['pune', 'kharadi'], lat: 18.5204, lng: 73.8567, label: 'Pune' },
  { keywords: ['pimpri', 'chinchwad', 'pcmc', 'nigdi', 'bhosari'], lat: 18.6298, lng: 73.7997, label: 'Pimpri-Chinchwad' },
  { keywords: ['mumbai', 'cst', 'colaba', 'worli', 'ghatkopar', 'sion'], lat: 19.0760, lng: 72.8777, label: 'Mumbai' },
  { keywords: ['navi mumbai', 'vashi', 'nerul', 'kharghar', 'panvel'], lat: 19.0330, lng: 73.0297, label: 'Navi Mumbai' },
  { keywords: ['thane', 'ghodbunder', 'majiwada', 'kalyan', 'dombivli'], lat: 19.2183, lng: 72.9781, label: 'Thane' },
  { keywords: ['nagpur', 'wardha rd', 'ajni', 'kamptee'], lat: 21.1458, lng: 79.0882, label: 'Nagpur' },
  { keywords: ['nashik', 'dwarka', 'satpur'], lat: 19.9975, lng: 73.7898, label: 'Nashik' },
  { keywords: ['sambhajinagar', 'aurangabad', 'jalna road', 'cidco'], lat: 19.8762, lng: 75.3433, label: 'Chhatrapati Sambhajinagar' },
  { keywords: ['dhule', 'sakri', 'shirpur'], lat: 20.9042, lng: 74.7749, label: 'Dhule' },
  { keywords: ['jalgaon'], lat: 21.0077, lng: 75.5626, label: 'Jalgaon' },
  { keywords: ['kolhapur', 'rajarampuri', 'tarabai park'], lat: 16.7050, lng: 74.2433, label: 'Kolhapur' },
  { keywords: ['solapur', 'saat rasta', 'hotgi'], lat: 17.6599, lng: 75.9064, label: 'Solapur' },
  { keywords: ['satara', 'karad'], lat: 17.6805, lng: 74.0183, label: 'Satara' },
  { keywords: ['sangli', 'miraj'], lat: 16.8524, lng: 74.5815, label: 'Sangli' },
  { keywords: ['amravati', 'badnera'], lat: 20.9320, lng: 77.7523, label: 'Amravati' },
  { keywords: ['nanded'], lat: 19.1383, lng: 77.3210, label: 'Nanded' },
  { keywords: ['akola'], lat: 20.7002, lng: 77.0082, label: 'Akola' },
  { keywords: ['latur'], lat: 18.4088, lng: 76.5604, label: 'Latur' },
  { keywords: ['ahmednagar', 'ahilyanagar'], lat: 19.0948, lng: 74.7480, label: 'Ahilyanagar' },
  { keywords: ['ratnagiri', 'konkan'], lat: 16.9902, lng: 73.3120, label: 'Ratnagiri' }
];

export const CORRIDOR_GEO_PATHS = {
  'corridor-mh-pune-1': {
    color: '#3b82f6',
    waypoints: [
      [18.5308, 73.8475],
      [18.5158, 73.8414],
      [18.5074, 73.8077],
      [18.5018, 73.8636]
    ],
    bypass: [
      [18.5308, 73.8475],
      [18.5045, 73.8330],
      [18.5018, 73.8636]
    ]
  },
  'corridor-mh-mumbai-1': {
    color: '#10b981',
    waypoints: [
      [19.0178, 72.8478],
      [19.0596, 72.8495],
      [19.1136, 72.8697],
      [19.2307, 72.8567]
    ],
    bypass: [
      [19.0178, 72.8478],
      [19.0600, 72.8280],
      [19.1190, 72.8460],
      [19.2307, 72.8567]
    ]
  },
  'corridor-mh-nagpur-1': {
    color: '#a855f7',
    waypoints: [
      [21.1436, 79.0825],
      [21.1396, 79.0605],
      [21.1235, 79.0772],
      [21.0952, 79.0654]
    ],
    bypass: [
      [21.1436, 79.0825],
      [21.1150, 79.0460],
      [21.0952, 79.0654]
    ]
  },
  'corridor-mh-nashik-1': {
    color: '#f59e0b',
    waypoints: [
      [19.9975, 73.7898],
      [20.0049, 73.7689],
      [20.0155, 73.7580],
      [20.0086, 73.7955]
    ],
    bypass: [
      [19.9975, 73.7898],
      [20.0180, 73.7760],
      [20.0086, 73.7955]
    ]
  },
  'corridor-mh-sambhajinagar-1': {
    color: '#ec4899',
    waypoints: [
      [19.8739, 75.3270],
      [19.8775, 75.3442],
      [19.8790, 75.3652],
      [19.8400, 75.2520]
    ],
    bypass: [
      [19.8739, 75.3270],
      [19.8480, 75.3350],
      [19.8400, 75.2520]
    ]
  },
  'corridor-mh-dhule-1': {
    color: '#06b6d4',
    waypoints: [
      [20.9042, 74.7749],
      [20.9165, 74.7695],
      [20.8965, 74.7565],
      [20.9020, 74.7840]
    ],
    bypass: [
      [20.9042, 74.7749],
      [20.9220, 74.7880],
      [20.9020, 74.7840]
    ]
  }
};

export const resolveLocationCoords = (text = '', fallbackCoords = null, offsetSeed = 0) => {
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
  const subMatched = MAHARASHTRA_SUB_LOCALITIES.find(item => item.keywords.some(kw => lower.includes(kw)));
  if (subMatched) {
    return [subMatched.lat, subMatched.lng];
  }

  const matched = MAHARASHTRA_LANDMARKS.find(item => item.keywords.some(kw => lower.includes(kw)));
  if (matched) {
    if (offsetSeed <= 1) return [matched.lat, matched.lng];
    const jitterLat = ((offsetSeed % 5) - 2) * 0.0012;
    const jitterLng = (((offsetSeed * 3) % 5) - 2) * 0.0012;
    return [matched.lat + jitterLat, matched.lng + jitterLng];
  }

  return [
    DEFAULT_CENTER[0] + ((offsetSeed % 5) - 2) * 0.01,
    DEFAULT_CENTER[1] + (((offsetSeed * 2) % 5) - 2) * 0.01
  ];
};

export const buildGoogleMapsNavUrl = (address = '', coords = null) => {
  if (coords && Array.isArray(coords) && coords.length === 2) {
    return `https://www.google.com/maps/dir/?api=1&destination=${coords[0]},${coords[1]}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || 'Maharashtra, India')}`;
};

export const haversineDistanceKm = (lat1, lng1, lat2, lng2) => {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
};

export const parseVolunteerRouteStops = (preferableRoute = '', serviceAreas = []) => {
  const raw = String(preferableRoute || '').trim();
  const colonIdx = raw.indexOf(':');
  const cityPrefix = colonIdx > 0 ? raw.slice(0, colonIdx).trim() : '';
  const body = colonIdx > 0 ? raw.slice(colonIdx + 1).trim() : raw;
  const stops = body
    .split(/➔|->|,/)
    .map(s => s.trim().replace(/\s*\([^)]*\)$/, ''))
    .filter(s => s.length >= 2 && !s.toLowerCase().includes('custom maharashtra'));

  const areaExtras = Array.isArray(serviceAreas)
    ? serviceAreas.map(s => String(s || '').trim()).filter(Boolean)
    : [];

  const city = cityPrefix || areaExtras[0] || 'Maharashtra';
  const combined = Array.from(new Set([...stops, ...areaExtras.filter(a => a.toLowerCase() !== city.toLowerCase())]));
  return {
    city,
    stops: combined.length > 0 ? combined : [city]
  };
};

export const getDonationVolunteerProximity = (donation, volunteer, liveLocations = {}) => {
  if (!donation || !volunteer) {
    return { isNear: false, distanceKm: null, isTokenMatch: false };
  }

  const declined = Array.isArray(donation.declinedByVolunteerIds) ? donation.declinedByVolunteerIds : [];
  if (declined.includes(volunteer.id)) {
    return { isNear: false, distanceKm: null, isTokenMatch: false };
  }

  const pickupCoords = resolveLocationCoords(donation.pickupAddress || '', donation.pickupCoordinates, 0);
  const pickupLower = String(donation.pickupAddress || '').toLowerCase();

  const liveGps = liveLocations?.[volunteer.id];
  const volPoints = [];
  if (liveGps && typeof liveGps.lat === 'number' && typeof liveGps.lng === 'number') {
    volPoints.push([liveGps.lat, liveGps.lng]);
  }
  const parsed = parseVolunteerRouteStops(volunteer.preferableRoute, volunteer.serviceAreas);
  volPoints.push(resolveLocationCoords(`${parsed.city} ${parsed.stops.join(' ')}`, null, 1));

  let minDistance = null;
  for (const pt of volPoints) {
    const km = haversineDistanceKm(pickupCoords[0], pickupCoords[1], pt[0], pt[1]);
    if (km !== null && (minDistance === null || km < minDistance)) {
      minDistance = km;
    }
  }

  const routeTokens = [parsed.city, ...parsed.stops]
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 4 && !['maharashtra', 'india', 'route', 'road'].includes(t));
  const isTokenMatch = routeTokens.some(tok => pickupLower.includes(tok));

  const radiusKm = Math.max(Number(volunteer.maximumDistanceKm) || 12, 12);
  const isMatchedByServer =
    Array.isArray(donation.matchedVolunteerIds) && donation.matchedVolunteerIds.includes(volunteer.id);

  return {
    isNear: Boolean(isMatchedByServer || isTokenMatch || (minDistance !== null && minDistance <= radiusKm)),
    distanceKm: minDistance,
    isTokenMatch
  };
};
