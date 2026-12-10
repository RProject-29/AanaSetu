import React, { useMemo, useState } from 'react';
import {
  MAHARASHTRA_CITIES,
  MAHARASHTRA_CITY_DIRECTORY
} from '../../constants/maharashtraCities';
import { MapPin, Navigation, Plus, X, Edit3, Check } from 'lucide-react';

const CITY_LIST = MAHARASHTRA_CITIES.filter(c => c.id !== 'ALL');

const parseInitialSelection = (initialRoute = '', initialAreas = []) => {
  const rawRoute = (initialRoute || '').trim();
  const colonIdx = rawRoute.indexOf(':');
  let guessedCity = 'Pune';
  let routeBody = rawRoute;

  if (colonIdx > 0) {
    const prefix = rawRoute.slice(0, colonIdx).trim();
    const matchedCity = CITY_LIST.find(
      c => c.id.toLowerCase() === prefix.toLowerCase() || c.name.toLowerCase() === prefix.toLowerCase()
    );
    if (matchedCity) {
      guessedCity = matchedCity.id;
      routeBody = rawRoute.slice(colonIdx + 1).trim();
    } else if (prefix && prefix.toLowerCase() !== 'custom maharashtra city / area route') {
      guessedCity = 'OTHER';
      routeBody = rawRoute.slice(colonIdx + 1).trim();
      return {
        citySelect: 'OTHER',
        customCity: prefix,
        routeMode: 'custom',
        selectedPresetRoute: '',
        customRoute: routeBody,
        areas: initialAreas?.length ? initialAreas : [prefix]
      };
    }
  } else if (initialAreas?.length) {
    const matchedAreaCity = CITY_LIST.find(c => initialAreas.includes(c.id));
    if (matchedAreaCity) guessedCity = matchedAreaCity.id;
  }

  const dir = MAHARASHTRA_CITY_DIRECTORY[guessedCity];
  const presets = dir?.majorRoutes || [];
  const isPreset = routeBody && presets.includes(routeBody);

  return {
    citySelect: guessedCity,
    customCity: '',
    routeMode: presets.length === 0 || (routeBody && !isPreset) ? 'custom' : 'preset',
    selectedPresetRoute: isPreset ? routeBody : (presets[0] || ''),
    customRoute: !isPreset && routeBody && !routeBody.toLowerCase().includes('custom') ? routeBody : '',
    areas: initialAreas?.length
      ? initialAreas
      : (presets[0] ? presets[0].split(/➔|->/).map(s => s.trim()).filter(Boolean) : [])
  };
};

export const CityRouteSelector = ({
  initialRoute = '',
  initialServiceAreas = [],
  onChange
}) => {
  const parsed = useMemo(
    () => parseInitialSelection(initialRoute, initialServiceAreas),
    // Initialize once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [citySelect, setCitySelect] = useState(parsed.citySelect);
  const [customCity, setCustomCity] = useState(parsed.customCity);
  const [routeMode, setRouteMode] = useState(parsed.routeMode); // 'preset' | 'custom'
  const [selectedPresetRoute, setSelectedPresetRoute] = useState(parsed.selectedPresetRoute);
  const [customRoute, setCustomRoute] = useState(parsed.customRoute);
  const [selectedAreas, setSelectedAreas] = useState(parsed.areas);
  const [areaDraft, setAreaDraft] = useState('');

  const activeCityName = citySelect === 'OTHER' ? (customCity.trim() || 'Maharashtra') : citySelect;
  const cityDir = MAHARASHTRA_CITY_DIRECTORY[citySelect] || { majorRoutes: [], commonAreas: [] };

  const emitChange = (next = {}) => {
    if (!onChange) return;
    const nCitySel = next.citySelect ?? citySelect;
    const nCustomCity = next.customCity ?? customCity;
    const nMode = next.routeMode ?? routeMode;
    const nPreset = next.selectedPresetRoute ?? selectedPresetRoute;
    const nCustomRoute = next.customRoute ?? customRoute;
    const nAreas = next.selectedAreas ?? selectedAreas;

    const resolvedCity = nCitySel === 'OTHER' ? (nCustomCity.trim() || 'Maharashtra') : nCitySel;
    const resolvedRouteBody = nMode === 'custom'
      ? (nCustomRoute.trim() || `${nAreas.slice(0, 3).join(' ➔ ') || 'Local Area Corridor'}`)
      : (nPreset || 'Local Area Corridor');

    const uniqueAreas = Array.from(new Set([resolvedCity, ...nAreas].filter(Boolean)));
    onChange({
      city: resolvedCity,
      preferableRoute: `${resolvedCity}: ${resolvedRouteBody}`,
      serviceAreas: uniqueAreas
    });
  };

  const handleCityChange = (newCityId) => {
    setCitySelect(newCityId);
    if (newCityId === 'OTHER') {
      setRouteMode('custom');
      setSelectedPresetRoute('');
      emitChange({
        citySelect: 'OTHER',
        routeMode: 'custom',
        selectedPresetRoute: ''
      });
      return;
    }

    const nextDir = MAHARASHTRA_CITY_DIRECTORY[newCityId] || { majorRoutes: [], commonAreas: [] };
    const firstRoute = nextDir.majorRoutes[0] || '';
    const defaultAreas = firstRoute
      ? firstRoute.split(/➔|->/).map(s => s.trim().replace(/\s*\([^)]*\)$/, '')).filter(Boolean)
      : nextDir.commonAreas.slice(0, 3);

    setRouteMode(nextDir.majorRoutes.length > 0 ? 'preset' : 'custom');
    setSelectedPresetRoute(firstRoute);
    setSelectedAreas(defaultAreas);
    emitChange({
      citySelect: newCityId,
      routeMode: nextDir.majorRoutes.length > 0 ? 'preset' : 'custom',
      selectedPresetRoute: firstRoute,
      selectedAreas: defaultAreas
    });
  };

  const handlePresetRouteChange = (routeVal) => {
    if (routeVal === '__CUSTOM__') {
      setRouteMode('custom');
      emitChange({ routeMode: 'custom' });
      return;
    }
    setRouteMode('preset');
    setSelectedPresetRoute(routeVal);
    const routeStops = routeVal
      .split(/➔|->/)
      .map(s => s.trim().replace(/\s*\([^)]*\)$/, ''))
      .filter(Boolean);
    const mergedAreas = Array.from(new Set([...routeStops, ...selectedAreas.filter(a => cityDir.commonAreas.includes(a))]));
    const nextAreas = mergedAreas.length ? mergedAreas : routeStops;
    setSelectedAreas(nextAreas);
    emitChange({
      routeMode: 'preset',
      selectedPresetRoute: routeVal,
      selectedAreas: nextAreas
    });
  };

  const toggleArea = (area) => {
    const exists = selectedAreas.some(a => a.toLowerCase() === area.toLowerCase());
    const nextAreas = exists
      ? selectedAreas.filter(a => a.toLowerCase() !== area.toLowerCase())
      : [...selectedAreas, area];
    setSelectedAreas(nextAreas);
    emitChange({ selectedAreas: nextAreas });
  };

  const handleAddCustomArea = () => {
    const tokens = areaDraft
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (!tokens.length) return;

    const nextAreas = Array.from(new Set([...selectedAreas, ...tokens]));
    setSelectedAreas(nextAreas);
    setAreaDraft('');
    emitChange({ selectedAreas: nextAreas });
  };

  const customOnlyAreas = selectedAreas.filter(
    a =>
      a.toLowerCase() !== activeCityName.toLowerCase() &&
      !cityDir.commonAreas.some(ca => ca.toLowerCase() === a.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* 1. City Selection */}
      <div>
        <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
          Select Your City (Maharashtra) *
        </label>
        <select
          value={citySelect}
          onChange={(e) => handleCityChange(e.target.value)}
        >
          {CITY_LIST.map(city => (
            <option key={city.id} value={city.id}>
              {city.name}
            </option>
          ))}
          <option value="OTHER">+ Other Maharashtra City / Town (Type Manually)</option>
        </select>

        {citySelect === 'OTHER' && (
          <input
            type="text"
            required
            value={customCity}
            onChange={(e) => {
              const val = e.target.value;
              setCustomCity(val);
              emitChange({ customCity: val });
            }}
            placeholder="Type your Maharashtra city or town (e.g. Sangli, Latur, Satara)"
            style={{ marginTop: '8px' }}
          />
        )}
      </div>

      {/* 2. Major Routes of Selected City OR Custom Defined Route */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '12px', fontWeight: 700, margin: 0 }}>
            Preferable Route in {activeCityName} *
          </label>

          {cityDir.majorRoutes.length > 0 && (
            <div
              style={{
                display: 'inline-flex',
                backgroundColor: 'var(--bg-surface-elevated)',
                padding: '2px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-default)'
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setRouteMode('preset');
                  const fallback = selectedPresetRoute || cityDir.majorRoutes[0] || '';
                  setSelectedPresetRoute(fallback);
                  emitChange({ routeMode: 'preset', selectedPresetRoute: fallback });
                }}
                style={{
                  padding: '3px 8px',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  borderRadius: '6px',
                  backgroundColor: routeMode === 'preset' ? '#FFFFFF' : 'transparent',
                  color: routeMode === 'preset' ? 'var(--brand-700)' : 'var(--text-secondary)',
                  boxShadow: routeMode === 'preset' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer'
                }}
              >
                Major Routes ({cityDir.majorRoutes.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setRouteMode('custom');
                  emitChange({ routeMode: 'custom' });
                }}
                style={{
                  padding: '3px 8px',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  borderRadius: '6px',
                  backgroundColor: routeMode === 'custom' ? '#FFFFFF' : 'transparent',
                  color: routeMode === 'custom' ? 'var(--brand-700)' : 'var(--text-secondary)',
                  boxShadow: routeMode === 'custom' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <Edit3 size={10} /> Define Own
              </button>
            </div>
          )}
        </div>

        {routeMode === 'preset' && cityDir.majorRoutes.length > 0 ? (
          <select
            value={selectedPresetRoute}
            onChange={(e) => handlePresetRouteChange(e.target.value)}
          >
            {cityDir.majorRoutes.map(r => (
              <option key={r} value={r}>
                {activeCityName}: {r}
              </option>
            ))}
            <option value="__CUSTOM__">+ Define Different / Custom Route...</option>
          </select>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <input
              type="text"
              required
              value={customRoute}
              onChange={(e) => {
                const val = e.target.value;
                setCustomRoute(val);
                emitChange({ routeMode: 'custom', customRoute: val });
              }}
              placeholder={`e.g. ${activeCityName} Station ➔ Main Chowk ➔ Civil Hospital`}
            />
            <span style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
              Enter your daily commute or pickup-to-delivery path (use arrows or commas between areas).
            </span>
          </div>
        )}
      </div>

      {/* 3. Common Areas in Selected City + Manual Area Input */}
      <div
        style={{
          padding: '10px 12px',
          backgroundColor: 'var(--bg-surface-elevated)',
          border: '1px solid var(--border-default)',
          borderRadius: 'var(--radius-md)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
          <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <MapPin size={13} style={{ color: 'var(--brand-600)' }} />
            Common & Available Areas in {activeCityName}
          </span>
          <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--brand-700)' }}>
            {selectedAreas.filter(a => a !== activeCityName).length} selected
          </span>
        </div>

        {cityDir.commonAreas.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {cityDir.commonAreas.map((area) => {
              const isSelected = selectedAreas.some(a => a.toLowerCase() === area.toLowerCase());
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => toggleArea(area)}
                  style={{
                    padding: '4px 9px',
                    fontSize: '11px',
                    fontWeight: isSelected ? 700 : 600,
                    borderRadius: '999px',
                    border: isSelected ? '1px solid var(--brand-500)' : '1px solid var(--border-default)',
                    backgroundColor: isSelected ? 'var(--brand-100)' : '#FFFFFF',
                    color: isSelected ? 'var(--brand-700)' : 'var(--text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: 'pointer'
                  }}
                >
                  {isSelected && <Check size={11} />}
                  <span>{area}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Custom typed area chips */}
        {customOnlyAreas.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {customOnlyAreas.map((area) => (
              <span
                key={area}
                style={{
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: 700,
                  borderRadius: '999px',
                  backgroundColor: 'var(--status-success-bg)',
                  border: '1px solid var(--status-success-border)',
                  color: 'var(--status-success-text)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <span>{area}</span>
                <button
                  type="button"
                  onClick={() => toggleArea(area)}
                  aria-label={`Remove ${area}`}
                  style={{ color: 'inherit', display: 'inline-flex', padding: 0, cursor: 'pointer' }}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Manual area input */}
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <input
            type="text"
            value={areaDraft}
            onChange={(e) => setAreaDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomArea();
              }
            }}
            placeholder={`Type custom area in ${activeCityName} (e.g. Station Chowk)`}
            style={{ fontSize: '12px', padding: '7px 10px', flex: 1 }}
          />
          <button
            type="button"
            onClick={handleAddCustomArea}
            style={{
              padding: '7px 11px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--brand-500)',
              color: '#FFFFFF',
              fontSize: '11.5px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              flexShrink: 0,
              cursor: 'pointer'
            }}
          >
            <Plus size={13} /> Add
          </button>
        </div>

        <span style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Navigation size={11} style={{ color: 'var(--brand-600)', flexShrink: 0 }} />
          <span>
            Active Route Saved: <strong>{activeCityName}: {routeMode === 'custom' ? (customRoute.trim() || 'Custom Area Corridor') : selectedPresetRoute}</strong>
          </span>
        </span>
      </div>
    </div>
  );
};
