import React, { useEffect, useRef, useState } from 'react';
import { DEFAULT_CENTER } from '../../utils/geoUtils';

const DARK_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#334155' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#475569' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f172a' }] }
];

let googleMapsLoaderPromise = null;

const loadGoogleMapsScript = (apiKey) => {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (googleMapsLoaderPromise) return googleMapsLoaderPromise;

  googleMapsLoaderPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error('Google Maps failed to initialize'));
    };
    script.onerror = () => reject(new Error('Failed to load Google Maps JS SDK'));
    document.head.appendChild(script);
  });

  return googleMapsLoaderPromise;
};

export const GoogleLiveMapCanvas = ({
  apiKey,
  center = DEFAULT_CENTER,
  zoom = 7,
  height = '380px',
  markers = [],
  polylines = [],
  darkTheme = false,
  fitBounds = true,
  focusKey = '',
  onFallback
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const overlaysRef = useRef([]);
  const [showTraffic, setShowTraffic] = useState(true);
  const trafficLayerRef = useRef(null);
  const lastCameraKeyRef = useRef('');
  const [sdkReady, setSdkReady] = useState(false);

  useEffect(() => {
    let active = true;
    loadGoogleMapsScript(apiKey)
      .then((gmaps) => {
        if (!active || !containerRef.current || mapRef.current) return;
        const map = new gmaps.Map(containerRef.current, {
          center: { lat: center[0], lng: center[1] },
          zoom,
          styles: darkTheme ? DARK_MAP_STYLES : undefined,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: true
        });
        const trafficLayer = new gmaps.TrafficLayer();
        if (showTraffic) trafficLayer.setMap(map);
        trafficLayerRef.current = trafficLayer;
        mapRef.current = map;
        setSdkReady(true);
      })
      .catch(() => {
        if (active && onFallback) onFallback();
      });

    return () => {
      active = false;
    };
  }, [apiKey]);

  useEffect(() => {
    if (!mapRef.current || !trafficLayerRef.current) return;
    trafficLayerRef.current.setMap(showTraffic ? mapRef.current : null);
  }, [showTraffic]);

  useEffect(() => {
    const gmaps = window.google?.maps;
    const map = mapRef.current;
    if (!sdkReady || !gmaps || !map) return;

    overlaysRef.current.forEach((item) => item.setMap(null));
    overlaysRef.current = [];

    const bounds = new gmaps.LatLngBounds();
    let pointCount = 0;

    polylines.forEach((line) => {
      if (!Array.isArray(line.positions) || line.positions.length < 2) return;
      const path = line.positions.map(([lat, lng]) => {
        bounds.extend({ lat, lng });
        pointCount += 1;
        return { lat, lng };
      });
      const poly = new gmaps.Polyline({
        path,
        strokeColor: line.color || '#3b82f6',
        strokeOpacity: line.opacity ?? 0.9,
        strokeWeight: line.weight || 4,
        map
      });
      overlaysRef.current.push(poly);
    });

    const infoWindow = new gmaps.InfoWindow();

    markers.forEach((m) => {
      if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return;
      const pos = { lat: m.lat, lng: m.lng };
      bounds.extend(pos);
      pointCount += 1;

      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: m.label || '',
        label: m.symbol ? { text: m.symbol, color: '#ffffff', fontSize: '12px' } : undefined,
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: (m.size || 28) / 2.2,
          fillColor: m.color || '#3b82f6',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2
        }
      });

      marker.addListener('click', () => {
        if (m.label || m.sublabel) {
          infoWindow.setContent(
            `<div style="color:#0f172a;font-family:system-ui,sans-serif;"><strong>${m.label || ''}</strong>${m.sublabel ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${m.sublabel}</div>` : ''}</div>`
          );
          infoWindow.open(map, marker);
        }
        if (typeof m.onClick === 'function') m.onClick(m);
      });

      overlaysRef.current.push(marker);
    });

    const centerLat = Array.isArray(center) ? center[0] : null;
    const centerLng = Array.isArray(center) ? center[1] : null;
    const cameraKey = fitBounds
      ? `fit:${focusKey}:${pointCount}`
      : `city:${focusKey}:${centerLat}:${centerLng}:${zoom}`;

    if (cameraKey !== lastCameraKeyRef.current) {
      lastCameraKeyRef.current = cameraKey;
      if (fitBounds && pointCount >= 2) {
        map.fitBounds(bounds, 40);
      } else if (fitBounds && pointCount === 1) {
        map.setCenter(bounds.getCenter());
        map.setZoom(Math.max(zoom, 13));
      } else if (typeof centerLat === 'number' && typeof centerLng === 'number') {
        map.setCenter({ lat: centerLat, lng: centerLng });
        map.setZoom(zoom);
      }
    }
  }, [sdkReady, markers, polylines, fitBounds, zoom, center, focusKey]);

  return (
    <div style={{ position: 'relative', width: '100%', height, borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      <button
        type="button"
        onClick={() => setShowTraffic(prev => !prev)}
        style={{
          position: 'absolute',
          top: '10px',
          right: '60px',
          zIndex: 10,
          fontSize: '11px',
          fontWeight: 700,
          padding: '5px 10px',
          borderRadius: '6px',
          border: '1px solid rgba(255,255,255,0.25)',
          backgroundColor: showTraffic ? '#10b981' : 'rgba(15, 23, 42, 0.85)',
          color: '#ffffff',
          cursor: 'pointer'
        }}
      >
        {showTraffic ? '🚦 Google Traffic ON' : 'Google Traffic OFF'}
      </button>
    </div>
  );
};
