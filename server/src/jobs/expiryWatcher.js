import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { DonationModel } from '../models/Donation.js';
import { NotificationModel } from '../models/Notification.js';
import { emitRealtimeEvent } from '../realtime/socketServer.js';

const TERMINAL_STATUSES = new Set(['COMPLETED', 'CANCELLED', 'EXPIRED', 'REJECTED']);

let watcherTimer = null;

export const expireOverdueDonations = async (nowMs = Date.now()) => {
  const nowIso = new Date(nowMs).toISOString();
  const expiredDonations = [];

  try {
    if (getDBMode() === 'MONGODB') {
      const overdue = await DonationModel.find({
        status: { $nin: Array.from(TERMINAL_STATUSES) },
        safeConsumptionDeadline: { $lte: new Date(nowMs) }
      });

      for (const donation of overdue) {
        donation.status = 'EXPIRED';
        donation.timeline.push({
          status: 'EXPIRED',
          timestamp: new Date(nowMs),
          actor: 'System Food Safety Engine',
          note: 'Safe consumption deadline elapsed. Automatically marked EXPIRED to protect recipient health.'
        });
        await donation.save();
        expiredDonations.push(donation);
        emitRealtimeEvent('donation:updated', donation);

        const notif = await NotificationModel.create({
          id: `notif-exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          forRole: 'ADMIN',
          title: `Food Safety Expiry: #${donation.publicReference}`,
          message: `${donation.quantityMeals} meals at ${donation.pickupAddress} exceeded their safe consumption window and were marked EXPIRED.`,
          donationId: donation.id || String(donation._id),
          read: false,
          timestamp: new Date(nowMs)
        });
        emitRealtimeEvent('notification:created', notif, 'ADMIN');
      }
    } else {
      // FileDB mode
    const donations = fileDb.get('donations');
    for (const d of donations) {
      if (!d || TERMINAL_STATUSES.has(d.status) || !d.safeConsumptionDeadline) continue;
      const deadlineMs = new Date(d.safeConsumptionDeadline).getTime();
      if (Number.isNaN(deadlineMs) || deadlineMs > nowMs) continue;

      const updated = fileDb.update('donations', d.id, {
        status: 'EXPIRED',
        timeline: [
          ...(d.timeline || []),
          {
            status: 'EXPIRED',
            timestamp: nowIso,
            actor: 'System Food Safety Engine',
            note: 'Safe consumption deadline elapsed. Automatically marked EXPIRED to protect recipient health.'
          }
        ]
      });

      if (updated) {
        expiredDonations.push(updated);
        emitRealtimeEvent('donation:updated', updated);

        const notif = fileDb.insert('notifications', {
          id: `notif-exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          forRole: 'ADMIN',
          title: `Food Safety Expiry: #${updated.publicReference}`,
          message: `${updated.quantityMeals} meals at ${updated.pickupAddress} exceeded their safe consumption window and were marked EXPIRED.`,
          donationId: updated.id,
          read: false,
          timestamp: nowIso
        });
        emitRealtimeEvent('notification:created', notif, 'ADMIN');
      }
    }
    }

    // 2. Volunteer 15-minute offer acceptance timeout check
    if (getDBMode() === 'MONGODB') {
      const timedOutOffers = await DonationModel.find({
        status: 'ASSIGNED_AWAITING_ACCEPTANCE',
        assignmentResponseBy: { $lte: new Date(nowMs) }
      });
      for (const offer of timedOutOffers) {
        const prevVol = offer.assignedVolunteerName || 'Assigned volunteer';
        offer.status = 'APPROVED_FOR_MATCHING';
        offer.assignedVolunteerId = null;
        offer.assignedVolunteerName = null;
        offer.assignmentResponseBy = null;
        offer.timeline.push({
          status: 'APPROVED_FOR_MATCHING',
          timestamp: new Date(nowMs),
          actor: 'System Dispatch Watchdog',
          note: `15-minute offer window elapsed for ${prevVol}. Returned to dispatch pool for immediate reassignment.`
        });
        await offer.save();
        emitRealtimeEvent('donation:updated', offer);
      }
    } else {
      const list = fileDb.get('donations');
      for (const d of list) {
        if (!d || d.status !== 'ASSIGNED_AWAITING_ACCEPTANCE' || !d.assignmentResponseBy) continue;
        const deadlineMs = new Date(d.assignmentResponseBy).getTime();
        if (Number.isNaN(deadlineMs) || deadlineMs > nowMs) continue;
        const prevVol = d.assignedVolunteerName || 'Assigned volunteer';
        const updated = fileDb.update('donations', d.id, {
          status: 'APPROVED_FOR_MATCHING',
          assignedVolunteerId: null,
          assignedVolunteerName: null,
          assignmentResponseBy: null,
          timeline: [
            ...(d.timeline || []),
            {
              status: 'APPROVED_FOR_MATCHING',
              timestamp: nowIso,
              actor: 'System Dispatch Watchdog',
              note: `15-minute offer window elapsed for ${prevVol}. Returned to dispatch pool for immediate reassignment.`
            }
          ]
        });
        if (updated) emitRealtimeEvent('donation:updated', updated);
      }
    }
  } catch (err) {
    console.warn('[ExpiryWatcher] Check failed:', err.message);
  }

  return expiredDonations;
};

export const startExpiryWatcher = (intervalMs = 60000) => {
  if (watcherTimer) return;
  expireOverdueDonations();
  watcherTimer = setInterval(() => {
    expireOverdueDonations();
  }, intervalMs);
};

export const stopExpiryWatcher = () => {
  if (watcherTimer) {
    clearInterval(watcherTimer);
    watcherTimer = null;
  }
};
