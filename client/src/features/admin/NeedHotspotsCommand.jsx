import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/common/Button';
import { LeafletMapCanvas } from '../../components/map/LeafletMapCanvas';
import { MAHARASHTRA_CITIES, MAHARASHTRA_CENTER } from '../../constants/maharashtraCities';
import { mapService } from '../../services/mapService';
import { apiService } from '../../services/apiService';
import { resolveLocationCoords } from '../../utils/geoUtils';
import {
  Flame,
  MapPin,
  Users,
  Plus,
  Edit3,
  PauseCircle,
  PlayCircle,
  Trash2,
  CheckCircle2,
  Navigation,
  MoreVertical,
  ChevronDown,
  Search,
  X
} from 'lucide-react';

const HOTSPOT_CATEGORIES = [
  'Slum Cluster Distribution Zone',
  'Railway / Bus Stand Need Zone',
  'Daily-Wage Labour Naka',
  'Hospital Outside Waiting Area',
  'Footpath / Open Shelter Spot',
  'Construction Camp Cluster'
];

export const NeedHotspotsCommand = ({
  destinations = [],
  onAddDestination,
  onUpdateDestination,
  onDeleteDestination
}) => {
  const hotspots = useMemo(
    () => destinations.filter(d => d.zoneCategory === 'HOTSPOT' || (d.type || '').toLowerCase().includes('need') || (d.type || '').toLowerCase().includes('slum')),
    [destinations]
  );

  const [cityChoice, setCityChoice] = useState('Jalgaon');
  const [customCity, setCustomCity] = useState('');
  const [filterCity, setFilterCity] = useState('ALL');
  const [spotName, setSpotName] = useState('');
  const [spotCategory, setSpotCategory] = useState(HOTSPOT_CATEGORIES[0]);
  const [manualLocation, setManualLocation] = useState('');
  const [approxPeople, setApproxPeople] = useState(75);
  const [notes, setNotes] = useState('');
  const [pinnedCoords, setPinnedCoords] = useState(null);
  const [pinnedPlaceInfo, setPinnedPlaceInfo] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedHotspotId, setSelectedHotspotId] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [geocodedMap, setGeocodedMap] = useState({});
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearchingSuggest, setIsSearchingSuggest] = useState(false);
  const [mapSearchInput, setMapSearchInput] = useState('');
  const formPanelRef = useRef(null);

  const activeCityName = cityChoice === '__CUSTOM__' ? customCity.trim() : cityChoice;

  // Debounced live location autocomplete as Admin types manual address/landmark
  useEffect(() => {
    const q = manualLocation.trim();
    if (!showSuggestions || q.length < 3) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingSuggest(true);
      try {
        const items = await apiService.suggestPlaces(q, activeCityName);
        if (!cancelled && Array.isArray(items)) {
          setSuggestions(items);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setIsSearchingSuggest(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [manualLocation, activeCityName, showSuggestions]);

  useEffect(() => {
    let active = true;
    const resolveAll = async () => {
      const next = {};
      for (let i = 0; i < hotspots.length; i++) {
        const hs = hotspots[i];
        const query = hs.city && !(hs.address || '').toLowerCase().includes(hs.city.toLowerCase())
          ? `${hs.address}, ${hs.city}`
          : hs.address || hs.name;
        const coords = await mapService.resolveAddressCoords(query, hs.coordinates, i + 1, hs.city || '');
        next[hs.id || hs._id] = coords;
      }
      if (active) setGeocodedMap(next);
    };
    resolveAll();
    return () => {
      active = false;
    };
  }, [hotspots]);

  const resolveBestHotspotLocation = async (addrText, nameText, cityText) => {
    const rawAddr = String(addrText || '').trim();
    const rawName = String(nameText || '').trim();
    const q = rawAddr
      ? cityText && !rawAddr.toLowerCase().includes(cityText.toLowerCase())
        ? `${rawAddr}, ${cityText}`
        : rawAddr
      : rawName
      ? `${rawName}, ${cityText || 'Maharashtra'}`
      : cityText;

    let detail = await mapService.resolveAddressDetails(q, null, 0, cityText);
    if (detail?.matchQuality === 'CITY_FALLBACK' && rawName) {
      const altQ = cityText ? `${rawName}, ${cityText}` : rawName;
      const altDetail = await mapService.resolveAddressDetails(altQ, null, 0, cityText);
      if (altDetail && altDetail.matchQuality !== 'CITY_FALLBACK') {
        detail = altDetail;
      }
    }
    return detail;
  };

  const handleLocateManualPin = async (overrideQuery = null) => {
    const targetAddr = typeof overrideQuery === 'string' ? overrideQuery : manualLocation;
    if (!targetAddr.trim() && !spotName.trim() && !activeCityName) return;
    setIsLocating(true);
    setShowSuggestions(false);
    try {
      const detail = await resolveBestHotspotLocation(targetAddr, spotName, activeCityName);
      if (detail?.coords) {
        setPinnedCoords({ lat: detail.coords[0], lng: detail.coords[1] });
        setPinnedPlaceInfo({
          displayName: detail.displayName || targetAddr,
          matchQuality: detail.matchQuality || 'APPROXIMATE'
        });
      }
    } finally {
      setIsLocating(false);
    }
  };

  const handleSelectSuggestion = (item) => {
    if (!item) return;
    const shortAddr = (item.displayName || '').split(',').slice(0, 3).join(', ').trim() || manualLocation;
    setManualLocation(shortAddr);
    setPinnedCoords({ lat: item.lat, lng: item.lng });
    setPinnedPlaceInfo({
      displayName: item.displayName || shortAddr,
      matchQuality: 'EXACT'
    });
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const handleMapClickPin = async ({ lat, lng }) => {
    setPinnedCoords({ lat, lng });
    setPinnedPlaceInfo({
      displayName: 'Custom Map Pin (Click adjusted)',
      matchQuality: 'EXACT'
    });
    try {
      const rev = await apiService.reverseGeocode(lat, lng);
      if (rev?.displayName) {
        setPinnedPlaceInfo({
          displayName: rev.displayName,
          matchQuality: 'EXACT'
        });
        if (!manualLocation.trim()) {
          setManualLocation(rev.displayName.split(',').slice(0, 3).join(', ').trim());
        }
      }
    } catch {
      // Keep manual clicked coordinates
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setSpotName('');
    setSpotCategory(HOTSPOT_CATEGORIES[0]);
    setManualLocation('');
    setApproxPeople(75);
    setNotes('');
    setPinnedCoords(null);
    setPinnedPlaceInfo(null);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const handleSaveHotspot = async (e) => {
    e.preventDefault();
    if (!spotName.trim() || !manualLocation.trim() || !activeCityName) return;

    let coords = pinnedCoords;
    if (!coords) {
      const detail = await resolveBestHotspotLocation(manualLocation, spotName, activeCityName);
      if (detail?.coords) {
        coords = { lat: detail.coords[0], lng: detail.coords[1] };
      }
    }

    const fullAddress = manualLocation.toLowerCase().includes(activeCityName.toLowerCase())
      ? manualLocation.trim()
      : `${manualLocation.trim()}, ${activeCityName}`;

    const payload = {
      name: spotName.trim(),
      type: spotCategory,
      zoneCategory: 'HOTSPOT',
      city: activeCityName,
      address: fullAddress,
      coordinates: coords,
      estimatedPeopleCount: Number(approxPeople) || 50,
      capacityMeals: Number(approxPeople) || 50,
      notes: notes.trim(),
      contactPerson: 'Admin Verified Hotspot',
      contactPhone: 'Admin Desk'
    };

    if (editingId && onUpdateDestination) {
      onUpdateDestination(editingId, payload);
      if (coords) {
        setGeocodedMap(prev => ({ ...prev, [editingId]: [coords.lat, coords.lng] }));
      }
      setFeedback(`✓ Updated hotspot "${payload.name}" in ${activeCityName} (~${payload.estimatedPeopleCount} people).`);
    } else if (onAddDestination) {
      onAddDestination(payload);
      setFeedback(`✓ Marked hotspot "${payload.name}" in ${activeCityName} (~${payload.estimatedPeopleCount} needy people) and notified active volunteers!`);
    }

    resetForm();
    setTimeout(() => setFeedback(''), 6000);
  };

  const handleStartEdit = (hs) => {
    const id = hs?.id || hs?._id;
    if (!id) return;
    setEditingId(id);
    setSelectedHotspotId(id);
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    setShowSuggestions(false);
    const knownCity = MAHARASHTRA_CITIES.some(c => c.id !== 'ALL' && c.id.toLowerCase() === (hs.city || '').toLowerCase());
    if (knownCity) {
      setCityChoice(MAHARASHTRA_CITIES.find(c => c.id.toLowerCase() === hs.city.toLowerCase()).id);
      setCustomCity('');
    } else if (hs.city) {
      setCityChoice('__CUSTOM__');
      setCustomCity(hs.city);
    }
    setSpotName(hs.name || '');
    setSpotCategory(hs.type || HOTSPOT_CATEGORIES[0]);
    setManualLocation(hs.address || '');
    setApproxPeople(hs.estimatedPeopleCount || hs.capacityMeals || 50);
    setNotes(hs.notes || '');
    if (hs.coordinates && typeof hs.coordinates.lat === 'number' && typeof hs.coordinates.lng === 'number') {
      setPinnedCoords(hs.coordinates);
      setPinnedPlaceInfo({ displayName: hs.address || hs.name, matchQuality: 'EXACT' });
    } else {
      setPinnedCoords(null);
      setPinnedPlaceInfo(null);
    }
    setTimeout(() => {
      formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const cityMeta = MAHARASHTRA_CITIES.find(c => c.id === activeCityName);
  const mapCenter = pinnedCoords
    ? [pinnedCoords.lat, pinnedCoords.lng]
    : cityMeta
    ? [cityMeta.lat, cityMeta.lng]
    : activeCityName
    ? resolveLocationCoords(activeCityName, null, 1)
    : MAHARASHTRA_CENTER;

  const visibleHotspots = filterCity === 'ALL'
    ? hotspots
    : hotspots.filter(h => (h.city || h.address || '').toLowerCase().includes(filterCity.toLowerCase()));

  const mapMarkers = [
    ...visibleHotspots.map((hs, idx) => {
      const id = hs.id || hs._id;
      const [lat, lng] = geocodedMap[id] || resolveLocationCoords(`${hs.address} ${hs.city || ''}`, hs.coordinates, idx + 1);
      const count = Number(hs.estimatedPeopleCount || hs.capacityMeals) || 50;
      const isActive = hs.active !== false;
      return {
        id: `hs-${id}`,
        lat,
        lng,
        color: !isActive ? '#64748b' : count >= 100 ? '#dc2626' : '#f97316',
        symbol: '🔥',
        size: count >= 100 ? 32 : 28,
        pulse: isActive && count >= 100,
        label: `${hs.name} (~${count} people)`,
        sublabel: `${hs.city ? `${hs.city} • ` : ''}${hs.address}${hs.notes ? ` • ${hs.notes}` : ''}`
      };
    }),
    ...(pinnedCoords
      ? [
          {
            id: 'preview-hotspot',
            lat: pinnedCoords.lat,
            lng: pinnedCoords.lng,
            color: '#38bdf8',
            symbol: '📌',
            size: 32,
            pulse: true,
            label: spotName || 'New Hotspot Pin',
            sublabel: `${manualLocation || activeCityName} (~${approxPeople} needy people)`
          }
        ]
      : [])
  ];

  const totalEstimatedPeople = visibleHotspots
    .filter(h => h.active !== false)
    .reduce((sum, h) => sum + (Number(h.estimatedPeopleCount || h.capacityMeals) || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {feedback && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            backgroundColor: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(16, 185, 129, 0.45)',
            color: '#a7f3d0',
            fontSize: '12.5px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <CheckCircle2 size={16} style={{ color: '#34d399', flexShrink: 0 }} />
          <span>{feedback}</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 420px) minmax(0, 1fr)', gap: '14px', alignItems: 'start' }}>
        {/* Left: City Selection + Manual Hotspot Pin Form */}
        <div
          ref={formPanelRef}
          className="cyber-panel"
          style={{
            padding: '14px',
            borderColor: editingId ? 'rgba(56, 189, 248, 0.7)' : undefined,
            boxShadow: editingId ? '0 0 0 1px rgba(56, 189, 248, 0.35)' : undefined
          }}
        >
          <div className="cyber-panel-header">
            <span className="cyber-panel-title">
              <Flame size={15} style={{ color: '#f97316' }} />
              {editingId ? 'Editing Need Hotspot Zone' : 'Mark New Need Hotspot'}
            </span>
          </div>

          <p style={{ fontSize: '11.5px', color: '#94a3b8', margin: '-2px 0 6px', lineHeight: 1.4 }}>
            Select a city, manually enter a location where poor or hungry families gather, and specify approximate people so volunteers know where to donate rescued food.
          </p>

          <form onSubmit={handleSaveHotspot} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Step 1: Select City */}
            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                1. Select City *
              </label>
              <select
                value={cityChoice}
                onChange={(e) => {
                  setCityChoice(e.target.value);
                  setPinnedCoords(null);
                }}
                style={{ width: '100%', fontSize: '12.5px' }}
              >
                {MAHARASHTRA_CITIES.filter(c => c.id !== 'ALL').map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
                <option value="__CUSTOM__">+ Enter Custom City Name...</option>
              </select>

              {cityChoice === '__CUSTOM__' && (
                <input
                  type="text"
                  required
                  placeholder="Enter City / Town Name (e.g. Bhusawal, Satara)"
                  value={customCity}
                  onChange={(e) => setCustomCity(e.target.value)}
                  style={{ width: '100%', fontSize: '12.5px', marginTop: '6px' }}
                />
              )}
            </div>

            {/* Step 2: Area Name & Category */}
            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                2. Hotspot Area / Spot Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Jalgaon Railway Station Gate Slum Cluster"
                value={spotName}
                onChange={(e) => setSpotName(e.target.value)}
                style={{ width: '100%', fontSize: '12.5px' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                Hotspot Category
              </label>
              <select
                value={spotCategory}
                onChange={(e) => setSpotCategory(e.target.value)}
                style={{ width: '100%', fontSize: '12px' }}
              >
                {HOTSPOT_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Step 3: Manual Address Entry + Live Search Suggestions + Pin Locator */}
            <div style={{ position: 'relative' }}>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                3. Exact Manual Location / Landmark *
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  required
                  placeholder={`Type road, chowk, or ground in ${activeCityName || 'city'}...`}
                  value={manualLocation}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setManualLocation(e.target.value);
                    setShowSuggestions(true);
                    setPinnedCoords(null);
                    setPinnedPlaceInfo(null);
                  }}
                  style={{ flex: 1, fontSize: '12.5px', minWidth: 0 }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleLocateManualPin()}
                  disabled={isLocating}
                  style={{ whiteSpace: 'nowrap', fontSize: '11px' }}
                >
                  {isLocating ? 'Locating...' : '📌 Pin'}
                </Button>
              </div>

              {showSuggestions && (isSearchingSuggest || suggestions.length > 0) && (
                <div
                  style={{
                    marginTop: '4px',
                    borderRadius: '8px',
                    backgroundColor: '#071020',
                    border: '1px solid #334155',
                    boxShadow: '0 10px 24px rgba(0, 0, 0, 0.45)',
                    overflow: 'hidden',
                    maxHeight: '175px',
                    overflowY: 'auto'
                  }}
                >
                  {isSearchingSuggest && (
                    <div style={{ padding: '7px 10px', fontSize: '11px', color: '#94a3b8' }}>
                      Searching {activeCityName || 'Maharashtra'} map...
                    </div>
                  )}
                  {suggestions.map((item, idx) => (
                    <button
                      key={`${item.lat}-${item.lng}-${idx}`}
                      type="button"
                      onClick={() => handleSelectSuggestion(item)}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '7px',
                        backgroundColor: 'transparent',
                        border: 'none',
                        borderBottom: '1px solid #1e293b',
                        color: '#e2e8f0',
                        fontSize: '11.5px',
                        textAlign: 'left',
                        cursor: 'pointer'
                      }}
                    >
                      <MapPin size={13} style={{ color: '#38bdf8', flexShrink: 0, marginTop: '2px' }} />
                      <span style={{ lineHeight: 1.35 }}>{item.displayName}</span>
                    </button>
                  ))}
                </div>
              )}

              {pinnedCoords && (
                <div
                  className="cyber-mono"
                  style={{
                    fontSize: '10px',
                    color: pinnedPlaceInfo?.matchQuality === 'CITY_FALLBACK' ? '#fbbf24' : '#34d399',
                    marginTop: '4px',
                    lineHeight: 1.4
                  }}
                >
                  📌 Pinned: {pinnedCoords.lat.toFixed(4)}° N, {pinnedCoords.lng.toFixed(4)}° E
                  {pinnedPlaceInfo?.displayName ? ` • ${pinnedPlaceInfo.displayName}` : ''}
                  {pinnedPlaceInfo?.matchQuality === 'CITY_FALLBACK' ? ' (Approx city area — pick a suggestion above or click map to adjust)' : ''}
                </div>
              )}
              <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '4px' }}>
                Tip: Pick a live map suggestion, click 📌 Pin, or click directly anywhere on the map to place the exact pin.
              </div>
            </div>

            {/* Step 4: Approximate People Count */}
            <div>
              <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                <span>4. Approximate Needy People Found Here *</span>
                <span className="cyber-mono" style={{ color: Number(approxPeople) >= 100 ? '#f87171' : '#fbbf24' }}>
                  {Number(approxPeople) >= 100 ? '🔥 HIGH PRIORITY' : 'ACTIVE ZONE'}
                </span>
              </label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="number"
                  min="5"
                  max="5000"
                  required
                  value={approxPeople}
                  onChange={(e) => setApproxPeople(e.target.value)}
                  style={{ width: '110px', fontSize: '14px', fontWeight: 700 }}
                />
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>people approx.</span>
              </div>
              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '6px' }}>
                {[30, 50, 100, 150, 250].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setApproxPeople(preset)}
                    className="cyber-mono"
                    style={{
                      padding: '3px 8px',
                      borderRadius: '6px',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: Number(approxPeople) === preset ? '1px solid #f97316' : '1px solid #1e3252',
                      backgroundColor: Number(approxPeople) === preset ? 'rgba(249, 115, 22, 0.2)' : '#0b1426',
                      color: Number(approxPeople) === preset ? '#fdba74' : '#94a3b8'
                    }}
                  >
                    ~{preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 5: Volunteer Distribution Instructions */}
            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                Timing / Distribution Notes for Volunteers
              </label>
              <textarea
                rows="2"
                placeholder="e.g. Daily wage families arrive around 7:30 PM near Gate 2"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{ width: '100%', fontSize: '12px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              {editingId && (
                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                  Cancel Edit
                </Button>
              )}
              <Button type="submit" variant="primary" size="sm" icon={editingId ? Edit3 : Plus} style={{ flex: 1 }}>
                {editingId ? 'Save Hotspot Changes' : 'Mark Hotspot & Notify Volunteers'}
              </Button>
            </div>
          </form>
        </div>

        {/* Right: Hotspot Map + Marked Zones List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          <div className="cyber-panel" style={{ padding: '12px' }}>
            <div className="cyber-panel-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <span className="cyber-panel-title">
                  <Navigation size={14} style={{ color: '#f97316' }} />
                  City Need Hotspots Map ({visibleHotspots.length} Zones • ~{totalEstimatedPeople} Needy People)
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <input
                    type="text"
                    value={mapSearchInput}
                    onChange={(e) => setMapSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (mapSearchInput.trim()) {
                          setManualLocation(mapSearchInput.trim());
                          handleLocateManualPin(mapSearchInput.trim());
                        }
                      }
                    }}
                    placeholder={`Find spot in ${activeCityName || 'city'}...`}
                    style={{ fontSize: '11.5px', padding: '4px 8px', width: '180px' }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Search}
                    disabled={isLocating}
                    onClick={() => {
                      if (mapSearchInput.trim()) {
                        setManualLocation(mapSearchInput.trim());
                        handleLocateManualPin(mapSearchInput.trim());
                      }
                    }}
                    style={{ fontSize: '11px', padding: '4px 8px' }}
                  >
                    Find
                  </Button>
                </div>
                <select
                  value={filterCity}
                  onChange={(e) => setFilterCity(e.target.value)}
                  style={{ fontSize: '11.5px', padding: '4px 8px', width: 'auto' }}
                >
                  <option value="ALL">All Cities ({hotspots.length})</option>
                  {Array.from(new Set(hotspots.map(h => h.city).filter(Boolean))).map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <LeafletMapCanvas
              height="290px"
              center={mapCenter}
              zoom={pinnedCoords ? 15 : filterCity !== 'ALL' || activeCityName ? 13 : 7}
              fitBounds={visibleHotspots.length >= 2 && !pinnedCoords}
              focusKey={`hotspots-${filterCity}-${activeCityName}-${pinnedCoords?.lat || ''}-${pinnedCoords?.lng || ''}-${visibleHotspots.length}`}
              markers={mapMarkers}
              onMapClick={handleMapClickPin}
              darkTheme
            />
          </div>

          <div className="cyber-panel" style={{ padding: '12px' }}>
            <div className="cyber-panel-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
              <span className="cyber-panel-title">
                <Users size={14} style={{ color: '#fbbf24' }} />
                Active Need Hotspots Visible to Volunteers ({visibleHotspots.length})
              </span>
            </div>

            {/* Hotspot Quick Selector Dropdown with Edit & Delete */}
            {hotspots.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px',
                  marginBottom: '12px',
                  borderRadius: '10px',
                  backgroundColor: '#071020',
                  border: '1px solid #1e3252'
                }}
              >
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#94a3b8', marginBottom: '4px' }}>
                    Quick Select Hotspot (Edit / Remove)
                  </label>
                  <select
                    value={selectedHotspotId}
                    onChange={(e) => {
                      setSelectedHotspotId(e.target.value);
                      setConfirmDeleteId(null);
                      const chosen = hotspots.find(h => (h.id || h._id) === e.target.value);
                      if (chosen?.coordinates?.lat && chosen?.coordinates?.lng) {
                        setPinnedCoords(chosen.coordinates);
                        setPinnedPlaceInfo({ displayName: `${chosen.name} (${chosen.address})`, matchQuality: 'EXACT' });
                      }
                    }}
                    style={{ width: '100%', fontSize: '12px' }}
                  >
                    <option value="">-- Choose a marked hotspot from list --</option>
                    {hotspots.map(hs => {
                      const hsId = hs.id || hs._id;
                      const cnt = Number(hs.estimatedPeopleCount || hs.capacityMeals) || 50;
                      return (
                        <option key={hsId} value={hsId}>
                          🔥 {hs.name} — {hs.city || 'Maharashtra'} (~{cnt} people){hs.active === false ? ' [PAUSED]' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {(() => {
                  const chosen = hotspots.find(h => (h.id || h._id) === selectedHotspotId);
                  if (!chosen) return null;
                  const chosenId = chosen.id || chosen._id;
                  const chosenActive = chosen.active !== false;
                  const isConfirming = confirmDeleteId === `dropdown:${chosenId}`;
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '16px' }}>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={Edit3}
                        onClick={() => handleStartEdit(chosen)}
                        style={{ fontSize: '11px', padding: '5px 10px' }}
                      >
                        Edit Hotspot
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={chosenActive ? PauseCircle : PlayCircle}
                        onClick={() => onUpdateDestination && onUpdateDestination(chosenId, { active: !chosenActive })}
                        style={{ fontSize: '11px', padding: '5px 10px' }}
                      >
                        {chosenActive ? 'Pause' : 'Activate'}
                      </Button>
                      {!isConfirming ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          icon={Trash2}
                          onClick={() => setConfirmDeleteId(`dropdown:${chosenId}`)}
                          style={{
                            fontSize: '11px',
                            padding: '5px 10px',
                            color: '#f87171',
                            borderColor: 'rgba(239, 68, 68, 0.45)',
                            backgroundColor: 'rgba(239, 68, 68, 0.08)'
                          }}
                        >
                          Remove Hotspot
                        </Button>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            icon={Trash2}
                            onClick={() => {
                              if (onDeleteDestination) onDeleteDestination(chosenId);
                              if (editingId === chosenId) resetForm();
                              setSelectedHotspotId('');
                              setConfirmDeleteId(null);
                              setFeedback(`✓ Removed hotspot "${chosen.name}".`);
                              setTimeout(() => setFeedback(''), 5000);
                            }}
                            style={{
                              fontSize: '11px',
                              padding: '5px 10px',
                              backgroundColor: '#dc2626',
                              borderColor: '#ef4444',
                              color: '#ffffff'
                            }}
                          >
                            Confirm Delete
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            icon={X}
                            onClick={() => setConfirmDeleteId(null)}
                            style={{ fontSize: '11px', padding: '5px 8px' }}
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {visibleHotspots.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', borderRadius: '10px', border: '1px dashed #1e3252' }}>
                <p style={{ fontSize: '13px', fontWeight: 700, color: '#cbd5e1', margin: 0 }}>
                  No Need Hotspots marked yet
                </p>
                <p style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                  Select a city on the left and enter a location where poor families or street residents gather so volunteers can deliver rescued meals directly.
                </p>
              </div>
            ) : (
              <div className="admin-destinations-grid">
                {visibleHotspots.map((hs) => {
                  const id = hs.id || hs._id;
                  const isActive = hs.active !== false;
                  const count = Number(hs.estimatedPeopleCount || hs.capacityMeals) || 50;
                  const isMenuOpen = openMenuId === id;
                  const isConfirmingCard = confirmDeleteId === `card:${id}`;
                  return (
                    <div
                      key={id}
                      className="as-card as-card-elevated"
                      style={{
                        position: 'relative',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '7px',
                        opacity: isActive ? 1 : 0.65,
                        borderColor: count >= 100 && isActive ? 'rgba(249, 115, 22, 0.5)' : '#1e3252'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <h4 style={{ fontSize: '13.5px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
                            🔥 {hs.name}
                          </h4>
                          <span style={{ fontSize: '10.5px', color: '#fdba74', fontWeight: 600 }}>
                            {hs.city ? `${hs.city} • ` : ''}{hs.type}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', position: 'relative' }}>
                          <span
                            className="cyber-mono"
                            style={{
                              fontSize: '10px',
                              fontWeight: 800,
                              padding: '2px 7px',
                              borderRadius: '999px',
                              backgroundColor: isActive ? 'rgba(249, 115, 22, 0.2)' : 'rgba(100, 116, 139, 0.2)',
                              color: isActive ? '#fb923c' : '#94a3b8'
                            }}
                          >
                            ~{count} PEOPLE
                          </span>

                          {/* Per-card Dropdown Menu (Edit / Pause / Delete) */}
                          <button
                            type="button"
                            title="Hotspot Options (Edit / Delete)"
                            onClick={() => {
                              setOpenMenuId(isMenuOpen ? null : id);
                              setConfirmDeleteId(null);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              padding: '3px 6px',
                              borderRadius: '6px',
                              border: '1px solid #1e3252',
                              backgroundColor: isMenuOpen ? '#1e293b' : '#0b1426',
                              color: '#cbd5e1',
                              fontSize: '11px',
                              cursor: 'pointer'
                            }}
                          >
                            <MoreVertical size={13} />
                            <ChevronDown size={11} />
                          </button>

                          {isMenuOpen && (
                            <div
                              style={{
                                position: 'absolute',
                                top: '100%',
                                right: 0,
                                marginTop: '4px',
                                minWidth: '150px',
                                backgroundColor: '#0b1426',
                                border: '1px solid #334155',
                                borderRadius: '8px',
                                boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
                                zIndex: 30,
                                overflow: 'hidden'
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => handleStartEdit(hs)}
                                style={{
                                  width: '100%',
                                  padding: '8px 10px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '7px',
                                  fontSize: '11.5px',
                                  fontWeight: 600,
                                  color: '#e2e8f0',
                                  backgroundColor: 'transparent',
                                  border: 'none',
                                  borderBottom: '1px solid #1e293b',
                                  cursor: 'pointer',
                                  textAlign: 'left'
                                }}
                              >
                                <Edit3 size={13} style={{ color: '#38bdf8' }} />
                                <span>Edit Hotspot</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (onUpdateDestination) onUpdateDestination(id, { active: !isActive });
                                  setOpenMenuId(null);
                                }}
                                style={{
                                  width: '100%',
                                  padding: '8px 10px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '7px',
                                  fontSize: '11.5px',
                                  fontWeight: 600,
                                  color: '#e2e8f0',
                                  backgroundColor: 'transparent',
                                  border: 'none',
                                  borderBottom: '1px solid #1e293b',
                                  cursor: 'pointer',
                                  textAlign: 'left'
                                }}
                              >
                                {isActive ? <PauseCircle size={13} style={{ color: '#fbbf24' }} /> : <PlayCircle size={13} style={{ color: '#34d399' }} />}
                                <span>{isActive ? 'Pause Zone' : 'Activate Zone'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmDeleteId(`card:${id}`);
                                }}
                                style={{
                                  width: '100%',
                                  padding: '8px 10px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '7px',
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  color: '#f87171',
                                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                  border: 'none',
                                  cursor: 'pointer',
                                  textAlign: 'left'
                                }}
                              >
                                <Trash2 size={13} />
                                <span>Delete Hotspot</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <p style={{ fontSize: '11.5px', color: '#cbd5e1', margin: 0 }}>
                        <MapPin size={12} style={{ display: 'inline', verticalAlign: '-2px', color: '#f97316', marginRight: '4px' }} />
                        {hs.address}
                      </p>

                      {hs.notes && (
                        <p style={{ fontSize: '11px', color: '#94a3b8', margin: 0, fontStyle: 'italic' }}>
                          {hs.notes}
                        </p>
                      )}

                      <div style={{ display: 'flex', gap: '6px', paddingTop: '8px', borderTop: '1px solid #162642', marginTop: 'auto', flexWrap: 'wrap' }}>
                        <Button variant="outline" size="sm" icon={Edit3} onClick={() => handleStartEdit(hs)} style={{ flex: 1, fontSize: '11px', padding: '4px 8px' }}>
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          icon={isActive ? PauseCircle : PlayCircle}
                          onClick={() => onUpdateDestination && onUpdateDestination(id, { active: !isActive })}
                          style={{ fontSize: '11px', padding: '4px 8px' }}
                        >
                          {isActive ? 'Pause' : 'Activate'}
                        </Button>
                        {!isConfirmingCard ? (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Trash2}
                            onClick={() => {
                              setOpenMenuId(null);
                              setConfirmDeleteId(`card:${id}`);
                            }}
                            style={{ fontSize: '11px', padding: '4px 8px', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                          >
                            Remove
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              icon={Trash2}
                              onClick={() => {
                                if (onDeleteDestination) onDeleteDestination(id);
                                if (editingId === id) resetForm();
                                if (selectedHotspotId === id) setSelectedHotspotId('');
                                setConfirmDeleteId(null);
                                setFeedback(`✓ Removed hotspot "${hs.name}".`);
                                setTimeout(() => setFeedback(''), 5000);
                              }}
                              style={{
                                fontSize: '11px',
                                padding: '4px 8px',
                                backgroundColor: '#dc2626',
                                borderColor: '#ef4444',
                                color: '#ffffff'
                              }}
                            >
                              Confirm
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              icon={X}
                              onClick={() => setConfirmDeleteId(null)}
                              style={{ fontSize: '11px', padding: '4px 7px' }}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
