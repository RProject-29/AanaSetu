import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { NotificationModel } from '../models/Notification.js';
import { buildIdFilter } from '../utils/idQuery.js';
import { emitRealtimeEvent } from '../realtime/socketServer.js';

export const getNotifications = async (req, res) => {
  try {
    if (!req.user) {
      return res.json([]);
    }
    const role = req.user.role === 'ADMIN' ? req.query.role : req.user.role;
    if (getDBMode() === 'MONGODB') {
      const conditions = [];
      if (role) {
        conditions.push({ $or: [{ forRole: role }, { forRole: { $exists: false } }] });
      }
      if (req.user.role === 'VOLUNTEER' && req.user.sub) {
        conditions.push({
          $or: [{ recipientId: req.user.sub }, { recipientId: { $exists: false } }, { recipientId: null }]
        });
      }
      const filter = conditions.length > 0 ? { $and: conditions } : {};
      const list = await NotificationModel.find(filter).sort({ timestamp: -1 });
      return res.json(list);
    }
    const list = fileDb.get('notifications');
    const filtered = list.filter(n => {
      const roleMatch = !role || !n.forRole || n.forRole === role;
      const recipientMatch =
        req.user.role !== 'VOLUNTEER' || !n.recipientId || n.recipientId === req.user.sub;
      return roleMatch && recipientMatch;
    });
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const createNotification = async (req, res) => {
  try {
    const { id, forRole, recipientId, title, message, donationId, volunteerId, timestamp, read } = req.body;
    if (!title || !message) {
      return res.status(400).json({ error: 'Title and message are required.' });
    }

    const notifData = {
      id: id || `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      forRole,
      recipientId,
      title,
      message,
      donationId,
      volunteerId,
      read: Boolean(read),
      timestamp: timestamp || new Date().toISOString()
    };

    if (getDBMode() === 'MONGODB') {
      const created = await NotificationModel.create(notifData);
      emitRealtimeEvent('notification:created', created, created.forRole || null);
      return res.status(201).json(created);
    }

    const created = fileDb.insert('notifications', notifData);
    emitRealtimeEvent('notification:created', created, created.forRole || null);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    if (getDBMode() === 'MONGODB') {
      await NotificationModel.findOneAndUpdate(buildIdFilter(id), { read: true });
      emitRealtimeEvent('notification:updated', { id, read: true });
      return res.json({ success: true });
    }
    fileDb.update('notifications', id, { read: true });
    emitRealtimeEvent('notification:updated', { id, read: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const markAllRead = async (req, res) => {
  try {
    const { role } = req.body;
    if (getDBMode() === 'MONGODB') {
      const filter = role ? { forRole: role } : {};
      await NotificationModel.updateMany(filter, { read: true });
      return res.json({ success: true });
    }
    const list = fileDb.get('notifications');
    list.forEach(n => {
      if (!role || n.forRole === role) n.read = true;
    });
    fileDb.replace('notifications', list);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
