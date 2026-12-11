import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolate FileDB & disable auto-listen before importing server modules
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'annasetu-test-'));
process.env.NODE_ENV = 'test';
process.env.FILE_DB_PATH = path.join(tempDir, 'store.json');
process.env.JWT_SECRET = 'test_jwt_secret_key';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'admin123';

const { fileDb } = await import('../src/data/fileDb.js');
const { hashPassword, comparePassword, sanitizeUser, signToken, verifyToken, isBcryptHash } = await import('../src/utils/authUtils.js');
const { expireOverdueDonations } = await import('../src/jobs/expiryWatcher.js');
const { httpServer } = await import('../src/server.js');

describe('AnnaSetu Backend Security, API & Expiry Engine', () => {
  let baseUrl = '';

  before(async () => {
    fileDb.init();
    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => httpServer.close(resolve));
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  test('authUtils hashes passwords, strips password field, and signs/verifies JWT', async () => {
    const hashed = await hashPassword('secret123');
    assert.equal(isBcryptHash(hashed), true);
    assert.equal(await comparePassword('secret123', hashed), true);
    assert.equal(await comparePassword('wrong', hashed), false);

    const clean = sanitizeUser({ id: 'u1', name: 'Test', password: hashed, role: 'DONOR' });
    assert.equal(clean.password, undefined);

    const token = signToken(clean);
    const decoded = verifyToken(token);
    assert.equal(decoded.sub, 'u1');
    assert.equal(decoded.role, 'DONOR');
  });

  test('GET /api/health returns ONLINE and GET /api/volunteers strips passwords', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ONLINE');
    assert.equal(health.databaseMode, 'FILE_DB');

    const volRes = await fetch(`${baseUrl}/api/volunteers`);
    assert.equal(volRes.status, 200);
    const vols = await volRes.json();
    assert.ok(Array.isArray(vols));
    vols.forEach((v) => assert.equal(v.password, undefined));
  });

  test('Donor registration, login, password verification, and donation RBAC flow', async () => {
    // Unauthenticated donation creation must fail
    const unauthRes = await fetch(`${baseUrl}/api/donations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodDescription: 'Rice & Dal',
        quantityMeals: 40,
        pickupAddress: 'Indiranagar',
        donorName: 'Test Donor',
        donorPhone: '+91 90000 00001'
      })
    });
    assert.equal(unauthRes.status, 401);

    // Register new donor
    const regRes = await fetch(`${baseUrl}/api/auth/register-donor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Annadata',
        phone: '+91 90000 00002',
        email: 'test.donor@example.com',
        password: 'mypassword'
      })
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.ok(regData.token);
    assert.equal(regData.donor.password, undefined);

    // Verify password endpoint
    const verifyRes = await fetch(`${baseUrl}/api/auth/verify-donor-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`
      },
      body: JSON.stringify({ password: 'mypassword' })
    });
    assert.equal(verifyRes.status, 200);
    assert.equal((await verifyRes.json()).valid, true);

    // Create donation with donor JWT
    const createRes = await fetch(`${baseUrl}/api/donations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`
      },
      body: JSON.stringify({
        foodDescription: 'Fresh Chapati & Sabzi',
        quantityMeals: 55,
        pickupAddress: '100ft Rd, Indiranagar',
        donorName: 'Test Annadata',
        donorPhone: '+91 90000 00002'
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.status, 'SUBMITTED');

    // Donor cannot mark donation COMPLETED (Admin-only status)
    const forbidRes = await fetch(`${baseUrl}/api/donations/${created.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`
      },
      body: JSON.stringify({ status: 'COMPLETED' })
    });
    assert.equal(forbidRes.status, 403);
  });

  test('Admin login and corridor traffic update work with ADMIN JWT', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    assert.equal(loginRes.status, 200);
    const { token, admin } = await loginRes.json();
    assert.equal(admin.role, 'ADMIN');
    assert.ok(token);

    const patchRes = await fetch(`${baseUrl}/api/corridors/corridor-mh-pune-1/traffic`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ trafficLevel: 'HIGH', typicalDelayMins: 25 })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.trafficLevel, 'HIGH');
  });

  test('expireOverdueDonations marks past-deadline donations as EXPIRED and notifies ADMIN', async () => {
    const overdue = fileDb.insert('donations', {
      id: 'dn-overdue-test',
      publicReference: 'AS-999',
      foodDescription: 'Overdue Biryani',
      quantityMeals: 30,
      pickupAddress: 'Koramangala',
      donorName: 'Test',
      donorPhone: '+91 91111 11111',
      status: 'SUBMITTED',
      safeConsumptionDeadline: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      timeline: []
    });

    const expiredList = await expireOverdueDonations(Date.now());
    const found = expiredList.find((d) => d.id === overdue.id);
    assert.ok(found);
    assert.equal(found.status, 'EXPIRED');
    assert.ok(found.timeline.some((t) => t.status === 'EXPIRED' && t.actor === 'System Food Safety Engine'));

    const adminNotifs = fileDb.get('notifications').filter((n) => n.donationId === overdue.id);
    assert.ok(adminNotifs.length >= 1);
  });

  test('Live maps API publishes volunteer GPS and computes route geometry', async () => {
    // Unauthenticated live-location post must fail
    const unauthLoc = await fetch(`${baseUrl}/api/maps/live-location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ volunteerId: 'vol-01', lat: 12.9784, lng: 77.6408 })
    });
    assert.equal(unauthLoc.status, 401);

    // Register a volunteer and publish GPS
    const volReg = await fetch(`${baseUrl}/api/auth/register-volunteer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'vol-test-1',
        name: 'Test Volunteer',
        username: 'testvol',
        phone: '+91 90000 12345',
        password: 'volpass123'
      })
    });
    assert.equal(volReg.status, 201);
    const { token, volunteer } = await volReg.json();
    assert.equal(volunteer.password, undefined);

    const postLoc = await fetch(`${baseUrl}/api/maps/live-location`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ volunteerId: volunteer.id, name: volunteer.name, lat: 12.9784, lng: 77.6408, accuracy: 12 })
    });
    assert.equal(postLoc.status, 200);
    const locData = await postLoc.json();
    assert.equal(locData.success, true);
    assert.equal(locData.location.lat, 12.9784);

    const listLoc = await fetch(`${baseUrl}/api/maps/live-locations`);
    assert.equal(listLoc.status, 200);
    const allLocs = await listLoc.json();
    assert.ok(allLocs.some((l) => l.volunteerId === volunteer.id));

    const routeRes = await fetch(`${baseUrl}/api/maps/route?fromLat=12.9784&fromLng=77.6408&toLat=12.9352&toLng=77.6245`);
    assert.equal(routeRes.status, 200);
    const route = await routeRes.json();
    assert.ok(route.distanceKm > 0);
    assert.ok(route.durationMins >= 1);
    assert.ok(Array.isArray(route.coordinates) && route.coordinates.length >= 2);
  });

  test('Donor registration with formatted phone supports 10-digit login and /auth/me hydration', async () => {
    const reg = await fetch(`${baseUrl}/api/auth/register-donor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kiran Deshmukh',
        phone: '+91 98220 11223',
        password: ' kiran123 ',
        address: 'Jalgaon, Maharashtra'
      })
    });
    assert.equal(reg.status, 201);
    const regData = await reg.json();
    assert.equal(regData.success, true);
    assert.ok(regData.token);

    // Duplicate phone with different spacing/country code must fail cleanly with 400
    const dup = await fetch(`${baseUrl}/api/auth/register-donor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kiran Deshmukh 2',
        phone: '9822011223',
        password: 'otherpassword'
      })
    });
    assert.equal(dup.status, 400);

    // Login using 10-digit phone without +91 or spaces
    const login10 = await fetch(`${baseUrl}/api/auth/login-donor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '9822011223', password: 'kiran123' })
    });
    assert.equal(login10.status, 200);
    const loginData = await login10.json();
    assert.equal(loginData.donor.name, 'Kiran Deshmukh');

    // Hydrate profile from /api/auth/me
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.name, 'Kiran Deshmukh');
    assert.equal(meData.user.password, undefined);
  });

  test('Admin DELETE /api/volunteers/:id removes profile, notifications, live GPS, and unassigns active rescues', async () => {
    const volReg = await fetch(`${baseUrl}/api/auth/register-volunteer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'vol-delete-test',
        name: 'Removable Sevak',
        username: 'removablesevak',
        phone: '+91 98888 77777',
        password: 'sevakpass'
      })
    });
    assert.equal(volReg.status, 201);
    const { token: volToken, volunteer } = await volReg.json();

    // Non-admin cannot delete a volunteer
    const forbidDel = await fetch(`${baseUrl}/api/volunteers/${volunteer.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${volToken}` }
    });
    assert.equal(forbidDel.status, 403);

    // Seed live GPS, notification, and active assignment for this volunteer
    await fetch(`${baseUrl}/api/maps/live-location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${volToken}` },
      body: JSON.stringify({ volunteerId: volunteer.id, name: volunteer.name, lat: 21.0, lng: 75.56 })
    });
    fileDb.insert('notifications', {
      id: 'notif-del-vol-1',
      forRole: 'VOLUNTEER',
      recipientId: volunteer.id,
      volunteerId: volunteer.id,
      title: 'Test Alert',
      message: 'Should be purged on delete'
    });
    fileDb.insert('donations', {
      id: 'dn-del-vol-1',
      publicReference: 'AS-888',
      foodDescription: 'Test Rice',
      quantityMeals: 40,
      pickupAddress: 'Jalgaon',
      donorName: 'Test Donor',
      donorPhone: '9000011111',
      status: 'ACCEPTED',
      assignedVolunteerId: volunteer.id,
      assignedVolunteerName: volunteer.name,
      matchedVolunteerIds: [volunteer.id],
      safeConsumptionDeadline: new Date(Date.now() + 3600000).toISOString(),
      timeline: []
    });

    const adminRes = await fetch(`${baseUrl}/api/auth/login-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    const { token: adminToken } = await adminRes.json();

    const delRes = await fetch(`${baseUrl}/api/volunteers/${volunteer.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(delRes.status, 200);
    const delBody = await delRes.json();
    assert.equal(delBody.success, true);

    assert.equal(fileDb.findById('volunteers', volunteer.id), undefined);
    assert.equal(fileDb.get('notifications').some(n => n.volunteerId === volunteer.id), false);
    const updatedDon = fileDb.findById('donations', 'dn-del-vol-1');
    assert.equal(updatedDon.status, 'APPROVED_FOR_MATCHING');
    assert.equal(updatedDon.assignedVolunteerId, null);
    assert.equal(updatedDon.matchedVolunteerIds.includes(volunteer.id), false);

    const locsRes = await fetch(`${baseUrl}/api/maps/live-locations`);
    const locs = await locsRes.json();
    assert.equal(locs.some(l => l.volunteerId === volunteer.id), false);
  });

  test('Volunteer registration notifies Admin, blocks volunteer self-approval, and notifies volunteer only when Admin approves', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register-volunteer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'vol-kyc-gate-test',
        name: 'Pending Sevak',
        username: 'pendingsevak',
        phone: '+91 97777 66666',
        password: 'kycpass',
        status: 'VERIFIED_ACTIVE' // Attempted spoof must be ignored and forced to PENDING
      })
    });
    assert.equal(regRes.status, 201);
    const { token: volToken, volunteer } = await regRes.json();
    assert.equal(volunteer.status, 'PENDING');
    assert.equal(volunteer.isAvailable, false);

    // Server created an Admin notification for this KYC application
    const adminNotifs = fileDb.get('notifications').filter(n => n.forRole === 'ADMIN' && n.volunteerId === volunteer.id);
    assert.ok(adminNotifs.length >= 1);

    // Volunteer cannot self-verify
    const selfVerifyRes = await fetch(`${baseUrl}/api/volunteers/${volunteer.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${volToken}` },
      body: JSON.stringify({ status: 'VERIFIED_ACTIVE' })
    });
    assert.equal(selfVerifyRes.status, 403);

    // Admin verifies volunteer -> volunteer receives targeted approval notification
    const adminRes = await fetch(`${baseUrl}/api/auth/login-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    const { token: adminToken } = await adminRes.json();

    const approveRes = await fetch(`${baseUrl}/api/volunteers/${volunteer.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'VERIFIED_ACTIVE', notes: 'KYC verified' })
    });
    assert.equal(approveRes.status, 200);
    const approved = await approveRes.json();
    assert.equal(approved.status, 'VERIFIED_ACTIVE');
    assert.equal(approved.isAvailable, true);

    const volNotifs = fileDb.get('notifications').filter(n => n.forRole === 'VOLUNTEER' && n.recipientId === volunteer.id);
    assert.ok(volNotifs.some(n => n.title.includes('Approved')));
  });
});
