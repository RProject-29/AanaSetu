import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { UserModel } from '../models/User.js';
import { buildIdFilter } from '../utils/idQuery.js';
import { hashPassword, sanitizeUser } from '../utils/authUtils.js';
import { emitRealtimeEvent } from '../realtime/socketServer.js';

export const getVolunteers = async (req, res) => {
  try {
    if (getDBMode() === 'MONGODB') {
      const list = await UserModel.find({ role: 'VOLUNTEER' }).select('-password');
      return res.json(list);
    }
    const list = fileDb.get('volunteers').map(sanitizeUser);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const updateVolunteerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes = '' } = req.body;

    if (getDBMode() === 'MONGODB') {
      const vol = await UserModel.findOne(buildIdFilter(id));
      if (!vol) return res.status(404).json({ error: 'Volunteer not found' });
      vol.status = status;
      vol.verificationNotes = notes;
      if (status === 'VERIFIED_ACTIVE') vol.isAvailable = true;
      await vol.save();
      const sanitized = sanitizeUser(vol);
      emitRealtimeEvent('volunteer:updated', sanitized);
      return res.json(sanitized);
    }

    const vol = fileDb.findById('volunteers', id);
    if (!vol) return res.status(404).json({ error: 'Volunteer not found' });

    const updated = fileDb.update('volunteers', id, {
      status,
      verificationNotes: notes,
      isAvailable: status === 'VERIFIED_ACTIVE' ? true : vol.isAvailable
    });

    const sanitized = sanitizeUser(updated);
    emitRealtimeEvent('volunteer:updated', sanitized);
    res.json(sanitized);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const updateVolunteerProfile = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user && req.user.role !== 'ADMIN' && req.user.sub !== id) {
      return res.status(403).json({ error: 'You can only update your own volunteer profile.' });
    }

    const updateFields = { ...req.body };
    delete updateFields._id;
    delete updateFields.role;
    if (req.user?.role !== 'ADMIN') {
      delete updateFields.status;
    }
    if (updateFields.password) {
      updateFields.password = await hashPassword(updateFields.password);
    }

    if (getDBMode() === 'MONGODB') {
      const vol = await UserModel.findOneAndUpdate(buildIdFilter(id), updateFields, { new: true });
      if (!vol) return res.status(404).json({ error: 'Volunteer not found' });
      const sanitized = sanitizeUser(vol);
      emitRealtimeEvent('volunteer:updated', sanitized);
      return res.json(sanitized);
    }

    const updated = fileDb.update('volunteers', id, updateFields);
    if (!updated) return res.status(404).json({ error: 'Volunteer not found' });
    const sanitized = sanitizeUser(updated);
    emitRealtimeEvent('volunteer:updated', sanitized);
    res.json(sanitized);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const toggleVolunteerAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user && req.user.role !== 'ADMIN' && req.user.sub !== id) {
      return res.status(403).json({ error: 'You can only toggle your own availability.' });
    }

    if (getDBMode() === 'MONGODB') {
      const vol = await UserModel.findOne(buildIdFilter(id));
      if (!vol) return res.status(404).json({ error: 'Volunteer not found' });
      vol.isAvailable = !vol.isAvailable;
      await vol.save();
      const sanitized = sanitizeUser(vol);
      emitRealtimeEvent('volunteer:updated', sanitized);
      return res.json(sanitized);
    }

    const vol = fileDb.findById('volunteers', id);
    if (!vol) return res.status(404).json({ error: 'Volunteer not found' });

    const updated = fileDb.update('volunteers', id, {
      isAvailable: !vol.isAvailable
    });

    const sanitized = sanitizeUser(updated);
    emitRealtimeEvent('volunteer:updated', sanitized);
    res.json(sanitized);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
