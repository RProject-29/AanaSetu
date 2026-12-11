import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { DonationModel } from '../models/Donation.js';
import { UserModel } from '../models/User.js';
import { DestinationModel } from '../models/Destination.js';
import { NotificationModel } from '../models/Notification.js';
import { buildIdFilter } from '../utils/idQuery.js';
import { emitRealtimeEvent, getLiveVolunteerLocations } from '../realtime/socketServer.js';
import { findVolunteersNearDonation, resolveTextCoords, geocodeAddressLive, haversineKm } from '../utils/geoProximity.js';

const persistRoleNotification = async (notif) => {
  try {
    const payload = {
      id: notif.id || `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      forRole: notif.forRole,
      recipientId: notif.recipientId,
      volunteerId: notif.volunteerId,
      donationId: notif.donationId,
      title: notif.title,
      message: notif.message,
      read: false,
      timestamp: new Date().toISOString()
    };
    if (getDBMode() === 'MONGODB') {
      const created = await NotificationModel.create(payload);
      emitRealtimeEvent('notification:created', created, created.forRole || null);
      return created;
    }
    const created = fileDb.insert('notifications', payload);
    emitRealtimeEvent('notification:created', created, created.forRole || null);
    return created;
  } catch (err) {
    console.warn('[DonationController] Notification emit failed:', err.message);
    return null;
  }
};

const pickNearestDestination = async (pickupCoords) => {
  try {
    const dests = getDBMode() === 'MONGODB'
      ? await DestinationModel.find({ active: { $ne: false } }).lean()
      : fileDb.get('destinations').filter(d => d.active !== false);
    if (!dests || dests.length === 0) return null;
    if (!pickupCoords) return dests[0];

    let best = dests[0];
    let bestDist = Infinity;
    for (const d of dests) {
      const dCoords = resolveTextCoords(d.address || d.name, d.coordinates);
      if (!dCoords) continue;
      const km = haversineKm(pickupCoords[0], pickupCoords[1], dCoords[0], dCoords[1]);
      if (km !== null && km < bestDist) {
        bestDist = km;
        best = d;
      }
    }
    return best;
  } catch {
    return null;
  }
};

export const getDonations = async (req, res) => {
  try {
    if (getDBMode() === 'MONGODB') {
      const list = await DonationModel.find().sort({ createdAt: -1 });
      return res.json(list);
    }
    const list = fileDb.get('donations');
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const getDonationById = async (req, res) => {
  try {
    const { id } = req.params;
    if (getDBMode() === 'MONGODB') {
      const item = await DonationModel.findOne(buildIdFilter(id, [{ publicReference: id }]));
      if (!item) return res.status(404).json({ error: 'Donation not found' });
      return res.json(item);
    }
    const item = fileDb.findById('donations', id) || fileDb.get('donations').find(d => d.publicReference === id);
    if (!item) return res.status(404).json({ error: 'Donation not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const createDonation = async (req, res) => {
  try {
    const {
      id,
      publicReference: incomingRef,
      foodDescription,
      foodType,
      quantityMeals,
      eventType,
      makingTime,
      preparedAtHoursAgo,
      freshnessLevel,
      freshnessHours,
      safeHoursRemaining,
      safeConsumptionDeadline: incomingDeadline,
      pickupAddress,
      pickupLandmark,
      pickupCoordinates,
      donorName,
      donorPhone,
      donorOrg,
      donorLiveLocation,
      handlingNotes,
      foodPhoto,
      foodPhotos,
      isRealUserReport,
      isUserCreated,
      timeline: incomingTimeline,
      createdAt: incomingCreatedAt
    } = req.body;

    const resolvedPhone = String(donorPhone || req.user?.phone || '').trim() || (req.user ? 'Not provided' : '');

    if (!foodDescription || !quantityMeals || !pickupAddress || !donorName || !resolvedPhone) {
      return res.status(400).json({ error: 'Food description, quantity, address, donor name, and phone are required.' });
    }

    const defaultFallbackPhoto = 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&auto=format&fit=crop&q=80';
    const normalizedPhotos = Array.isArray(foodPhotos)
      ? foodPhotos.filter(p => typeof p === 'string' && p.trim().length > 0).slice(0, 4)
      : (typeof foodPhoto === 'string' && foodPhoto.trim() ? [foodPhoto.trim()] : []);
    const primaryPhoto = normalizedPhotos[0] || (typeof foodPhoto === 'string' && foodPhoto.trim()) || defaultFallbackPhoto;
    if (normalizedPhotos.length === 0) {
      normalizedPhotos.push(primaryPhoto);
    }

    let normalizedCoords =
      pickupCoordinates && typeof pickupCoordinates.lat === 'number' && typeof pickupCoordinates.lng === 'number'
        ? pickupCoordinates
        : undefined;

    if (!normalizedCoords && !process.env.NODE_TEST_CONTEXT) {
      const liveHit = await geocodeAddressLive(pickupAddress, { timeoutMs: 3000 });
      if (liveHit && typeof liveHit.lat === 'number' && typeof liveHit.lng === 'number') {
        normalizedCoords = { lat: liveHit.lat, lng: liveHit.lng };
      }
    }

    if (!normalizedCoords) {
      const resolvedCoordsTuple = resolveTextCoords(pickupAddress, pickupCoordinates);
      if (resolvedCoordsTuple) {
        normalizedCoords = { lat: resolvedCoordsTuple[0], lng: resolvedCoordsTuple[1] };
      }
    }

    const donationId = id || `AS-2026-${Math.floor(100 + Math.random() * 900)}`;
    const publicReference = incomingRef || donationId.replace('2026-', '') || `AS-${Math.floor(100 + Math.random() * 900)}`;
    const freshness = Number(freshnessHours || safeHoursRemaining) || 4;
    const safeConsumptionDeadline = incomingDeadline || new Date(Date.now() + freshness * 60 * 60 * 1000).toISOString();

    const activeVolunteers = getDBMode() === 'MONGODB'
      ? await UserModel.find({ role: 'VOLUNTEER', status: 'VERIFIED_ACTIVE' }).lean()
      : fileDb.get('volunteers').filter(v => v.status === 'VERIFIED_ACTIVE');
    const liveLocations = getLiveVolunteerLocations();
    const nearbyMatches = findVolunteersNearDonation(
      { pickupAddress, pickupCoordinates: normalizedCoords },
      activeVolunteers,
      liveLocations
    );
    const matchedVolunteerIds = nearbyMatches.map(m => m.volunteer.id);

    const donationData = {
      id: donationId,
      publicReference,
      foodDescription,
      foodType: foodType || 'Cooked Meal',
      quantityMeals: Number(quantityMeals),
      eventType: eventType || 'Community Surplus',
      makingTime: makingTime || 'Freshly Prepared',
      preparedAtHoursAgo: preparedAtHoursAgo !== undefined ? Number(preparedAtHoursAgo) : undefined,
      freshnessLevel,
      freshnessHours: freshness,
      safeHoursRemaining: safeHoursRemaining !== undefined ? Number(safeHoursRemaining) : freshness,
      safeConsumptionDeadline,
      pickupAddress,
      pickupLandmark: pickupLandmark || '',
      pickupCoordinates: normalizedCoords,
      donorName,
      donorPhone: resolvedPhone,
      donorOrg: donorOrg || '',
      donorLiveLocation: donorLiveLocation || '',
      handlingNotes: handlingNotes || '',
      foodPhoto: primaryPhoto,
      foodPhotos: normalizedPhotos,
      isRealUserReport: Boolean(isRealUserReport),
      isUserCreated: Boolean(isUserCreated),
      matchedVolunteerIds,
      status: 'SUBMITTED',
      createdAt: incomingCreatedAt || new Date().toISOString(),
      timeline: Array.isArray(incomingTimeline) && incomingTimeline.length > 0
        ? incomingTimeline
        : [
            {
              status: 'SUBMITTED',
              timestamp: new Date().toISOString(),
              actor: `Donor (${donorName})`,
              note: `Reported ${quantityMeals} meals for redistribution. Deadline: ${new Date(safeConsumptionDeadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
            }
          ]
    };

    let created;
    if (getDBMode() === 'MONGODB') {
      created = await DonationModel.create(donationData);
      emitRealtimeEvent('donation:created', created);
    } else {
      created = fileDb.insert('donations', donationData);
      emitRealtimeEvent('donation:created', created);
    }

    // Notify Admin + any nearby on-route active volunteers immediately
    const matchSummary = nearbyMatches
      .slice(0, 3)
      .map(m => `${m.volunteer.name}${m.distanceKm !== null ? ` (~${m.distanceKm} km)` : ' (On Route)'}`)
      .join(', ');

    await persistRoleNotification({
      forRole: 'ADMIN',
      donationId: donationId,
      title: nearbyMatches.length > 0
        ? `New Request • ${nearbyMatches.length} Near-Route Sevak(s) Alerted`
        : 'New Food Report Submitted',
      message: `${donorName} reported ${quantityMeals} meals (${foodDescription}) at ${pickupAddress}.${matchSummary ? ` Matched near active path: ${matchSummary}.` : ' Ready for admin dispatch.'}`
    });

    for (const match of nearbyMatches) {
      const distLabel = match.distanceKm !== null ? `~${match.distanceKm} km from your route` : 'On your active route';
      await persistRoleNotification({
        forRole: 'VOLUNTEER',
        recipientId: match.volunteer.id,
        volunteerId: match.volunteer.id,
        donationId: donationId,
        title: `Near-Route Food Rescue (${distLabel})`,
        message: `${quantityMeals} meals ("${foodDescription}") at ${pickupAddress}. Tap to Accept or Decline.`
      });
    }

    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const ADMIN_ONLY_STATUSES = new Set([
  'UNDER_REVIEW',
  'CLARIFICATION_REQUIRED',
  'ASSIGNED_AWAITING_ACCEPTANCE',
  'COMPLETED',
  'REJECTED'
]);

export const updateDonationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, extraData = {}, actor = 'System' } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status is required.' });
    }

    if (ADMIN_ONLY_STATUSES.has(status) && req.user?.role !== 'ADMIN') {
      return res.status(403).json({ error: `Only an Admin can set status to ${status}.` });
    }

    const timelineEntry = {
      status,
      timestamp: new Date().toISOString(),
      actor,
      note: extraData.statusNote || `Status updated to ${status}.`
    };

    const { declinedVolunteerId, ...cleanExtra } = extraData || {};

    let updatedRecord;
    if (getDBMode() === 'MONGODB') {
      const existing = await DonationModel.findOne(buildIdFilter(id, [{ publicReference: id }]));
      if (!existing) return res.status(404).json({ error: 'Donation not found' });

      const pickupTuple = resolveTextCoords(existing.pickupAddress, existing.pickupCoordinates);
      if (status === 'ACCEPTED' && !existing.destinationId && !cleanExtra.destinationId) {
        const autoDest = await pickNearestDestination(pickupTuple);
        if (autoDest) {
          cleanExtra.destinationId = autoDest.id;
          cleanExtra.destinationName = autoDest.name;
        }
      }

      if (declinedVolunteerId) {
        const currentDeclined = Array.isArray(existing.declinedByVolunteerIds) ? existing.declinedByVolunteerIds : [];
        if (!currentDeclined.includes(declinedVolunteerId)) {
          existing.declinedByVolunteerIds = [...currentDeclined, declinedVolunteerId];
        }
      }

      existing.status = status;
      Object.assign(existing, cleanExtra);
      existing.timeline.push(timelineEntry);
      if (status === 'COMPLETED') existing.completedAt = new Date();

      await existing.save();
      emitRealtimeEvent('donation:updated', existing);
      updatedRecord = existing;
    } else {
      const donation = fileDb.findById('donations', id);
      if (!donation) return res.status(404).json({ error: 'Donation not found' });

      const pickupTuple = resolveTextCoords(donation.pickupAddress, donation.pickupCoordinates);
      if (status === 'ACCEPTED' && !donation.destinationId && !cleanExtra.destinationId) {
        const autoDest = await pickNearestDestination(pickupTuple);
        if (autoDest) {
          cleanExtra.destinationId = autoDest.id;
          cleanExtra.destinationName = autoDest.name;
        }
      }

      const nextDeclined = Array.isArray(donation.declinedByVolunteerIds) ? [...donation.declinedByVolunteerIds] : [];
      if (declinedVolunteerId && !nextDeclined.includes(declinedVolunteerId)) {
        nextDeclined.push(declinedVolunteerId);
      }

      const updated = {
        ...donation,
        ...cleanExtra,
        declinedByVolunteerIds: nextDeclined,
        status,
        timeline: [...(donation.timeline || []), timelineEntry]
      };

      if (status === 'COMPLETED') updated.completedAt = new Date().toISOString();

      fileDb.update('donations', id, updated);
      emitRealtimeEvent('donation:updated', updated);
      updatedRecord = updated;
    }

    // Broadcast authoritative workflow notifications
    if (status === 'ASSIGNED_AWAITING_ACCEPTANCE') {
      await persistRoleNotification({
        forRole: 'VOLUNTEER',
        recipientId: updatedRecord.assignedVolunteerId,
        volunteerId: updatedRecord.assignedVolunteerId,
        donationId: updatedRecord.id,
        title: 'Rescue Assigned to You',
        message: `${updatedRecord.quantityMeals} meals at ${updatedRecord.pickupAddress}. Tap to Accept or Decline.`
      });
    } else if (status === 'ACCEPTED') {
      const routeInfo = updatedRecord.destinationName ? ` -> ${updatedRecord.destinationName}` : '';
      await persistRoleNotification({
        forRole: 'DONOR',
        donationId: updatedRecord.id,
        title: 'Volunteer On The Way!',
        message: `${updatedRecord.assignedVolunteerName || actor} accepted your rescue (${updatedRecord.quantityMeals} meals) and is heading to ${updatedRecord.pickupAddress}${routeInfo}.`
      });
      await persistRoleNotification({
        forRole: 'ADMIN',
        donationId: updatedRecord.id,
        title: 'Volunteer Accepted & Route Decided',
        message: `${updatedRecord.assignedVolunteerName || actor} accepted #${updatedRecord.publicReference} (${updatedRecord.quantityMeals} meals) at ${updatedRecord.pickupAddress}${routeInfo} and is on the way.`
      });
    } else if (declinedVolunteerId) {
      await persistRoleNotification({
        forRole: 'ADMIN',
        donationId: updatedRecord.id,
        title: 'Volunteer Declined Rescue Request',
        message: `${actor} declined #${updatedRecord.publicReference} (${updatedRecord.pickupAddress}). Available for another near-route volunteer or manual dispatch.`
      });
    } else if (status === 'VOLUNTEER_AT_PICKUP') {
      await persistRoleNotification({
        forRole: 'DONOR',
        donationId: updatedRecord.id,
        title: 'Volunteer Arrived at Pickup',
        message: `${updatedRecord.assignedVolunteerName || 'Volunteer'} has arrived at ${updatedRecord.pickupAddress}.`
      });
    } else if (status === 'PROOF_SUBMITTED') {
      await persistRoleNotification({
        forRole: 'ADMIN',
        donationId: updatedRecord.id,
        title: 'Distribution Evidence Awaiting Review',
        message: `Volunteer submitted proof photos for rescue #${updatedRecord.publicReference} (${updatedRecord.quantityMeals} meals).`
      });
    }

    res.json(updatedRecord);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
