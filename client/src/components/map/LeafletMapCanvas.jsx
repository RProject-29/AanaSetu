import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_CENTER } from '../../utils/geoUtils';
import { GoogleLiveMapCanvas } from './GoogleLiveMapCanvas';

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const TILE_PROVIDERS = {
  GOOGLE_STREETS: {
    label: 'Google',
    url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Maps',
    darkFilter: false
  },
  GOOGLE_DARK: {
    label: 'Dark',
    url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Maps',
    darkFilter: true
  },
  GOOGLE_SATELLITE: {
    label: 'Satellite',
    url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Satellite',
    darkFilter: false
  },
  OSM: {
    label: 'OSM',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: [],
    attribution: '&copy; OpenStreetMap contributors',
    darkFilter: false
  }
};

export const LeafletMapCanvas = ({
  center = DEFAULT_CENTER,
  zoom = 7,
  height = '380px',
  markers = [],
  polylines = [],
  darkTheme = false,
  fitBounds = true,
  focusKey = '',
  onMapClick = null
}) => {
  const googleApiKey =
    (typeof window !== 'undefined' && window.localStorage.getItem('annasetu_google_maps_key')) ||
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
    '';

  const [googleFailed, setGoogleFailed] = useState(false);
  const [tileMode, setTileMode] = useState(darkTheme ? 'GOOGLE_STREETS' : 'GOOGLE_STREETS');
  const [gpsMarker, setGpsMarker] = useState(null);
  const lastCameraKeyRef = useRef('');
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (googleApiKey && !googleFailed) return;
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      attributionControl: true
    });

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    lastCameraKeyRef.current = '';

    map.on('click', (ev) => {
      if (typeof onMapClickRef.current === 'function' && ev?.latlng) {
        onMapClickRef.current({ lat: ev.latlng.lat, lng: ev.latlng.lng });
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
      lastCameraKeyRef.current = '';
    };
  }, [googleApiKey, googleFailed]);

  // Switch tile layer cleanly when tileMode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const provider = TILE_PROVIDERS[tileMode] || TILE_PROVIDERS.GOOGLE_STREETS;
    const layer = L.tileLayer(provider.url, {
      maxZoom: 20,
      subdomains: provider.subdomains,
      attribution: provider.attribution
    });
    layer.addTo(map);
    tileLayerRef.current = layer;

    const tilePane = map.getPane('tilePane');
    if (tilePane) {
      tilePane.style.filter = provider.darkFilter
        ? 'invert(92%) hue-rotate(180deg) brightness(94%) contrast(92%)'
        : 'none';
    }
  }, [tileMode, googleApiKey, googleFailed]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints = [];

    // Draw routes / corridors
    polylines.forEach((line) => {
      if (!Array.isArray(line.positions) || line.positions.length < 2) return;
      const poly = L.polyline(line.positions, {
        color: line.color || '#3b82f6',
        weight: line.weight || 4,
        opacity: line.opacity ?? 0.9,
        dashArray: line.dashed ? '8, 8' : undefined
      });
      if (line.tooltip) {
        poly.bindTooltip(escapeHtml(line.tooltip), { sticky: true });
      }
      poly.addTo(group);
      line.positions.forEach(pt => boundsPoints.push(pt));
    });

    const allMarkers = gpsMarker ? [...markers, gpsMarker] : markers;

    // Draw markers
    allMarkers.forEach((m) => {
      if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return;

      const badgeColor = m.color || '#3b82f6';
      const borderColor = m.selected ? '#ffffff' : 'rgba(255,255,255,0.9)';
      const size = m.size || 28;
      const pulseRing = m.pulse
        ? `<span style="position:absolute;inset:-5px;border-radius:50%;border:2px solid ${badgeColor};opacity:0.65;"></span>`
        : '';

      const icon = L.divIcon({
        className: 'annasetu-leaflet-pin',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
          <div style="position:relative;width:${size}px;height:${size}px;border-radius:50%;background:${badgeColor};border:2.5px solid ${borderColor};box-shadow:0 2px 8px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:${Math.max(10, Math.round(size * 0.45))}px;font-weight:800;">
            ${pulseRing}
            <span>${escapeHtml(m.symbol || '•')}</span>
          </div>
        `
      });

      const marker = L.marker([m.lat, m.lng], { icon });

      if (m.label || m.sublabel) {
        const popupHtml = `
          <div style="min-width:150px;font-family:system-ui,sans-serif;">
            <strong style="font-size:12.5px;color:#0f172a;display:block;">${escapeHtml(m.label || '')}</strong>
            ${m.sublabel ? `<span style="font-size:11px;color:#475569;display:block;margin-top:2px;">${escapeHtml(m.sublabel)}</span>` : ''}
          </div>
        `;
        marker.bindPopup(popupHtml);
        marker.bindTooltip(escapeHtml(m.label || ''), { direction: 'top', offset: [0, -10] });
      }

      if (typeof m.onClick === 'function') {
        marker.on('click', () => m.onClick(m));
      }

      marker.addTo(group);
      boundsPoints.push([m.lat, m.lng]);
    });

    const centerLat = Array.isArray(center) ? center[0] : null;
    const centerLng = Array.isArray(center) ? center[1] : null;
    const firstPt = boundsPoints[0];
    const lastPt = boundsPoints[boundsPoints.length - 1];
    const cameraKey = fitBounds
      ? `fit:${focusKey}:${boundsPoints.length}:${firstPt?.[0]?.toFixed(3)}:${lastPt?.[0]?.toFixed(3)}`
      : `city:${focusKey}:${centerLat}:${centerLng}:${zoom}`;

    if (cameraKey !== lastCameraKeyRef.current) {
      lastCameraKeyRef.current = cameraKey;
      map.invalidateSize();
      if (fitBounds && boundsPoints.length >= 2) {
        map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 14 });
      } else if (fitBounds && boundsPoints.length === 1) {
        map.setView(boundsPoints[0], Math.max(zoom, 14));
      } else if (typeof centerLat === 'number' && typeof centerLng === 'number') {
        map.setView([centerLat, centerLng], zoom);
      }
    }

    setTimeout(() => {
      map.invalidateSize();
    }, 80);
  }, [markers, polylines, gpsMarker, fitBounds, zoom, center, focusKey]);

  const handleCenterMyGps = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setGpsMarker({
          id: 'my-device-gps',
          lat,
          lng,
          color: '#2563eb',
          symbol: '📍',
          size: 30,
          pulse: true,
          label: 'Your Live Device GPS',
          sublabel: `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`
        });
        if (mapRef.current) {
          mapRef.current.setView([lat, lng], 14);
        }
      },
      () => {
        if (mapRef.current) {
          mapRef.current.setView(DEFAULT_CENTER, 7);
        }
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  // Use Official Google Maps JS SDK + Live Traffic Layer automatically if API key is configured
  if (googleApiKey && !googleFailed) {
    return (
      <GoogleLiveMapCanvas
        apiKey={googleApiKey}
        center={center}
        zoom={zoom}
        height={height}
        markers={markers}
        polylines={polylines}
        darkTheme={darkTheme}
        fitBounds={fitBounds}
        focusKey={focusKey}
        onFallback={() => setGoogleFailed(true)}
      />
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height, borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: darkTheme ? '#0f172a' : '#e2e8f0',
          zIndex: 1,
          cursor: onMapClick ? 'crosshair' : 'grab'
        }}
      />

      {/* Map Layer & Live GPS Controls */}
      <div
        style={{
          position: 'absolute',
          top: '10px',
          left: '52px',
          maxWidth: 'calc(100% - 62px)',
          zIndex: 450,
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'nowrap',
          overflowX: 'auto',
          scrollbarWidth: 'none',
          gap: '3px',
          backgroundColor: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(6px)',
          padding: '3px',
          borderRadius: '6px',
          border: '1px solid rgba(255, 255, 255, 0.16)'
        }}
      >
        {Object.entries(TILE_PROVIDERS).map(([key, cfg]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTileMode(key)}
            style={{
              fontSize: '10px',
              fontWeight: 700,
              padding: '3px 6px',
              borderRadius: '4px',
              border: 'none',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              backgroundColor: tileMode === key ? '#38bdf8' : 'transparent',
              color: tileMode === key ? '#0b1120' : '#cbd5e1'
            }}
          >
            {cfg.label}
          </button>
        ))}

        <button
          type="button"
          onClick={handleCenterMyGps}
          title="Center map on your live device GPS"
          style={{
            fontSize: '10px',
            fontWeight: 700,
            padding: '3px 6px',
            borderRadius: '4px',
            border: '1px solid rgba(34, 197, 94, 0.4)',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            backgroundColor: 'rgba(34, 197, 94, 0.18)',
            color: '#4ade80',
            marginLeft: '2px'
          }}
        >
          📍 My GPS
        </button>
      </div>
    </div>
  );
};
