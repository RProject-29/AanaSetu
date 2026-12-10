import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { CorridorModel } from '../models/Corridor.js';
import { DonationModel } from '../models/Donation.js';
import { NotificationModel } from '../models/Notification.js';
import { buildIdFilter } from '../utils/idQuery.js';
import { emitRealtimeEvent } from '../realtime/socketServer.js';

export const getCorridors = async (req, res) => {
  try {
    if (getDBMode() === 'MONGODB') {
      const corridors = await CorridorModel.find().sort({ id: 1 });
      return res.json(corridors);
    }
    const corridors = fileDb.get('corridors');
    res.json(corridors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const updateCorridorTraffic = async (req, res) => {
  try {
    const { id } = req.params;
    const { trafficLevel, trafficStatusText, typicalDelayMins } = req.body;
    const updates = {};
    if (trafficLevel !== undefined) updates.trafficLevel = trafficLevel;
    if (trafficStatusText !== undefined) updates.trafficStatusText = trafficStatusText;
    if (typicalDelayMins !== undefined) updates.typicalDelayMins = Number(typicalDelayMins);

    if (getDBMode() === 'MONGODB') {
      const updated = await CorridorModel.findOneAndUpdate(buildIdFilter(id), updates, { new: true });
      if (!updated) return res.status(404).json({ error: 'Corridor not found' });
      emitRealtimeEvent('corridor:updated', updated);
      return res.json(updated);
    }

    const updated = fileDb.update('corridors', id, updates);
    if (!updated) return res.status(404).json({ error: 'Corridor not found' });
    emitRealtimeEvent('corridor:updated', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const rerouteMission = async (req, res) => {
  try {
    const { donationId, corridorName, bypassRouteName, note } = req.body;
    if (!donationId || !bypassRouteName) {
      return res.status(400).json({ error: 'donationId and bypassRouteName are required.' });
    }

    const timelineEntry = {
      status: 'DISTRIBUTION_IN_PROGRESS',
      timestamp: new Date().toISOString(),
      actor: 'Admin Traffic Command',
      note: note || `Diverted via ${bypassRouteName} to bypass congestion on ${corridorName || 'active corridor'}.`
    };

    const notifPayload = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      forRole: 'VOLUNTEER',
      title: 'Navigation Route Updated by Admin',
      message: `${corridorName || 'Corridor'} traffic high. Please take ${bypassRouteName} bypass for rescue #{{REF}}.`,
      donationId,
      read: false,
      timestamp: new Date().toISOString()
    };

    if (getDBMode() === 'MONGODB') {
      const donation = await DonationModel.findOne(buildIdFilter(donationId, [{ publicReference: donationId }]));
      if (!donation) return res.status(404).json({ error: 'Donation not found' });

      donation.reroutedVia = bypassRouteName;
      donation.reroutedAt = new Date();
      donation.status = 'DISTRIBUTION_IN_PROGRESS';
      donation.timeline.push(timelineEntry);
      await donation.save();

      notifPayload.message = notifPayload.message.replace('{{REF}}', donation.publicReference || donationId);
      const createdNotif = await NotificationModel.create(notifPayload);
      emitRealtimeEvent('donation:updated', donation);
      emitRealtimeEvent('notification:created', createdNotif, 'VOLUNTEER');

      return res.json({ success: true, donation });
    }

    const donation = fileDb.findById('donations', donationId);
    if (!donation) return res.status(404).json({ error: 'Donation not found' });

    const updated = fileDb.update('donations', donationId, {
      reroutedVia: bypassRouteName,
      reroutedAt: new Date().toISOString(),
      status: 'DISTRIBUTION_IN_PROGRESS',
      timeline: [...(donation.timeline || []), timelineEntry]
    });

    notifPayload.message = notifPayload.message.replace('{{REF}}', donation.publicReference || donationId);
    const createdNotif = fileDb.insert('notifications', notifPayload);
    emitRealtimeEvent('donation:updated', updated);
    emitRealtimeEvent('notification:created', createdNotif, 'VOLUNTEER');

    res.json({ success: true, donation: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const broadcastAdvisory = async (req, res) => {
  try {
    const { corridorName, message } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required.' });

    const notifData = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      forRole: 'VOLUNTEER',
      title: `Traffic Advisory: ${corridorName || 'City Corridors'}`,
      message,
      read: false,
      timestamp: new Date().toISOString()
    };

    if (getDBMode() === 'MONGODB') {
      const notif = await NotificationModel.create(notifData);
      emitRealtimeEvent('notification:created', notif, 'VOLUNTEER');
      return res.json({ success: true, notification: notif });
    }

    const notif = fileDb.insert('notifications', notifData);
    emitRealtimeEvent('notification:created', notif, 'VOLUNTEER');
    res.json({ success: true, notification: notif });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
