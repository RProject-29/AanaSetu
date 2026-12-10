import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveLocationCoords,
  buildGoogleMapsNavUrl,
  haversineDistanceKm,
  parseVolunteerRouteStops,
  DEFAULT_CENTER
} from '../src/utils/geoUtils.js';

describe('geoUtils Maharashtra coordinate and navigation helpers', () => {
  test('resolveLocationCoords extracts explicit GPS coordinates from text', () => {
    const [lat, lng] = resolveLocationCoords('Live GPS: 18.5204° N, 73.8567° E');
    assert.equal(lat, 18.5204);
    assert.equal(lng, 73.8567);
  });

  test('resolveLocationCoords matches Maharashtra cities and landmarks', () => {
    const [puneLat, puneLng] = resolveLocationCoords('FC Road, Shivajinagar, Pune, Maharashtra', null, 2);
    assert.ok(Math.abs(puneLat - 18.5204) < 0.01);
    assert.ok(Math.abs(puneLng - 73.8567) < 0.01);

    const [dhuleLat, dhuleLng] = resolveLocationCoords('Agra Road, Deopur, Dhule', null, 2);
    assert.ok(Math.abs(dhuleLat - 20.9042) < 0.01);
    assert.ok(Math.abs(dhuleLng - 74.7749) < 0.01);
  });

  test('resolveLocationCoords falls back near Maharashtra center for unknown addresses', () => {
    const [lat, lng] = resolveLocationCoords('Unknown Rural Road', null, 2);
    assert.ok(Math.abs(lat - DEFAULT_CENTER[0]) < 0.05);
    assert.ok(Math.abs(lng - DEFAULT_CENTER[1]) < 0.05);
  });

  test('buildGoogleMapsNavUrl formats coordinates and addresses properly', () => {
    assert.equal(
      buildGoogleMapsNavUrl('Ignored', [18.5204, 73.8567]),
      'https://www.google.com/maps/dir/?api=1&destination=18.5204,73.8567'
    );
    assert.equal(
      buildGoogleMapsNavUrl('Pune, Maharashtra'),
      'https://www.google.com/maps/dir/?api=1&destination=Pune%2C%20Maharashtra'
    );
  });

  test('haversineDistanceKm computes realistic Maharashtra inter-city distance', () => {
    const dist = haversineDistanceKm(20.9042, 74.7749, 21.0077, 75.5626); // Dhule to Jalgaon
    assert.ok(dist > 75 && dist < 95);
    assert.equal(haversineDistanceKm(21.0, 75.5, 21.0, 75.5), 0);
  });

  test('parseVolunteerRouteStops extracts city and clean stops', () => {
    const parsed = parseVolunteerRouteStops('Jalgaon: Akashwani Chowk ➔ Ajanta Chaufuli ➔ MIDC', ['Jalgaon', 'Mehrun']);
    assert.equal(parsed.city, 'Jalgaon');
    assert.deepEqual(parsed.stops, ['Akashwani Chowk', 'Ajanta Chaufuli', 'MIDC', 'Mehrun']);
  });
});
