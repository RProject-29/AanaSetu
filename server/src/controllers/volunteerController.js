import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { UserModel } from '../models/User.js';
import { DonationModel } from '../models/Donation.js';
import { NotificationModel } from '../models/Notification.js';
import { buildIdFilter } from '../utils/idQuery.js';
import { hashPassword, sanitizeUser } from '../utils/authUtils.js';
import { emitRealtimeEvent, removeVolunteerLocation } from '../realtime/socketServer.js';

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

export const deleteVolunteer = async (req, res) => {
  try {
    const { id } = req.params;
    const activeStatuses = ['ASSIGNED_AWAITING_ACCEPTANCE', 'ACCEPTED', 'VOLUNTEER_AT_PICKUP'];

    if (getDBMode() === 'MONGODB') {
      const vol = await UserModel.findOne({ ...buildIdFilter(id), role: 'VOLUNTEER' });
      if (!vol) return res.status(404).json({ error: 'Volunteer not found' });

      const volId = vol.id || String(vol._id);
      const volName = vol.name || 'Volunteer';

      await UserModel.deleteOne({ _id: vol._id });
      await NotificationModel.deleteMany({
        $or: [{ recipientId: volId }, { volunteerId: volId }]
      });

      await DonationModel.updateMany(
        { assignedVolunteerId: volId, status: { $in: activeStatuses } },
        {
          $set: { status: 'APPROVED_FOR_MATCHING', assignedVolunteerId: null, assignedVolunteerName: null },
          $push: {
            timeline: {
              status: 'APPROVED_FOR_MATCHING',
              timestamp: new Date().toISOString(),
              actor: 'Admin',
              note: `Volunteer ${volName} profile deleted by Admin; mission returned to matching queue.`
            }
          }
        }
      );
      await DonationModel.updateMany(
        { $or: [{ matchedVolunteerIds: volId }, { declinedByVolunteerIds: volId }] },
        { $pull: { matchedVolunteerIds: volId, declinedByVolunteerIds: volId } }
      );

      removeVolunteerLocation(volId);
      emitRealtimeEvent('volunteer:deleted', { id: volId });
      return res.json({ success: true, id: volId, message: `Volunteer "${volName}" and associated data deleted.` });
    }

    const vol = fileDb.findById('volunteers', id);
    if (!vol) return res.status(404).json({ error: 'Volunteer not found' });

    const volId = vol.id;
    const volName = vol.name || 'Volunteer';
    fileDb.remove('volunteers', volId);

    const remainingNotifs = fileDb.get('notifications').filter(n => n.recipientId !== volId && n.volunteerId !== volId);
    fileDb.replace('notifications', remainingNotifs);

    const activeSet = new Set(activeStatuses);
    const updatedDonations = fileDb.get('donations').map(d => {
      const next = { ...d };
      if (Array.isArray(next.matchedVolunteerIds)) {
        next.matchedVolunteerIds = next.matchedVolunteerIds.filter(vid => vid !== volId);
      }
      if (Array.isArray(next.declinedByVolunteerIds)) {
        next.declinedByVolunteerIds = next.declinedByVolunteerIds.filter(vid => vid !== volId);
      }
      if (next.assignedVolunteerId === volId && activeSet.has(next.status)) {
        next.status = 'APPROVED_FOR_MATCHING';
        next.assignedVolunteerId = null;
        next.assignedVolunteerName = null;
        next.timeline = [
          ...(next.timeline || []),
          {
            status: 'APPROVED_FOR_MATCHING',
            timestamp: new Date().toISOString(),
            actor: 'Admin',
            note: `Volunteer ${volName} profile deleted by Admin; mission returned to matching queue.`
          }
        ];
      }
      return next;
    });
    fileDb.replace('donations', updatedDonations);

    removeVolunteerLocation(volId);
    emitRealtimeEvent('volunteer:deleted', { id: volId });
    res.json({ success: true, id: volId, message: `Volunteer "${volName}" and associated data deleted.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
