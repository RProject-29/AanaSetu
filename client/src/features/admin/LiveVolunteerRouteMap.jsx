import React, { useState, useEffect } from 'react';
import {
  Navigation,
  MapPin,
  Route,
  Compass,
  Bike,
  Truck,
  Car,
  Radio,
  Zap,
  Phone,
  AlertTriangle,
  CheckCircle2,
  Building,
  Utensils,
  Eye,
  RefreshCw,
  Send,
  Layers,
  ChevronRight,
  Globe
} from 'lucide-react';
import { DONATION_STATUS } from '../../constants/donationStatus';
import { LeafletMapCanvas } from '../../components/map/LeafletMapCanvas';
import {
  CORRIDOR_GEO_PATHS,
  resolveLocationCoords,
  parseVolunteerRouteStops,
  haversineDistanceKm
} from '../../utils/geoUtils';
import { MAHARASHTRA_CITIES } from '../../constants/maharashtraCities';
import { storageService } from '../../services/storageService';
import { mapService } from '../../services/mapService';

// Maharashtra Regional Geo Coordinates normalized for SVG Tactical Command Canvas (Width 1000, Height 640)
export const MAP_NODES = {
  puneStart: { id: 'puneStart', name: 'Pune (Shivajinagar)', x: 260, y: 360, zone: 'Western MH' },
  puneMid: { id: 'puneMid', name: 'Deccan / Kothrud', x: 290, y: 390, zone: 'Western MH' },
  puneEnd: { id: 'puneEnd', name: 'Swargate / Hadapsar', x: 320, y: 420, zone: 'Western MH' },

  mumbaiStart: { id: 'mumbaiStart', name: 'Mumbai (Dadar / Bandra)', x: 160, y: 290, zone: 'Konkan' },
  mumbaiMid: { id: 'mumbaiMid', name: 'Andheri / Thane', x: 185, y: 260, zone: 'Konkan' },
  mumbaiEnd: { id: 'mumbaiEnd', name: 'Borivali / Navi Mumbai', x: 210, y: 230, zone: 'Konkan' },

  nashikStart: { id: 'nashikStart', name: 'Nashik (CBS / College Rd)', x: 280, y: 210, zone: 'North MH' },
  dhuleEnd: { id: 'dhuleEnd', name: 'Dhule (Agra Rd / Deopur)', x: 390, y: 150, zone: 'North MH' },

  sambhajinagarMid: { id: 'sambhajinagarMid', name: 'Ch. Sambhajinagar (Jalna Rd)', x: 480, y: 280, zone: 'Marathwada' },
  nagpurStart: { id: 'nagpurStart', name: 'Nagpur (Sitabuldi)', x: 780, y: 180, zone: 'Vidarbha' },
  nagpurEnd: { id: 'nagpurEnd', name: 'Nagpur (Wardha Rd / MIHAN)', x: 820, y: 240, zone: 'Vidarbha' },

  puneBypass: { id: 'puneBypass', name: 'Sinhagad / Ring Bypass', x: 340, y: 360, zone: 'Detour' },
  mumbaiBypass: { id: 'mumbaiBypass', name: 'Coastal / Eastern Freeway', x: 135, y: 245, zone: 'Detour' }
};

export const LiveVolunteerRouteMap = ({
  corridors = [],
  donations = [],
  volunteers = [],
  destinations = [],
  selectedCity = MAHARASHTRA_CITIES[0],
  onSelectCity,
  selectedVolunteerId = null,
  selectedDonationId = null,
  onSelectVolunteerPin,
  onSelectDonationPin,
  simulatedJamCorridorId,
  onToggleJam,
  onExecuteDetour,
  onOpenAdvisory,
  height = '420px'
}) => {
  const [selectedEntity, setSelectedEntity] = useState(null); // { type: 'volunteer' | 'donation' | 'corridor' | 'destination', data: ... }
  const [filterMode, setFilterMode] = useState('ALL'); // 'ALL' | 'ACTIVE_ONLY' | 'CONGESTED'
  const [mapEngine, setMapEngine] = useState('OSM'); // 'OSM' | 'RADAR'
  const [customCityQuery, setCustomCityQuery] = useState('');
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [liveLocations, setLiveLocations] = useState(() => storageService.getLiveVolunteerLocations());
  const [missionRoutes, setMissionRoutes] = useState([]);
  const [geocodedCoords, setGeocodedCoords] = useState({});
  const [selectedVolRedRoute, setSelectedVolRedRoute] = useState(null);
  const [focusMode, setFocusMode] = useState('CITY'); // 'CITY' | 'VOLUNTEER' | 'DONATION'
  const [layerVisibility, setLayerVisibility] = useState({
    volunteers: true,
    routes: true,
    pickups: true,
    destinations: true
  });

  useEffect(() => {
    const refreshLive = () => setLiveLocations(storageService.getLiveVolunteerLocations());
    window.addEventListener('annasetu:stateChange', refreshLive);
    return () => window.removeEventListener('annasetu:stateChange', refreshLive);
  }, []);

  // Resolve real coordinates & OSRM road-following routes for active donations & shelters
  useEffect(() => {
    let cancelled = false;
    const activeDonations = donations.filter(
      d => d.status !== DONATION_STATUS.COMPLETED &&
           d.status !== DONATION_STATUS.CANCELLED &&
           d.status !== DONATION_STATUS.EXPIRED &&
           d.status !== DONATION_STATUS.REJECTED
    );

    const resolveAll = async () => {
      const nextCoords = {};
      const nextRoutes = [];

      for (let i = 0; i < destinations.length; i++) {
        const dest = destinations[i];
        const coords = await mapService.resolveAddressCoords(dest.address || dest.name, dest.coordinates, i + 1);
        nextCoords[`dest:${dest.id}`] = coords;
      }

      for (let i = 0; i < activeDonations.length; i++) {
        const d = activeDonations[i];
        const pCoords = await mapService.resolveAddressCoords(d.pickupAddress, d.pickupCoordinates, i + 2);
        nextCoords[`don:${d.id}`] = pCoords;

        if (d.destinationName || d.destinationId) {
          const matchedDest = destinations.find(dest => dest.id === d.destinationId || dest.name === d.destinationName);
          const dCoords = matchedDest
            ? nextCoords[`dest:${matchedDest.id}`]
            : await mapService.resolveAddressCoords(d.destinationName, null, i + 3);
          if (dCoords) {
            const road = await mapService.fetchRoadRoute(pCoords, dCoords);
            if (road?.coordinates?.length >= 2) {
              nextRoutes.push({
                id: `mission-${d.id}`,
                positions: road.coordinates,
                color: '#10b981',
                weight: 4,
                opacity: 0.9,
                tooltip: `Rescue #${d.publicReference}: ${road.distanceKm || '?'} km • ~${road.durationMins || '?'}m`
              });
            }
          }
        }
      }

      if (!cancelled) {
        setGeocodedCoords(nextCoords);
        setMissionRoutes(nextRoutes);
      }
    };

    resolveAll();
    return () => {
      cancelled = true;
    };
  }, [donations, destinations]);

  // Resolve RED active road route whenever a volunteer is clicked/selected
  useEffect(() => {
    let cancelled = false;
    if (!selectedVolunteerId) {
      setSelectedVolRedRoute(null);
      return;
    }
    const vol = volunteers.find(v => v.id === selectedVolunteerId || v._id === selectedVolunteerId);
    if (!vol) {
      setSelectedVolRedRoute(null);
      return;
    }

    setFocusMode('VOLUNTEER');

    const buildVolunteerRedRoute = async () => {
      const { city, stops } = parseVolunteerRouteStops(vol.preferableRoute, vol.serviceAreas);
      const stopCoords = [];
      for (let i = 0; i < Math.min(stops.length, 4); i++) {
        const stopName = stops[i];
        const query = stopName.toLowerCase().includes(city.toLowerCase())
          ? `${stopName}, Maharashtra, India`
          : `${stopName}, ${city}, Maharashtra, India`;
        const pt = await mapService.resolveAddressCoords(query, null, i + 1);
        const dup = stopCoords.some(s => haversineDistanceKm(s.coords[0], s.coords[1], pt[0], pt[1]) < 0.15);
        if (!dup) {
          stopCoords.push({ label: stopName, coords: pt });
        }
      }

      const liveGps = liveLocations[vol.id];
      const originPts = liveGps ? [{ label: `${vol.name} (Live GPS)`, coords: [liveGps.lat, liveGps.lng] }, ...stopCoords] : stopCoords;

      let fullPath = [];
      for (let i = 0; i < originPts.length - 1; i++) {
        const seg = await mapService.fetchRoadRoute(originPts[i].coords, originPts[i + 1].coords);
        if (seg?.coordinates?.length >= 2) {
          fullPath = fullPath.length > 0 ? [...fullPath, ...seg.coordinates.slice(1)] : [...seg.coordinates];
        } else {
          fullPath.push(originPts[i].coords, originPts[i + 1].coords);
        }
      }

      if (fullPath.length < 2 && originPts.length === 1) {
        const [lat, lng] = originPts[0].coords;
        fullPath = [
          [lat - 0.012, lng - 0.015],
          [lat, lng],
          [lat + 0.012, lng + 0.015]
        ];
      }

      if (!cancelled) {
        setSelectedVolRedRoute({
          volunteerId: vol.id,
          volunteerName: vol.name,
          routeLabel: vol.preferableRoute || `${city}: ${stops.join(' ➔ ')}`,
          coords: fullPath,
          stops: originPts
        });
      }
    };

    buildVolunteerRedRoute();
    return () => {
      cancelled = true;
    };
  }, [selectedVolunteerId, volunteers, liveLocations]);

  // Switch focus mode when selecting a donor request (if no volunteer override just occurred)
  useEffect(() => {
    if (selectedDonationId && !selectedVolunteerId) {
      setFocusMode('DONATION');
    }
  }, [selectedDonationId, selectedVolunteerId]);

  // Calculate dynamic coordinates and telemetry for volunteers based on real-time props
  const volunteerPins = volunteers.map((vol, idx) => {
    // Find active rescue for this volunteer
    const activeRescue = donations.find(
      d => (d.assignedVolunteerId === vol.id || d.assignedVolunteerName === vol.name) &&
           (d.status === DONATION_STATUS.ACCEPTED ||
            d.status === DONATION_STATUS.VOLUNTEER_AT_PICKUP ||
            d.status === DONATION_STATUS.PICKED_UP ||
            d.status === DONATION_STATUS.DISTRIBUTION_IN_PROGRESS ||
            d.status === DONATION_STATUS.PROOF_SUBMITTED)
    );

    // Dynamic map coordinates based on their Maharashtra city/corridor
    let defaultX = 290;
    let defaultY = 390;
    let corridorId = 'corridor-mh-pune-1';
    let corridorName = 'Pune: Shivajinagar ➔ Deccan ➔ Kothrud ➔ Swargate';

    const routeStr = `${vol.preferableRoute || ''} ${Array.isArray(vol.serviceAreas) ? vol.serviceAreas.join(' ') : ''}`.toLowerCase();
    if (routeStr.includes('mumbai') || routeStr.includes('dadar') || routeStr.includes('bandra') || routeStr.includes('thane')) {
      defaultX = 185;
      defaultY = 260;
      corridorId = 'corridor-mh-mumbai-1';
      corridorName = 'Mumbai: Dadar ➔ Bandra ➔ Andheri ➔ Borivali';
    } else if (routeStr.includes('nagpur') || routeStr.includes('sitabuldi') || routeStr.includes('mihan')) {
      defaultX = 780;
      defaultY = 200;
      corridorId = 'corridor-mh-nagpur-1';
      corridorName = 'Nagpur: Sitabuldi ➔ Dharampeth ➔ Wardha Rd';
    } else if (routeStr.includes('nashik') || routeStr.includes('panchavati') || routeStr.includes('college')) {
      defaultX = 280;
      defaultY = 210;
      corridorId = 'corridor-mh-nashik-1';
      corridorName = 'Nashik: CBS ➔ College Rd ➔ Panchavati';
    } else if (routeStr.includes('jalgaon') || routeStr.includes('akashwani') || routeStr.includes('ajanta chaufuli')) {
      defaultX = 430;
      defaultY = 165;
      corridorId = 'corridor-mh-jalgaon-1';
      corridorName = vol.preferableRoute || 'Jalgaon: Akashwani Chowk ➔ Ajanta Chaufuli ➔ MIDC';
    } else if (routeStr.includes('dhule') || routeStr.includes('deopur')) {
      defaultX = 390;
      defaultY = 150;
      corridorId = 'corridor-mh-dhule-1';
      corridorName = 'Dhule: Agra Rd ➔ Deopur ➔ Sakri Rd';
    } else if (routeStr.includes('sambhajinagar') || routeStr.includes('aurangabad') || routeStr.includes('jalna')) {
      defaultX = 480;
      defaultY = 280;
      corridorId = 'corridor-mh-sambhajinagar-1';
      corridorName = 'Ch. Sambhajinagar: Kranti Chowk ➔ Jalna Rd';
    } else {
      defaultX = 270 + ((idx % 4) * 35);
      defaultY = 360 + ((idx % 4) * 20);
    }

    const isAvailable = Boolean(vol.isAvailable);
    let statusText = isAvailable ? 'ONLINE_AVAILABLE' : 'OFFLINE_STANDBY';
    let speedText = isAvailable ? '🟢 Online • Ready for dispatch' : '⚪ Offline • Standby';

    if (activeRescue) {
      if (activeRescue.status === DONATION_STATUS.VOLUNTEER_AT_PICKUP) {
        statusText = 'AT_PICKUP';
        speedText = 'Arrived at donor location';
      } else if (activeRescue.status === DONATION_STATUS.PICKED_UP || activeRescue.status === DONATION_STATUS.DISTRIBUTION_IN_PROGRESS) {
        statusText = 'IN_TRANSIT';
        speedText = '24 km/h • In transit to destination';
      } else if (activeRescue.status === DONATION_STATUS.PROOF_SUBMITTED) {
        statusText = 'PROOF_SUBMITTED';
        speedText = 'Delivered • Awaiting Admin verification';
      } else {
        statusText = 'EN_ROUTE_PICKUP';
        speedText = '22 km/h • En route to donor pickup';
      }
    }

    const isTwoWheeler = (vol.transportType || '').toLowerCase().includes('two') || (vol.transportType || '').toLowerCase().includes('bike');

    return {
      id: vol.id,
      name: vol.name,
      phone: vol.phone || '+91 98123 45678',
      role: `${vol.tier || 'Annasevak'} (${vol.rewardPoints || 100} pts)`,
      vehicle: vol.transportType || 'Two-Wheeler',
      icon: isTwoWheeler ? Bike : Truck,
      x: defaultX,
      y: defaultY,
      isAvailable,
      status: statusText,
      corridorId,
      corridorName: vol.preferableRoute || corridorName,
      preferableRoute: vol.preferableRoute || '',
      serviceAreas: vol.serviceAreas || [],
      activeMission: activeRescue || null,
      speed: speedText,
      lastGpsPing: `12.${9710 + idx * 14}° N, 77.${6410 + idx * 42}° E (Live)`,
      avatar: vol.idDocumentPreview || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
    };
  });

  // Active Pickups derived strictly from real donations
  const activeDonationsList = donations.filter(
    d => d.status !== DONATION_STATUS.COMPLETED &&
         d.status !== DONATION_STATUS.CANCELLED &&
         d.status !== DONATION_STATUS.EXPIRED &&
         d.status !== DONATION_STATUS.REJECTED
  );

  const pickupPins = activeDonationsList.map((d, idx) => ({
    id: d.id,
    name: d.donorOrg || d.donorName || 'Food Donor',
    address: d.pickupAddress || '',
    x: 340 + ((idx * 110) % 420),
    y: 190 + ((idx * 85) % 240),
    meals: d.quantityMeals || 0,
    food: d.foodDescription || '',
    ref: d.publicReference || d.id,
    status: d.status
  }));

  // Distribution Shelters derived strictly from real destinations
  const destinationPins = destinations.map((dest, idx) => ({
    id: dest.id,
    name: dest.name,
    address: dest.address || '',
    x: 300 + ((idx * 130) % 450),
    y: 160 + ((idx * 90) % 260),
    capacity: `${dest.capacityMeals || 200} Meals/day`,
    type: dest.type || 'Shelter'
  }));

  // Corridors Polylines (SVG Radar)
  const corridorPaths = [
    {
      id: 'corridor-mh-pune-1',
      name: 'Pune: Shivajinagar ➔ Deccan ➔ Kothrud ➔ Swargate',
      shortName: 'Pune Central-West Artery',
      points: [MAP_NODES.puneStart, MAP_NODES.puneMid, MAP_NODES.puneEnd],
      detourPoints: [MAP_NODES.puneStart, MAP_NODES.puneBypass, MAP_NODES.puneEnd]
    },
    {
      id: 'corridor-mh-mumbai-1',
      name: 'Mumbai: Dadar ➔ Bandra ➔ Andheri ➔ Borivali',
      shortName: 'Mumbai Western Express Corridor',
      points: [MAP_NODES.mumbaiStart, MAP_NODES.mumbaiMid, MAP_NODES.mumbaiEnd],
      detourPoints: [MAP_NODES.mumbaiStart, MAP_NODES.mumbaiBypass, MAP_NODES.mumbaiEnd]
    },
    {
      id: 'corridor-mh-nashik-1',
      name: 'Nashik ➔ Dhule North Maharashtra Link',
      shortName: 'North Maharashtra Corridor',
      points: [MAP_NODES.nashikStart, MAP_NODES.dhuleEnd]
    },
    {
      id: 'corridor-mh-nagpur-1',
      name: 'Nagpur: Sitabuldi ➔ Wardha Rd ➔ MIHAN',
      shortName: 'Nagpur Metro Central Corridor',
      points: [MAP_NODES.nagpurStart, MAP_NODES.nagpurEnd]
    }
  ];

  const getPointsD = (nodes) => {
    return nodes.map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x} ${n.y}`).join(' ');
  };

  const handleCitySelectChange = (cityId) => {
    const found = MAHARASHTRA_CITIES.find(c => c.id === cityId);
    if (found && onSelectCity) {
      setFocusMode('CITY');
      onSelectCity(found);
    }
  };

  const handleCustomCitySearch = async (e) => {
    e.preventDefault();
    const query = customCityQuery.trim();
    if (!query || !onSelectCity) return;
    setIsSearchingCity(true);
    setFocusMode('CITY');
    try {
      const searchStr = query.toLowerCase().includes('maharashtra') || query.toLowerCase().includes('india')
        ? query
        : `${query}, Maharashtra, India`;
      const [lat, lng] = await mapService.resolveAddressCoords(searchStr, null, 0);
      onSelectCity({
        id: `custom:${query}`,
        name: query,
        lat,
        lng,
        zoom: 12
      });
    } finally {
      setIsSearchingCity(false);
    }
  };

  const liveGpsCount = Object.keys(liveLocations).length;

  // Build real OpenStreetMap / Google Maps polylines & markers
  const osmPolylines = [];
  if (layerVisibility.routes) {
    corridors.forEach((c) => {
      if (selectedCity?.id && selectedCity.id !== 'ALL' && !selectedCity.id.startsWith('custom:')) {
        if (c.city && c.city.toLowerCase() !== selectedCity.id.toLowerCase()) return;
      }
      const geo = CORRIDOR_GEO_PATHS[c.id];
      if (!geo) return;
      const isJam = simulatedJamCorridorId === c.id || c.trafficLevel === 'HIGH';
      if (filterMode === 'CONGESTED' && !isJam) return;

      osmPolylines.push({
        positions: geo.waypoints,
        color: isJam ? '#ef4444' : geo.color,
        weight: isJam ? 5 : 3.5,
        opacity: isJam ? 0.9 : 0.65,
        tooltip: `${c.shortName || c.name}${isJam ? ' (Congested)' : ''}`
      });

      if (isJam && geo.bypass) {
        osmPolylines.push({
          positions: geo.bypass,
          color: '#06b6d4',
          weight: 4,
          dashed: true,
          opacity: 0.95,
          tooltip: `Bypass: ${c.bypassRouteName || 'Detour'}`
        });
      }
    });

    if (filterMode !== 'CONGESTED') {
      missionRoutes.forEach((r) => osmPolylines.push(r));
    }

    // Highlight selected volunteer's ACTIVE ROUTE in RED (#ef4444)
    if (selectedVolRedRoute?.coords?.length >= 2) {
      osmPolylines.push({
        id: `selected-vol-red-${selectedVolRedRoute.volunteerId}`,
        positions: selectedVolRedRoute.coords,
        color: '#ef4444',
        weight: 6,
        opacity: 0.96,
        tooltip: `🔴 ${selectedVolRedRoute.volunteerName} Active Route: ${selectedVolRedRoute.routeLabel}`
      });
    }
  }

  const osmMarkers = [];
  if (layerVisibility.destinations && filterMode !== 'CONGESTED') {
    destinations.forEach((dest, idx) => {
      const [lat, lng] =
        geocodedCoords[`dest:${dest.id}`] ||
        resolveLocationCoords(dest.address || dest.name, dest.coordinates, idx + 1);
      const isHotspot = dest.zoneCategory === 'HOTSPOT' || (dest.type || '').toLowerCase().includes('need') || (dest.type || '').toLowerCase().includes('slum');
      const estCount = dest.estimatedPeopleCount || dest.capacityMeals || 50;
      osmMarkers.push({
        id: dest.id,
        lat,
        lng,
        color: isHotspot ? '#f97316' : '#10b981',
        symbol: isHotspot ? '🔥' : '🏠',
        size: isHotspot ? 30 : 28,
        pulse: isHotspot,
        label: isHotspot ? `🔥 Need Hotspot: ${dest.name} (~${estCount} people)` : dest.name,
        sublabel: isHotspot
          ? `${dest.city ? `${dest.city} • ` : ''}${dest.address}${dest.notes ? ` • ${dest.notes}` : ''}`
          : `${dest.type} • ${dest.capacityMeals ? `${dest.capacityMeals} Meals/day` : dest.capacity || ''}`,
        onClick: () => setSelectedEntity({ type: 'destination', data: dest })
      });
    });
  }

  if (layerVisibility.pickups && filterMode !== 'CONGESTED') {
    activeDonationsList.forEach((p, idx) => {
      const addr = p.pickupAddress || p.address || p.name;
      const [lat, lng] =
        geocodedCoords[`don:${p.id}`] ||
        resolveLocationCoords(addr, p.pickupCoordinates, idx + 2);
      const isSelectedDon = selectedDonationId === p.id;
      osmMarkers.push({
        id: p.id,
        lat,
        lng,
        color: isSelectedDon ? '#ef4444' : '#f59e0b',
        symbol: '🍱',
        size: isSelectedDon ? 34 : 28,
        pulse: isSelectedDon,
        selected: isSelectedDon,
        label: `#${p.publicReference || p.ref || 'AS'} • ${p.quantityMeals || p.meals || 50} Meals`,
        sublabel: p.foodDescription || p.food || addr,
        onClick: () => {
          if (onSelectDonationPin) onSelectDonationPin(p.id);
          setSelectedEntity({
            type: 'donation',
            data: {
              id: p.id,
              ref: p.publicReference || p.ref,
              name: p.donorOrg || p.donorName || p.name,
              address: addr,
              meals: p.quantityMeals || p.meals,
              food: p.foodDescription || p.food,
              status: p.status
            }
          });
        }
      });
    });
  }

  if (layerVisibility.volunteers) {
    volunteerPins.forEach((vol, idx) => {
      if (filterMode === 'ACTIVE_ONLY' && !vol.activeMission) return;
      if (filterMode === 'CONGESTED' && vol.corridorId !== simulatedJamCorridorId) return;

      const liveGps = liveLocations[vol.id];
      const [lat, lng] = liveGps
        ? [liveGps.lat, liveGps.lng]
        : resolveLocationCoords(
            `${vol.preferableRoute || ''} ${Array.isArray(vol.serviceAreas) ? vol.serviceAreas.join(' ') : ''} ${vol.corridorName || ''}`,
            null,
            idx + 3
          );
      const isVolSelected = selectedVolunteerId === vol.id || (selectedEntity?.type === 'volunteer' && selectedEntity?.data?.id === vol.id);

      osmMarkers.push({
        id: vol.id,
        lat,
        lng,
        color: isVolSelected ? '#ef4444' : vol.activeMission ? '#0ea5e9' : '#22c55e',
        symbol: (vol.vehicle || '').includes('Two-Wheeler') ? '🏍' : '🚐',
        size: isVolSelected ? 36 : 32,
        pulse: Boolean(isVolSelected || vol.activeMission || liveGps),
        selected: isVolSelected,
        label: `${vol.name}${liveGps ? ' (Live GPS)' : ''}`,
        sublabel: vol.activeMission
          ? `Active #${vol.activeMission.publicReference} • ${vol.activeMission.quantityMeals} meals`
          : `${vol.vehicle} • ${vol.preferableRoute || vol.lastGpsPing}`,
        onClick: () => {
          if (onSelectVolunteerPin) onSelectVolunteerPin(vol.id);
          setSelectedEntity({
            type: 'volunteer',
            data: liveGps ? { ...vol, lastGpsPing: `Live GPS (${liveGps.lat.toFixed(4)}, ${liveGps.lng.toFixed(4)})` } : vol
          });
        }
      });
    });
  }

  // Add red route stop pins & dispatch vector link if donor+volunteer selected
  if (selectedVolRedRoute?.stops?.length) {
    selectedVolRedRoute.stops.forEach((st, idx) => {
      osmMarkers.push({
        id: `red-stop-${idx}-${st.label}`,
        lat: st.coords[0],
        lng: st.coords[1],
        color: '#dc2626',
        symbol: String(idx + 1),
        size: 22,
        label: `Route Stop ${idx + 1}: ${st.label}`,
        sublabel: `${selectedVolRedRoute.volunteerName} active area`
      });
    });
  }

  if (selectedDonationId && (selectedVolunteerId || volunteerPins.length > 0)) {
    const don = activeDonationsList.find(d => d.id === selectedDonationId);
    if (don) {
      const donCoords = geocodedCoords[`don:${don.id}`] || resolveLocationCoords(don.pickupAddress || '', don.pickupCoordinates, 2);
      const targetVol = selectedVolunteerId
        ? volunteerPins.find(v => v.id === selectedVolunteerId)
        : volunteerPins.find(v => v.isAvailable) || volunteerPins[0];
      if (targetVol) {
        const liveGps = liveLocations[targetVol.id];
        const volCoords = liveGps
          ? [liveGps.lat, liveGps.lng]
          : resolveLocationCoords(`${targetVol.preferableRoute || ''} ${targetVol.corridorName || ''}`, null, 3);
        const distKm = haversineDistanceKm(volCoords[0], volCoords[1], donCoords[0], donCoords[1]);
        osmPolylines.push({
          id: `dispatch-vector-${don.id}-${targetVol.id}`,
          positions: [volCoords, donCoords],
          color: '#fbbf24',
          weight: 4,
          dashed: true,
          opacity: 0.92,
          tooltip: `Dispatch Link: ${targetVol.name} ➔ #${don.publicReference} (~${distKm ?? '?'} km)`
        });
      }
    }
  }

  // Camera target priority: Volunteer Red Route -> Donor Request -> City Selector
  const selectedDonCoords = selectedDonationId
    ? (geocodedCoords[`don:${selectedDonationId}`] ||
        (() => {
          const d = activeDonationsList.find(item => item.id === selectedDonationId);
          return d ? resolveLocationCoords(d.pickupAddress || '', d.pickupCoordinates, 2) : null;
        })())
    : null;

  const activeMapCenter =
    focusMode === 'VOLUNTEER' && selectedVolRedRoute?.stops?.[0]?.coords
      ? selectedVolRedRoute.stops[0].coords
      : focusMode === 'DONATION' && selectedDonCoords
      ? selectedDonCoords
      : [selectedCity?.lat ?? 19.7515, selectedCity?.lng ?? 75.7139];

  const activeMapZoom =
    focusMode === 'VOLUNTEER' || focusMode === 'DONATION'
      ? 13
      : (selectedCity?.zoom ?? 7);

  const activeFitBounds =
    (focusMode === 'VOLUNTEER' && Boolean(selectedVolRedRoute?.coords?.length >= 2)) ||
    (focusMode === 'CITY' && selectedCity?.id === 'ALL' && osmMarkers.length > 0);

  const activeFocusKey =
    focusMode === 'VOLUNTEER'
      ? `vol:${selectedVolunteerId}`
      : focusMode === 'DONATION'
      ? `don:${selectedDonationId}`
      : `city:${selectedCity?.id}`;

  return (
    <div className="as-card as-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', borderLeft: '4px solid #3b82f6' }}>
      {/* Top Map Command Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Compass size={20} style={{ color: '#38bdf8' }} />
            <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
              Admin Live Operations & Volunteer Route Radar
            </h3>
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                color: '#34d399',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                padding: '2px 8px',
                borderRadius: 'var(--radius-full)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Radio size={11} className="animate-pulse" />
              {liveGpsCount > 0 ? `LIVE GPS ACTIVE (${liveGpsCount})` : 'LIVE MAP READY'}
            </span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px', margin: 0 }}>
            Real-time Maharashtra map ({selectedCity?.name || 'All Maharashtra'}) tracking food rescues, live GPS couriers, and zero-detour routes.
          </p>
        </div>

        {/* Maharashtra City Selector + Custom City Search */}
        {onSelectCity && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <select
              value={MAHARASHTRA_CITIES.some(c => c.id === selectedCity?.id) ? selectedCity.id : 'CUSTOM'}
              onChange={(e) => {
                if (e.target.value !== 'CUSTOM') handleCitySelectChange(e.target.value);
              }}
              style={{
                fontSize: '11.5px',
                fontWeight: 700,
                padding: '5px 8px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-surface-elevated)',
                color: '#f8fafc',
                border: '1px solid rgba(56, 189, 248, 0.4)'
              }}
              aria-label="Select Maharashtra City"
            >
              {MAHARASHTRA_CITIES.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
              {!MAHARASHTRA_CITIES.some(c => c.id === selectedCity?.id) && (
                <option value="CUSTOM">📍 {selectedCity?.name}</option>
              )}
            </select>

            <form onSubmit={handleCustomCitySearch} style={{ display: 'inline-flex', gap: '4px' }}>
              <input
                type="text"
                value={customCityQuery}
                onChange={(e) => setCustomCityQuery(e.target.value)}
                placeholder="Any city (e.g. Satara)..."
                style={{
                  fontSize: '11px',
                  padding: '4px 8px',
                  width: '145px',
                  borderRadius: 'var(--radius-sm)'
                }}
              />
              <button
                type="submit"
                disabled={isSearchingCity}
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '4px 8px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid #38bdf8',
                  backgroundColor: 'rgba(56, 189, 248, 0.18)',
                  color: '#38bdf8',
                  cursor: 'pointer'
                }}
              >
                {isSearchingCity ? '...' : 'Go'}
              </button>
            </form>
          </div>
        )}

        {/* Tactical Filters & Layers */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Map Engine Switcher: Live OpenStreetMap vs Tactical Radar */}
          <div style={{ display: 'flex', backgroundColor: 'var(--bg-surface-elevated)', borderRadius: 'var(--radius-md)', padding: '2px', border: '1px solid var(--border-default)' }}>
            <button
              type="button"
              onClick={() => setMapEngine('OSM')}
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '4px 9px',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: mapEngine === 'OSM' ? '#38bdf8' : 'transparent',
                color: mapEngine === 'OSM' ? '#0b1120' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <Globe size={12} />
              Live Map
            </button>
            <button
              type="button"
              onClick={() => setMapEngine('RADAR')}
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '4px 9px',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: mapEngine === 'RADAR' ? '#38bdf8' : 'transparent',
                color: mapEngine === 'RADAR' ? '#0b1120' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <Compass size={12} />
              Radar
            </button>
          </div>

          <div style={{ display: 'flex', backgroundColor: 'var(--bg-surface-elevated)', borderRadius: 'var(--radius-md)', padding: '2px', border: '1px solid var(--border-default)' }}>
            {[
              { id: 'ALL', label: `All Fleet (${volunteers.length})` },
              { id: 'ACTIVE_ONLY', label: `Active (${volunteerPins.filter(v => v.activeMission).length})` },
              { id: 'CONGESTED', label: simulatedJamCorridorId ? 'Congested (1)' : 'Congested (0)' }
            ].map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '4px 9px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: filterMode === f.id ? 'var(--brand-500)' : 'transparent',
                  color: filterMode === f.id ? '#0b1120' : 'var(--text-secondary)'
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Layer toggles */}
          <button
            type="button"
            onClick={() => setLayerVisibility(prev => ({ ...prev, volunteers: !prev.volunteers }))}
            style={{
              fontSize: '11px',
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              border: `1px solid ${layerVisibility.volunteers ? 'var(--brand-500)' : 'var(--border-default)'}`,
              backgroundColor: layerVisibility.volunteers ? 'rgba(217, 119, 6, 0.15)' : 'transparent',
              color: layerVisibility.volunteers ? 'var(--brand-500)' : 'var(--text-tertiary)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Bike size={12} />
            Couriers
          </button>

          <button
            type="button"
            onClick={() => setLayerVisibility(prev => ({ ...prev, pickups: !prev.pickups }))}
            style={{
              fontSize: '11px',
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              border: `1px solid ${layerVisibility.pickups ? '#f59e0b' : 'var(--border-default)'}`,
              backgroundColor: layerVisibility.pickups ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
              color: layerVisibility.pickups ? '#fbbf24' : 'var(--text-tertiary)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Utensils size={12} />
            Food Donors
          </button>

          <button
            type="button"
            onClick={() => setLayerVisibility(prev => ({ ...prev, destinations: !prev.destinations }))}
            style={{
              fontSize: '11px',
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              border: `1px solid ${layerVisibility.destinations ? '#10b981' : 'var(--border-default)'}`,
              backgroundColor: layerVisibility.destinations ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
              color: layerVisibility.destinations ? '#34d399' : 'var(--text-tertiary)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Building size={12} />
            Shelters
          </button>
        </div>
      </div>

      {/* Main Map Canvas Area */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height,
          borderRadius: 'var(--radius-md)',
          backgroundColor: '#0a0f1d',
          overflow: 'hidden',
          border: '1px solid #1e293b',
          boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.6)'
        }}
      >
        {mapEngine === 'OSM' ? (
          <LeafletMapCanvas
            darkTheme
            center={activeMapCenter}
            zoom={activeMapZoom}
            fitBounds={activeFitBounds}
            focusKey={activeFocusKey}
            height={height}
            markers={osmMarkers}
            polylines={osmPolylines}
          />
        ) : (
        /* Radar Background Grid Pattern */
        <svg
          viewBox="0 0 1000 640"
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            userSelect: 'none'
          }}
        >
          <defs>
            {/* Grid Pattern */}
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="1" />
            </pattern>

            {/* Glowing Pulse for Volunteers */}
            <filter id="glow-green" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="glow-red" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="glow-amber" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="glow-cyan" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Tactical Background Grid */}
          <rect width="1000" height="640" fill="url(#grid)" />

          {/* Radar Scanner Rings */}
          <circle cx="450" cy="280" r="140" fill="none" stroke="rgba(56, 189, 248, 0.06)" strokeWidth="1" />
          <circle cx="450" cy="280" r="260" fill="none" stroke="rgba(56, 189, 248, 0.04)" strokeWidth="1" strokeDasharray="4 6" />
          <circle cx="450" cy="280" r="380" fill="none" stroke="rgba(56, 189, 248, 0.03)" strokeWidth="1" />

          {/* Area Label Annotations on Map */}
          <text x="140" y="210" fill="#475569" fontSize="11" fontWeight="700" letterSpacing="1">KONKAN / MUMBAI</text>
          <text x="230" y="340" fill="#475569" fontSize="11" fontWeight="700" letterSpacing="1">PUNE CORRIDOR</text>
          <text x="310" y="130" fill="#475569" fontSize="11" fontWeight="700" letterSpacing="1">NORTH MAHARASHTRA (NASHIK / DHULE)</text>
          <text x="450" y="260" fill="#475569" fontSize="11" fontWeight="700" letterSpacing="1">MARATHWADA (CH. SAMBHAJINAGAR)</text>
          <text x="740" y="160" fill="#475569" fontSize="11" fontWeight="700" letterSpacing="1">VIDARBHA (NAGPUR)</text>

          {/* ================= CORRIDOR ARTERIAL LINES ================= */}
          {layerVisibility.routes && corridorPaths.map(cp => {
            const isCorridorJammed = simulatedJamCorridorId === cp.id;
            const isSelected = selectedEntity?.type === 'corridor' && selectedEntity.data.id === cp.id;
            const strokeColor = isCorridorJammed ? '#ef4444' : isSelected ? '#38bdf8' : '#10b981';

            return (
              <g
                key={cp.id}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedEntity({ type: 'corridor', data: cp })}
              >
                {/* Thick background hit area */}
                <path
                  d={getPointsD(cp.points)}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="24"
                />

                {/* Outer Glow Line */}
                <path
                  d={getPointsD(cp.points)}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isCorridorJammed ? '6' : isSelected ? '5' : '3.5'}
                  strokeOpacity={isCorridorJammed ? 0.8 : 0.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter={isCorridorJammed ? 'url(#glow-red)' : 'url(#glow-green)'}
                  strokeDasharray={isCorridorJammed ? '8 6' : 'none'}
                />

                {/* Core bright line */}
                <path
                  d={getPointsD(cp.points)}
                  fill="none"
                  stroke={isCorridorJammed ? '#fca5a5' : '#a7f3d0'}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Detour line if jammed */}
                {isCorridorJammed && cp.detourPoints && (
                  <g>
                    <path
                      d={getPointsD(cp.detourPoints)}
                      fill="none"
                      stroke="#06b6d4"
                      strokeWidth="3.5"
                      strokeDasharray="6 4"
                      filter="url(#glow-cyan)"
                    />
                    <text
                      x={(cp.detourPoints[1].x)}
                      y={(cp.detourPoints[1].y - 10)}
                      fill="#38bdf8"
                      fontSize="10"
                      fontWeight="800"
                      textAnchor="middle"
                    >
                      ⚡ ACTIVATED DETOUR BYPASS
                    </text>
                  </g>
                )}

                {/* Waypoint Junction Dots along corridor */}
                {cp.points.map(pt => (
                  <circle
                    key={pt.id}
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 4.5 : 3.5}
                    fill={isCorridorJammed ? '#f87171' : '#34d399'}
                    stroke="#0a0f1d"
                    strokeWidth="1.5"
                  />
                ))}
              </g>
            );
          })}

          {/* ================= DESTINATION SHELTERS ================= */}
          {layerVisibility.destinations && destinationPins.map(dest => {
            const isSelected = selectedEntity?.type === 'destination' && selectedEntity.data.id === dest.id;
            return (
              <g
                key={dest.id}
                transform={`translate(${dest.x}, ${dest.y})`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedEntity({ type: 'destination', data: dest })}
              >
                <circle r={isSelected ? 16 : 12} fill="rgba(16, 185, 129, 0.2)" stroke="#10b981" strokeWidth="1.5" />
                <circle r={5} fill="#10b981" />
                <text x="14" y="4" fill="#a7f3d0" fontSize="10.5" fontWeight="700">
                  {dest.name.split('(')[0].trim()}
                </text>
              </g>
            );
          })}

          {/* ================= FOOD DONOR PICKUP POINTS ================= */}
          {layerVisibility.pickups && pickupPins.map(pk => {
            const isSelected = selectedEntity?.type === 'pickup' && selectedEntity.data.id === pk.id;
            return (
              <g
                key={pk.id}
                transform={`translate(${pk.x}, ${pk.y})`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedEntity({ type: 'pickup', data: pk })}
              >
                <circle r={isSelected ? 15 : 11} fill="rgba(245, 158, 11, 0.25)" stroke="#f59e0b" strokeWidth="1.5" />
                <circle r={4.5} fill="#fbbf24" />
                <text x="13" y="-3" fill="#fbbf24" fontSize="10.5" fontWeight="800">
                  #{pk.ref}
                </text>
                <text x="13" y="9" fill="#cbd5e1" fontSize="9.5">
                  {pk.meals} meals
                </text>
              </g>
            );
          })}

          {/* ================= LIVE VOLUNTEER COURIERS ================= */}
          {layerVisibility.volunteers && volunteerPins
            .filter(v => {
              if (filterMode === 'ACTIVE_ONLY') return v.status !== 'IDLE_STANDBY';
              if (filterMode === 'CONGESTED') return v.corridorId === simulatedJamCorridorId;
              return true;
            })
            .map(vol => {
              const isSelected = selectedEntity?.type === 'volunteer' && selectedEntity.data.id === vol.id;
              const isVolunteerAtPickup = vol.status === 'AT_PICKUP';

              return (
                <g
                  key={vol.id}
                  transform={`translate(${vol.x}, ${vol.y})`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedEntity({ type: 'volunteer', data: vol })}
                >
                  {/* Radar Pulse Ring */}
                  <circle
                    r={isSelected ? 22 : 16}
                    fill="none"
                    stroke={isVolunteerAtPickup ? '#38bdf8' : '#22c55e'}
                    strokeWidth="1.5"
                    strokeOpacity="0.7"
                    className="animate-pulse"
                  />
                  {/* Halo */}
                  <circle
                    r={isSelected ? 14 : 10}
                    fill={isVolunteerAtPickup ? 'rgba(56, 189, 248, 0.35)' : 'rgba(34, 197, 94, 0.35)'}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />

                  {/* Center Dot */}
                  <circle r={4} fill={isVolunteerAtPickup ? '#38bdf8' : '#22c55e'} />

                  {/* Courier Badge Tag */}
                  <rect
                    x="12"
                    y="-12"
                    width={vol.name.length * 6.5 + 24}
                    height="20"
                    rx="4"
                    fill="rgba(15, 23, 42, 0.9)"
                    stroke={isSelected ? '#38bdf8' : '#334155'}
                    strokeWidth="1"
                  />
                  <text x="18" y="2" fill="#f8fafc" fontSize="10" fontWeight="700">
                    {vol.vehicle.includes('Two-Wheeler') ? '🏍️' : '🚐'} {vol.name}
                  </text>
                </g>
              );
            })}
        </svg>
        )}

        {/* Legend Overlay (Bottom Left of Map) */}
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            left: '12px',
            backgroundColor: 'rgba(15, 23, 42, 0.88)',
            backdropFilter: 'blur(6px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 'var(--radius-sm)',
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '10.5px',
            color: '#cbd5e1',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
            Active Courier (GPS)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
            Surplus Food Source
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }} />
            Verified Shelter
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '12px', height: '3px', backgroundColor: '#ef4444' }} />
            Heavy Jam Alert
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '12px', height: '3px', backgroundColor: '#06b6d4' }} />
            Detour Reroute
          </span>
        </div>

        {/* Live Simulation Quick Trigger (Top Right of Map) */}
        <div
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            zIndex: 450,
            display: 'flex',
            gap: '6px'
          }}
        >
          <button
            type="button"
            onClick={() => {
              const cityCorridor = corridors.find(c =>
                selectedCity?.id && selectedCity.id !== 'ALL' && c.city?.toLowerCase() === selectedCity.id.toLowerCase()
              );
              const targetId = simulatedJamCorridorId || cityCorridor?.id || corridors[0]?.id || 'corridor-mh-pune-1';
              if (onToggleJam) onToggleJam(targetId);
            }}
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '6px 10px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: simulatedJamCorridorId ? '#7f1d1d' : 'rgba(30, 41, 59, 0.9)',
              border: `1px solid ${simulatedJamCorridorId ? '#ef4444' : '#475569'}`,
              color: simulatedJamCorridorId ? '#fca5a5' : '#e2e8f0',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            {simulatedJamCorridorId ? (
              <>
                <Zap size={13} style={{ color: '#ef4444' }} className="animate-pulse" />
                Clear Simulated Traffic Jam
              </>
            ) : (
              <>
                <AlertTriangle size={13} style={{ color: '#fbbf24' }} />
                Simulate Traffic Jam
              </>
            )}
          </button>
        </div>
      </div>

      {/* Selected Entity Inspector Panel (When Admin Clicks any pin or route) */}
      {selectedEntity ? (
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-md)',
            animation: 'fadeIn 0.2s ease',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          {selectedEntity.type === 'volunteer' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img
                src={selectedEntity.data.avatar}
                alt={selectedEntity.data.name}
                style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #38bdf8' }}
              />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <strong style={{ fontSize: '14px', color: '#f8fafc' }}>{selectedEntity.data.name}</strong>
                  <span style={{ fontSize: '11px', color: 'var(--brand-500)', fontWeight: 600 }}>({selectedEntity.data.vehicle})</span>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  📍 GPS: <strong style={{ color: '#38bdf8' }}>{selectedEntity.data.lastGpsPing}</strong> • Speed: {selectedEntity.data.speed}
                </div>
                {selectedEntity.data.activeMission ? (
                  <div style={{ fontSize: '11.5px', color: '#34d399', marginTop: '2px' }}>
                    Active Rescue: <strong>#{selectedEntity.data.activeMission.publicReference}</strong> ({selectedEntity.data.activeMission.quantityMeals} meals) ➔ {selectedEntity.data.activeMission.destinationName || 'Assigned Shelter'}
                  </div>
                ) : (
                  <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>No active food batch. On natural commute standby.</div>
                )}
              </div>
            </div>
          )}

          {selectedEntity.type === 'corridor' && (
            <div>
              <strong style={{ fontSize: '14px', color: '#f8fafc' }}>{selectedEntity.data.shortName}</strong>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {selectedEntity.data.name}
              </div>
              <div style={{ fontSize: '11px', color: simulatedJamCorridorId === selectedEntity.data.id ? '#f87171' : '#34d399', marginTop: '2px', fontWeight: 700 }}>
                {simulatedJamCorridorId === selectedEntity.data.id ? '🚨 HIGH CONGESTION • Peak Signal Queue Backed Up (+28 min)' : '✓ Optimal Flow • Green Commute Corridor (Average speed 22 km/h)'}
              </div>
            </div>
          )}

          {selectedEntity.type === 'pickup' && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <strong style={{ fontSize: '14px', color: '#f8fafc' }}>{selectedEntity.data.name}</strong>
                <span style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px', backgroundColor: '#fef3c7', color: '#92400e', fontWeight: 700 }}>
                  Surplus #{selectedEntity.data.ref}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {selectedEntity.data.food} • <strong style={{ color: '#fbbf24' }}>{selectedEntity.data.meals} Meals</strong>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Address: {selectedEntity.data.address}
              </div>
            </div>
          )}

          {selectedEntity.type === 'destination' && (
            <div>
              <strong style={{ fontSize: '14px', color: '#f8fafc' }}>{selectedEntity.data.name}</strong>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {selectedEntity.data.type} • Daily capacity: <strong style={{ color: '#34d399' }}>{selectedEntity.data.capacity}</strong>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                {selectedEntity.data.address}
              </div>
            </div>
          )}

          {/* Quick Inspector Actions */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {selectedEntity.type === 'volunteer' && (
              <>
                <a
                  href={`tel:${selectedEntity.data.phone}`}
                  style={{
                    fontSize: '11px',
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-default)',
                    color: 'var(--text-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    textDecoration: 'none',
                    fontWeight: 600
                  }}
                >
                  <Phone size={12} /> Call Volunteer
                </a>
                <button
                  type="button"
                  onClick={() => onOpenAdvisory && onOpenAdvisory(selectedEntity.data.corridorId)}
                  style={{
                    fontSize: '11px',
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--brand-500)',
                    border: 'none',
                    color: '#0b1120',
                    cursor: 'pointer',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <Send size={12} /> Dispatch Alert
                </button>
              </>
            )}

            {selectedEntity.type === 'corridor' && (
              <button
                type="button"
                onClick={() => onExecuteDetour && onExecuteDetour(selectedEntity.data)}
                style={{
                  fontSize: '11px',
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--brand-500)',
                  border: 'none',
                  color: '#0b1120',
                  cursor: 'pointer',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <Zap size={12} /> Deploy Detour Bypass
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedEntity(null)}
              style={{
                fontSize: '11px',
                padding: '6px 10px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'transparent',
                border: '1px solid var(--border-default)',
                color: 'var(--text-tertiary)',
                cursor: 'pointer'
              }}
            >
              Close
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-tertiary)', padding: '4px 8px' }}>
          <span>💡 <em>Click any courier pin, surplus food source, or route line on the map above to inspect live telemetry.</em></span>
          <span style={{ color: '#38bdf8' }}>Auto-refreshing GPS pins: 5s interval</span>
        </div>
      )}
    </div>
  );
};
