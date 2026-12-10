import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { DonationModel } from '../models/Donation.js';
import { UserModel } from '../models/User.js';
import { DestinationModel } from '../models/Destination.js';
import { CorridorModel } from '../models/Corridor.js';
import { NotificationModel } from '../models/Notification.js';
import { buildIdFilter } from '../utils/idQuery.js';
import { hashPassword, isBcryptHash } from '../utils/authUtils.js';

const mergeFileCollection = (collectionName, items, matchFn) => {
  if (!Array.isArray(items) || items.length === 0) return;
  const existing = fileDb.get(collectionName);
  items.forEach(item => {
    const idx = existing.findIndex(e => matchFn(e, item));
    if (idx >= 0) {
      existing[idx] = { ...existing[idx], ...item };
    } else {
      existing.unshift(item);
    }
  });
  fileDb.replace(collectionName, existing);
};

export const syncClientData = async (req, res) => {
  try {
    const { donations, volunteers, destinations, donors, corridors, notifications } = req.body;

    if (getDBMode() === 'MONGODB') {
      if (Array.isArray(donations)) {
        for (const item of donations) {
          const clean = { ...item };
          delete clean._id;
          const filter = item.id
            ? buildIdFilter(item.id, item.publicReference ? [{ publicReference: item.publicReference }] : [])
            : { publicReference: item.publicReference };
          await DonationModel.findOneAndUpdate(filter, clean, { upsert: true, new: true });
        }
      }

      if (Array.isArray(volunteers)) {
        for (const v of volunteers) {
          const clean = { ...v, role: 'VOLUNTEER' };
          delete clean._id;
          if (clean.password && !isBcryptHash(clean.password)) {
            clean.password = await hashPassword(clean.password);
          } else if (!clean.password) {
            delete clean.password;
          }
          const filter = v.id ? buildIdFilter(v.id, v.username ? [{ username: v.username }] : []) : { username: v.username };
          await UserModel.findOneAndUpdate(filter, clean, { upsert: true, new: true });
        }
      }

      if (Array.isArray(donors)) {
        for (const d of donors) {
          const clean = { ...d, role: 'DONOR' };
          delete clean._id;
          if (clean.password && !isBcryptHash(clean.password)) {
            clean.password = await hashPassword(clean.password);
          } else if (!clean.password) {
            delete clean.password;
          }
          if (!clean.username) {
            clean.username = (d.phone || d.email || d.name || d.id || `donor${Date.now()}`).toLowerCase().replace(/\s+/g, '');
          }
          const filter = d.id ? buildIdFilter(d.id, [{ username: clean.username }]) : { username: clean.username };
          await UserModel.findOneAndUpdate(filter, clean, { upsert: true, new: true });
        }
      }

      if (Array.isArray(destinations)) {
        for (const dest of destinations) {
          const clean = { ...dest };
          delete clean._id;
          const filter = dest.id ? buildIdFilter(dest.id) : { name: dest.name };
          await DestinationModel.findOneAndUpdate(filter, clean, { upsert: true, new: true });
        }
      }

      if (Array.isArray(corridors)) {
        for (const c of corridors) {
          const clean = { ...c };
          delete clean._id;
          await CorridorModel.findOneAndUpdate({ id: c.id }, clean, { upsert: true, new: true });
        }
      }

      if (Array.isArray(notifications)) {
        for (const n of notifications) {
          const clean = { ...n };
          delete clean._id;
          if (n.id) {
            await NotificationModel.findOneAndUpdate(buildIdFilter(n.id), clean, { upsert: true, new: true });
          }
        }
      }

      const [donationCount, volunteerCount, destinationCount] = await Promise.all([
        DonationModel.countDocuments(),
        UserModel.countDocuments({ role: 'VOLUNTEER' }),
        DestinationModel.countDocuments({ active: true })
      ]);

      return res.json({
        success: true,
        mode: 'MONGODB',
        message: 'Client state synchronized with MongoDB successfully!',
        stats: {
          donations: donationCount,
          volunteers: volunteerCount,
          destinations: destinationCount
        }
      });
    }

    // FileDB mode
    mergeFileCollection('donations', donations, (e, c) => e.id === c.id || (c.publicReference && e.publicReference === c.publicReference));
    mergeFileCollection('volunteers', volunteers, (e, v) => e.id === v.id);
    mergeFileCollection('donors', donors, (e, d) => e.id === d.id || (d.phone && e.phone === d.phone));
    mergeFileCollection('destinations', destinations, (e, d) => e.id === d.id);
    mergeFileCollection('corridors', corridors, (e, c) => e.id === c.id);
    mergeFileCollection('notifications', notifications, (e, n) => e.id === n.id);

    res.json({
      success: true,
      mode: 'FILE_DB',
      message: 'Client state synchronized with database successfully!',
      stats: {
        donations: fileDb.get('donations').length,
        volunteers: fileDb.get('volunteers').length,
        destinations: fileDb.get('destinations').length
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
