import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/common/Button';
import { LeafletMapCanvas } from '../../components/map/LeafletMapCanvas';
import { MAHARASHTRA_CITIES, MAHARASHTRA_CENTER } from '../../constants/maharashtraCities';
import { mapService } from '../../services/mapService';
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
  Navigation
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
  const [isLocating, setIsLocating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [geocodedMap, setGeocodedMap] = useState({});

  const activeCityName = cityChoice === '__CUSTOM__' ? customCity.trim() : cityChoice;

  useEffect(() => {
    let active = true;
    const resolveAll = async () => {
      const next = {};
      for (let i = 0; i < hotspots.length; i++) {
        const hs = hotspots[i];
        const query = hs.city && !(hs.address || '').toLowerCase().includes(hs.city.toLowerCase())
          ? `${hs.address}, ${hs.city}, Maharashtra`
          : hs.address || hs.name;
        const coords = await mapService.resolveAddressCoords(query, hs.coordinates, i + 1);
        next[hs.id || hs._id] = coords;
      }
      if (active) setGeocodedMap(next);
    };
    resolveAll();
    return () => {
      active = false;
    };
  }, [hotspots]);

  const handleLocateManualPin = async () => {
    const queryParts = [manualLocation.trim(), activeCityName, 'India'].filter(Boolean);
    if (queryParts.length < 2 && !manualLocation.trim()) return;
    setIsLocating(true);
    try {
      const [lat, lng] = await mapService.resolveAddressCoords(queryParts.join(', '), null, 1);
      setPinnedCoords({ lat, lng });
    } finally {
      setIsLocating(false);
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
  };

  const handleSaveHotspot = async (e) => {
    e.preventDefault();
    if (!spotName.trim() || !manualLocation.trim() || !activeCityName) return;

    let coords = pinnedCoords;
    if (!coords) {
      const q = manualLocation.toLowerCase().includes(activeCityName.toLowerCase())
        ? `${manualLocation.trim()}, India`
        : `${manualLocation.trim()}, ${activeCityName}, India`;
      const [lat, lng] = await mapService.resolveAddressCoords(q, null, 1);
      coords = { lat, lng };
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
      setFeedback(`✓ Updated hotspot "${payload.name}" in ${activeCityName} (~${payload.estimatedPeopleCount} people).`);
    } else if (onAddDestination) {
      onAddDestination(payload);
      setFeedback(`✓ Marked hotspot "${payload.name}" in ${activeCityName} (~${payload.estimatedPeopleCount} needy people) and notified active volunteers!`);
    }

    resetForm();
    setTimeout(() => setFeedback(''), 6000);
  };

  const handleStartEdit = (hs) => {
    const id = hs.id || hs._id;
    setEditingId(id);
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
    setPinnedCoords(hs.coordinates || null);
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
        <div className="cyber-panel" style={{ padding: '14px' }}>
          <div className="cyber-panel-header">
            <span className="cyber-panel-title">
              <Flame size={15} style={{ color: '#f97316' }} />
              {editingId ? 'Edit Need Hotspot Zone' : 'Mark New Need Hotspot'}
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

            {/* Step 3: Manual Address Entry + Pin Locator */}
            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                3. Exact Manual Location / Landmark *
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  required
                  placeholder={`Street, chowk, or landmark in ${activeCityName || 'city'}...`}
                  value={manualLocation}
                  onChange={(e) => {
                    setManualLocation(e.target.value);
                    setPinnedCoords(null);
                  }}
                  style={{ flex: 1, fontSize: '12.5px', minWidth: 0 }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleLocateManualPin}
                  disabled={isLocating}
                  style={{ whiteSpace: 'nowrap', fontSize: '11px' }}
                >
                  {isLocating ? 'Locating...' : '📌 Pin'}
                </Button>
              </div>
              {pinnedCoords && (
                <div className="cyber-mono" style={{ fontSize: '10px', color: '#34d399', marginTop: '4px' }}>
                  📌 Hotspot Pinned: {pinnedCoords.lat.toFixed(4)}° N, {pinnedCoords.lng.toFixed(4)}° E
                </div>
              )}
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

            <LeafletMapCanvas
              height="290px"
              center={mapCenter}
              zoom={pinnedCoords || filterCity !== 'ALL' || activeCityName ? 13 : 7}
              fitBounds={visibleHotspots.length >= 2}
              focusKey={`hotspots-${filterCity}-${activeCityName}-${pinnedCoords?.lat || ''}-${visibleHotspots.length}`}
              markers={mapMarkers}
              darkTheme
            />
          </div>

          <div className="cyber-panel" style={{ padding: '12px' }}>
            <div className="cyber-panel-header">
              <span className="cyber-panel-title">
                <Users size={14} style={{ color: '#fbbf24' }} />
                Active Need Hotspots Visible to Volunteers ({visibleHotspots.length})
              </span>
            </div>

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
                  return (
                    <div
                      key={id}
                      className="as-card as-card-elevated"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '7px',
                        opacity: isActive ? 1 : 0.65,
                        borderColor: count >= 100 && isActive ? 'rgba(249, 115, 22, 0.5)' : '#1e3252'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                        <div>
                          <h4 style={{ fontSize: '13.5px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
                            🔥 {hs.name}
                          </h4>
                          <span style={{ fontSize: '10.5px', color: '#fdba74', fontWeight: 600 }}>
                            {hs.city ? `${hs.city} • ` : ''}{hs.type}
                          </span>
                        </div>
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

                      <div style={{ display: 'flex', gap: '6px', paddingTop: '8px', borderTop: '1px solid #162642', marginTop: 'auto' }}>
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
                        <Button
                          variant="outline"
                          size="sm"
                          icon={Trash2}
                          onClick={() => {
                            if (window.confirm(`Remove hotspot "${hs.name}"?`) && onDeleteDestination) {
                              onDeleteDestination(id);
                            }
                          }}
                          style={{ fontSize: '11px', padding: '4px 8px', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.35)' }}
                        />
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
