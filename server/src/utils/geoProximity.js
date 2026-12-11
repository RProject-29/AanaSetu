// Server-side Geo, Live Geocoding & Volunteer Route-Proximity Matching Helper

const MAHARASHTRA_SUB_LOCALITIES = [
  // Jalgaon specific hubs & neighborhoods
  { keywords: ['phule market', 'golani market', 'mg road jalgaon', 'mahatma gandhi road jalgaon'], lat: 21.0137, lng: 75.5646, label: 'Phule / Golani Market, Jalgaon' },
  { keywords: ['jalgaon railway', 'jalgaon junction', 'railway station jalgaon', 'railway station, jalgaon'], lat: 21.0180, lng: 75.5633, label: 'Jalgaon Junction Railway Station' },
  { keywords: ['bus stand jalgaon', 'new bus stand jalgaon', 'cbs jalgaon'], lat: 21.0062, lng: 75.5641, label: 'New Bus Stand, Jalgaon' },
  { keywords: ['ring road jalgaon', 'ring road, jalgaon'], lat: 21.0033, lng: 75.5578, label: 'Ring Road, Jalgaon' },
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
  // Dhule hubs
  { keywords: ['deopur', 'datta mandir dhule'], lat: 20.9165, lng: 74.7695, label: 'Deopur, Dhule' },
  { keywords: ['agra road dhule'], lat: 20.9042, lng: 74.7749, label: 'Agra Road, Dhule' },
  { keywords: ['sakri road', 'sakri rd'], lat: 20.8965, lng: 74.7565, label: 'Sakri Road, Dhule' },
  // Pune hubs
  { keywords: ['hinjewadi', 'wakad'], lat: 18.5913, lng: 73.7389, label: 'Hinjewadi / Wakad, Pune' },
  { keywords: ['kothrud'], lat: 18.5074, lng: 73.8077, label: 'Kothrud, Pune' },
  { keywords: ['swargate'], lat: 18.5018, lng: 73.8636, label: 'Swargate, Pune' },
  { keywords: ['viman nagar'], lat: 18.5679, lng: 73.9143, label: 'Viman Nagar, Pune' },
  { keywords: ['hadapsar', 'magarpatta'], lat: 18.5089, lng: 73.9259, label: 'Hadapsar, Pune' },
  { keywords: ['baner', 'aundh'], lat: 18.5590, lng: 73.7868, label: 'Baner / Aundh, Pune' },
  { keywords: ['shivajinagar', 'deccan', 'fc road'], lat: 18.5308, lng: 73.8475, label: 'Shivajinagar / Deccan, Pune' },
  // Mumbai hubs
  { keywords: ['dadar'], lat: 19.0178, lng: 72.8478, label: 'Dadar, Mumbai' },
  { keywords: ['bandra'], lat: 19.0596, lng: 72.8295, label: 'Bandra, Mumbai' },
  { keywords: ['andheri'], lat: 19.1136, lng: 72.8697, label: 'Andheri, Mumbai' },
  { keywords: ['borivali'], lat: 19.2307, lng: 72.8567, label: 'Borivali, Mumbai' },
  { keywords: ['powai'], lat: 19.1176, lng: 72.9060, label: 'Powai, Mumbai' },
  { keywords: ['kurla'], lat: 19.0726, lng: 72.8793, label: 'Kurla, Mumbai' },
  // Nashik, Nagpur, Sambhajinagar hubs
  { keywords: ['panchavati'], lat: 20.0086, lng: 73.7955, label: 'Panchavati, Nashik' },
  { keywords: ['college road nashik', 'gangapur'], lat: 20.0049, lng: 73.7689, label: 'College Road, Nashik' },
  { keywords: ['sitabuldi'], lat: 21.1436, lng: 79.0825, label: 'Sitabuldi, Nagpur' },
  { keywords: ['dharampeth'], lat: 21.1396, lng: 79.0605, label: 'Dharampeth, Nagpur' },
  { keywords: ['mihan'], lat: 21.0592, lng: 79.0480, label: 'MIHAN, Nagpur' },
  { keywords: ['kranti chowk'], lat: 19.8739, lng: 75.3270, label: 'Kranti Chowk, Ch. Sambhajinagar' },
  { keywords: ['waluj'], lat: 19.8400, lng: 75.2520, label: 'Waluj, Ch. Sambhajinagar' }
];

const MAHARASHTRA_LANDMARKS = [
  { keywords: ['pune'], lat: 18.5204, lng: 73.8567, label: 'Pune' },
  { keywords: ['pimpri', 'chinchwad', 'pcmc', 'nigdi', 'bhosari'], lat: 18.6298, lng: 73.7997, label: 'Pimpri-Chinchwad' },
  { keywords: ['mumbai', 'cst', 'colaba', 'worli', 'ghatkopar', 'sion', 'byculla'], lat: 19.0760, lng: 72.8777, label: 'Mumbai' },
  { keywords: ['navi mumbai', 'vashi', 'nerul', 'kharghar', 'panvel'], lat: 19.0330, lng: 73.0297, label: 'Navi Mumbai' },
  { keywords: ['thane', 'ghodbunder', 'majiwada', 'kalyan', 'dombivli'], lat: 19.2183, lng: 72.9781, label: 'Thane' },
  { keywords: ['nagpur', 'wardha rd', 'ajni', 'kamptee', 'sadar nagpur'], lat: 21.1458, lng: 79.0882, label: 'Nagpur' },
  { keywords: ['nashik', 'dwarka', 'satpur'], lat: 19.9975, lng: 73.7898, label: 'Nashik' },
  { keywords: ['sambhajinagar', 'aurangabad', 'jalna road', 'cidco'], lat: 19.8762, lng: 75.3433, label: 'Chhatrapati Sambhajinagar' },
  { keywords: ['dhule', 'shirpur', 'sakri'], lat: 20.9042, lng: 74.7749, label: 'Dhule' },
  { keywords: ['jalgaon'], lat: 21.0077, lng: 75.5626, label: 'Jalgaon' },
  { keywords: ['kolhapur', 'rajarampuri', 'tarabai park'], lat: 16.7050, lng: 74.2433, label: 'Kolhapur' },
  { keywords: ['solapur', 'saat rasta', 'hotgi'], lat: 17.6599, lng: 75.9064, label: 'Solapur' },
  { keywords: ['satara', 'karad'], lat: 17.6805, lng: 74.0183, label: 'Satara' },
  { keywords: ['sangli', 'miraj'], lat: 16.8524, lng: 74.5815, label: 'Sangli' },
  { keywords: ['amravati', 'badnera'], lat: 20.9320, lng: 77.7523, label: 'Amravati' },
  { keywords: ['nanded', 'vazirabad'], lat: 19.1383, lng: 77.3210, label: 'Nanded' },
  { keywords: ['akola'], lat: 20.7002, lng: 77.0082, label: 'Akola' },
  { keywords: ['latur'], lat: 18.4088, lng: 76.5604, label: 'Latur' },
  { keywords: ['ahmednagar', 'ahilyanagar'], lat: 19.0948, lng: 74.7480, label: 'Ahilyanagar' },
  { keywords: ['ratnagiri', 'konkan'], lat: 16.9902, lng: 73.3120, label: 'Ratnagiri' }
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
  const subMatched = MAHARASHTRA_SUB_LOCALITIES.find(item => item.keywords.some(kw => lower.includes(kw)));
  if (subMatched) return [subMatched.lat, subMatched.lng];

  const matched = MAHARASHTRA_LANDMARKS.find(item => item.keywords.some(kw => lower.includes(kw)));
  return matched ? [matched.lat, matched.lng] : null;
};

export const resolveCityAnchor = (text = '', explicitCity = '') => {
  const combined = `${explicitCity || ''} ${text || ''}`.toLowerCase();
  const matched = MAHARASHTRA_LANDMARKS.find(item => item.keywords.some(kw => combined.includes(kw)));
  return matched ? { lat: matched.lat, lng: matched.lng, label: matched.label } : null;
};

const stripAddressFiller = (str = '') =>
  String(str)
    .replace(/\b(near|opp\.?|opposite|behind|beside|next\s+to|in\s+front\s+of|front\s+of|nr\.?|b\/h)\b/gi, ' ')
    .replace(/\b(plot|shop|flat|room|house|floor|gate|ward)\s*(no\.?|number|#)?\s*[-:]?\s*\w+\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/^,\s*|,\s*$/g, '')
    .trim();

const normalizeGeoSpelling = (str = '') =>
  String(str)
    .replace(/\bakashwani\b/gi, 'Akashvani')
    .replace(/\bchaufuli\b/gi, 'Chowk')
    .replace(/\bchawk\b/gi, 'Chowk')
    .replace(/\bparede\b/gi, 'Parade')
    .replace(/\bbajar\b/gi, 'Bazaar')
    .replace(/\braod\b/gi, 'Road')
    .replace(/\brood\b/gi, 'Road')
    .replace(/\bhospitel\b/gi, 'Hospital')
    .replace(/\bsambhajinagar\b/gi, 'Aurangabad')
    .replace(/\s+/g, ' ')
    .trim();

const buildProgressiveQueries = (rawQuery = '', explicitCity = '') => {
  const base = String(rawQuery || '').trim();
  const cityClean = String(explicitCity || '').trim();
  const withCity = cityClean && !base.toLowerCase().includes(cityClean.toLowerCase()) ? `${base}, ${cityClean}` : base;

  const variants = new Set();
  const addVariant = (val) => {
    const clean = String(val || '').replace(/\s+/g, ' ').replace(/^,\s*|,\s*$/g, '').trim();
    if (clean.length >= 2) variants.add(clean);
  };

  addVariant(withCity);
  const stripped = stripAddressFiller(withCity);
  addVariant(stripped);
  addVariant(normalizeGeoSpelling(stripped));

  // If address has comma-separated building/lane prefixes, progressively drop leading parts while keeping city context
  const parts = stripped.split(',').map(p => p.trim()).filter(Boolean);
  for (let i = 1; i < parts.length; i++) {
    const tail = parts.slice(i).join(', ');
    if (tail.split(',').length >= 2 || !cityClean) {
      addVariant(tail);
    } else if (cityClean) {
      addVariant(`${tail}, ${cityClean}`);
    }
  }

  return Array.from(variants).slice(0, 5);
};

const extractMeaningfulTokens = (text = '', cityLabel = '') => {
  const stopWords = new Set([
    'near', 'opp', 'opposite', 'behind', 'beside', 'road', 'marg', 'street', 'lane', 'nagar',
    'chowk', 'india', 'maharashtra', 'pin', 'plot', 'shop', 'flat', 'gate', 'area', 'sector',
    cityLabel.toLowerCase()
  ]);
  return String(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 3 && !stopWords.has(t));
};

const scoreCandidate = (cand, queryTokens, anchor) => {
  if (!cand || typeof cand.lat !== 'number' || typeof cand.lng !== 'number') return -9999;
  if (cand.lat < 6 || cand.lat > 38 || cand.lng < 68 || cand.lng > 98) return -9999;

  const hay = `${cand.displayName || ''} ${cand.city || ''}`.toLowerCase();
  let score = 0;

  if (anchor) {
    const dist = haversineKm(cand.lat, cand.lng, anchor.lat, anchor.lng);
    if (dist !== null) {
      if (dist <= 15) score += 120;
      else if (dist <= 35) score += 70;
      else if (dist <= 75) score += 10;
      else score -= 250; // Reject distant districts/states hijacking a city query
    }
    if (hay.includes(anchor.label.toLowerCase())) {
      score += 45;
    }
  }

  let tokenHits = 0;
  for (const tok of queryTokens) {
    if (hay.includes(tok)) tokenHits += 1;
  }
  score += tokenHits * 30;

  return score;
};

const liveGeocodeCache = new Map();

const fetchOsmCandidates = async (qStr, anchor, timeoutMs = 4500) => {
  const results = [];
  const withRegion = qStr.toLowerCase().includes('india') ? qStr : `${qStr}, India`;
  const phoBias = anchor ? `&lat=${anchor.lat}&lon=${anchor.lng}` : '';
  const phoUrl = `https://photon.komoot.io/api/?limit=6${phoBias}&q=${encodeURIComponent(qStr)}`;
  const nomViewbox = anchor
    ? `&viewbox=${(anchor.lng - 0.25).toFixed(4)},${(anchor.lat + 0.25).toFixed(4)},${(anchor.lng + 0.25).toFixed(4)},${(anchor.lat - 0.25).toFixed(4)}`
    : '';
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=5${nomViewbox}&q=${encodeURIComponent(withRegion)}`;

  const [phoSettled, nomSettled] = await Promise.allSettled([
    fetch(phoUrl, { signal: AbortSignal.timeout(timeoutMs) }).then(r => (r.ok ? r.json() : null)),
    fetch(nomUrl, {
      headers: { 'User-Agent': 'AnnaSetu-FoodRescue/1.0 (contact@annasetu.org)', Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs)
    }).then(r => (r.ok ? r.json() : null))
  ]);

  if (phoSettled.status === 'fulfilled' && Array.isArray(phoSettled.value?.features)) {
    for (const f of phoSettled.value.features) {
      const coords = f?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const props = f.properties || {};
        const parts = [props.name, props.street, props.district || props.suburb, props.city || props.county, props.state].filter(Boolean);
        results.push({
          lat: Number(coords[1]),
          lng: Number(coords[0]),
          displayName: parts.join(', ') || qStr,
          city: props.city || props.county || props.state || '',
          source: 'OSM_PHOTON'
        });
      }
    }
  }

  if (nomSettled.status === 'fulfilled' && Array.isArray(nomSettled.value)) {
    for (const item of nomSettled.value) {
      results.push({
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        displayName: item.display_name,
        city: '',
        source: 'OSM_NOMINATIM'
      });
    }
  }

  return results;
};

export const geocodeAddressLive = async (rawQuery = '', { city = '', timeoutMs = 4500 } = {}) => {
  const cleanRaw = String(rawQuery || '').trim();
  if (!cleanRaw) return null;

  const cacheKey = `${cleanRaw.toLowerCase()}|${String(city || '').toLowerCase()}`;
  if (liveGeocodeCache.has(cacheKey)) {
    return liveGeocodeCache.get(cacheKey);
  }

  // Extract explicit lat/lng if embedded in text
  const coordMatch = cleanRaw.match(/(\d{1,2}\.\d+)[^\d]+(\d{1,3}\.\d+)/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1]);
    const lng = parseFloat(coordMatch[2]);
    if (lat > 8 && lat < 38 && lng > 68 && lng < 98) {
      const exact = { lat, lng, displayName: cleanRaw, source: 'EXPLICIT_COORDS', matchQuality: 'EXACT' };
      liveGeocodeCache.set(cacheKey, exact);
      return exact;
    }
  }

  const anchor = resolveCityAnchor(cleanRaw, city);
  const queryTokens = extractMeaningfulTokens(cleanRaw, anchor?.label || city || '');
  const candidates = buildProgressiveQueries(cleanRaw, city || anchor?.label || '');

  // 1. Optional Google Maps API (highest precision when key is set)
  const googleKey = process.env.GOOGLE_MAPS_API_KEY;
  if (googleKey) {
    try {
      const gQuery = anchor && !cleanRaw.toLowerCase().includes(anchor.label.toLowerCase())
        ? `${cleanRaw}, ${anchor.label}, Maharashtra, India`
        : `${cleanRaw}, India`;
      const gRes = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(gQuery)}&region=in&key=${encodeURIComponent(googleKey)}`,
        { signal: AbortSignal.timeout(timeoutMs) }
      );
      if (gRes.ok) {
        const gData = await gRes.json();
        const first = gData.results?.[0];
        if (first?.geometry?.location) {
          const result = {
            lat: first.geometry.location.lat,
            lng: first.geometry.location.lng,
            displayName: first.formatted_address,
            source: 'GOOGLE_MAPS',
            matchQuality: 'EXACT'
          };
          liveGeocodeCache.set(cacheKey, result);
          return result;
        }
      }
    } catch {
      // Continue to OSM Photon / Nominatim
    }
  }

  // 2. Query OSM Photon (biased to city anchor) + Nominatim (viewbox biased + countrycodes=in)
  const allResults = [];
  for (const candQ of candidates.slice(0, 2)) {
    const batch = await fetchOsmCandidates(candQ, anchor, timeoutMs);
    allResults.push(...batch);
    const bestSoFar = allResults
      .map(c => ({ c, s: scoreCandidate(c, queryTokens, anchor) }))
      .sort((a, b) => b.s - a.s)[0];
    if (bestSoFar && bestSoFar.s >= 140) break;
  }

  if (allResults.length === 0 && candidates.length > 2) {
    const batch = await fetchOsmCandidates(candidates[2], anchor, timeoutMs);
    allResults.push(...batch);
  }

  if (allResults.length > 0) {
    const scored = allResults
      .map(c => ({ c, s: scoreCandidate(c, queryTokens, anchor) }))
      .filter(x => x.s > -100)
      .sort((a, b) => b.s - a.s);

    if (scored.length > 0) {
      const winner = scored[0].c;
      const result = {
        lat: winner.lat,
        lng: winner.lng,
        displayName: winner.displayName,
        source: winner.source,
        matchQuality: scored[0].s >= 140 ? 'EXACT' : 'APPROXIMATE'
      };
      liveGeocodeCache.set(cacheKey, result);
      return result;
    }
  }

  // 3. Offline / Sub-locality / City landmark fallback
  const localText = `${normalizeGeoSpelling(cleanRaw)} ${city || ''}`.toLowerCase();
  const subMatched = MAHARASHTRA_SUB_LOCALITIES.find(item => item.keywords.some(kw => localText.includes(kw)));
  if (subMatched) {
    return {
      lat: subMatched.lat,
      lng: subMatched.lng,
      displayName: subMatched.label,
      source: 'LOCAL_LANDMARK',
      matchQuality: 'APPROXIMATE'
    };
  }

  if (anchor) {
    return {
      lat: anchor.lat,
      lng: anchor.lng,
      displayName: `${anchor.label}, Maharashtra (City Center Approx)`,
      source: 'CITY_FALLBACK',
      matchQuality: 'CITY_FALLBACK'
    };
  }

  return null;
};

export const suggestPlacesLive = async (rawQuery = '', { city = '', limit = 6, timeoutMs = 4000 } = {}) => {
  const cleanRaw = String(rawQuery || '').trim();
  if (cleanRaw.length < 2) return [];

  const anchor = resolveCityAnchor(cleanRaw, city);
  const queryTokens = extractMeaningfulTokens(normalizeGeoSpelling(cleanRaw), anchor?.label || city || '');
  const variants = buildProgressiveQueries(cleanRaw, city || anchor?.label || '');
  const primaryQuery = variants[0] || (city ? `${cleanRaw}, ${city}` : cleanRaw);

  const rawList = await fetchOsmCandidates(primaryQuery, anchor, timeoutMs);
  const seen = new Set();
  const ranked = rawList
    .map(c => ({ c, s: scoreCandidate(c, queryTokens, anchor) }))
    .filter(x => x.s > -100)
    .sort((a, b) => b.s - a.s)
    .filter(({ c }) => {
      const key = `${c.lat.toFixed(4)},${c.lng.toFixed(4)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit)
    .map(({ c }) => ({
      lat: c.lat,
      lng: c.lng,
      displayName: c.displayName,
      source: c.source
    }));

  // Also include matching offline sub-localities if external returned sparse hits
  const localLower = `${normalizeGeoSpelling(cleanRaw)} ${city || ''}`.toLowerCase();
  for (const loc of MAHARASHTRA_SUB_LOCALITIES) {
    if (ranked.length >= limit) break;
    if (loc.keywords.some(kw => localLower.includes(kw) || queryTokens.some(t => kw.includes(t)))) {
      const key = `${loc.lat.toFixed(4)},${loc.lng.toFixed(4)}`;
      if (!seen.has(key)) {
        seen.add(key);
        ranked.push({ lat: loc.lat, lng: loc.lng, displayName: loc.label, source: 'LOCAL_LANDMARK' });
      }
    }
  }

  return ranked;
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
