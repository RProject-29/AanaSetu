import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { UserModel } from '../models/User.js';
import { NotificationModel } from '../models/Notification.js';
import { buildIdFilter } from '../utils/idQuery.js';
import {
  hashPassword,
  comparePassword,
  isBcryptHash,
  sanitizeUser,
  signToken
} from '../utils/authUtils.js';
import { emitRealtimeEvent } from '../realtime/socketServer.js';

export const registerDonor = async (req, res) => {
  try {
    const { id, name, phone, email, password, address, landmark, organization, org, donorType } = req.body;
    if (!name || !phone || !password) {
      return res.status(400).json({ error: 'Name, phone, and password are required.' });
    }

    const cleanName = String(name).trim();
    const cleanPhone = String(phone).trim();
    const digitsPhone = cleanPhone.replace(/[^0-9]/g, '');
    const digits10 = digitsPhone.length >= 10 ? digitsPhone.slice(-10) : digitsPhone;
    const username = (req.body.username || digits10 || cleanName.toLowerCase().replace(/\s+/g, '')).trim().toLowerCase();
    const cleanEmail = (email || '').trim().toLowerCase();
    const donorId = id || `donor-${Date.now()}`;
    const orgName = (organization || org || '').trim();
    const passwordHash = await hashPassword(String(password).trim());

    if (getDBMode() === 'MONGODB') {
      const orChecks = [{ username }, { phone: cleanPhone }];
      if (digits10 && digits10.length >= 6) {
        orChecks.push({ phone: new RegExp(`${digits10}$`) });
      }
      if (cleanEmail) orChecks.push({ email: cleanEmail });
      const existing = await UserModel.findOne({ $or: orChecks });
      if (existing) {
        return res.status(400).json({ error: 'An account with this mobile number or email already exists. Please sign in.' });
      }

      const donor = await UserModel.create({
        id: donorId,
        name: cleanName,
        username,
        password: passwordHash,
        phone: cleanPhone,
        email: cleanEmail,
        address: address || '',
        landmark: landmark || '',
        organization: orgName,
        org: orgName,
        donorType: donorType || 'Individual Annadata',
        role: 'DONOR'
      });

      const sanitized = sanitizeUser(donor);
      const token = signToken(sanitized);
      return res.status(201).json({ success: true, donor: sanitized, token });
    }

    // FileDB
    const donors = fileDb.get('donors');
    const existing = donors.find(d => {
      const dDigits = String(d.phone || '').replace(/[^0-9]/g, '').slice(-10);
      return (
        d.phone === cleanPhone ||
        (digits10 && dDigits && dDigits === digits10) ||
        (cleanEmail && d.email && d.email.toLowerCase() === cleanEmail) ||
        (d.username && d.username.toLowerCase() === username)
      );
    });
    if (existing) {
      return res.status(400).json({ error: 'An account with this mobile number or email already exists. Please sign in.' });
    }

    const newDonor = fileDb.insert('donors', {
      id: donorId,
      name: cleanName,
      username,
      password: passwordHash,
      phone: cleanPhone,
      email: cleanEmail,
      address: address || '',
      landmark: landmark || '',
      organization: orgName,
      org: orgName,
      donorType: donorType || 'Individual Annadata',
      role: 'DONOR'
    });

    const sanitized = sanitizeUser(newDonor);
    const token = signToken(sanitized);
    res.status(201).json({ success: true, donor: sanitized, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const loginDonor = async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username, email, or phone and password are required.' });
    }

    const cleanId = identifier.trim().toLowerCase();
    const digitsId = cleanId.replace(/[^0-9]/g, '');
    const digits10 = digitsId.length >= 10 ? digitsId.slice(-10) : digitsId;
    const cleanPass = String(password).trim();

    if (getDBMode() === 'MONGODB') {
      const orChecks = [
        { username: cleanId },
        { email: cleanId },
        { phone: identifier.trim() },
        { name: new RegExp(`^${cleanId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      ];
      if (digitsId) {
        orChecks.push({ username: digitsId });
      }
      if (digits10 && digits10.length >= 6) {
        orChecks.push({ username: digits10 });
        orChecks.push({ phone: new RegExp(`${digits10.split('').join('[-\\s]*')}$`) });
      }
      const donor = await UserModel.findOne({
        role: 'DONOR',
        $or: orChecks
      });

      if (!donor || !(await comparePassword(cleanPass, donor.password))) {
        return res.status(401).json({ error: 'Invalid donor credentials. Please check your username/password.' });
      }

      if (!isBcryptHash(donor.password)) {
        donor.password = await hashPassword(cleanPass);
        await donor.save();
      }

      const sanitized = sanitizeUser(donor);
      const token = signToken(sanitized);
      return res.json({ success: true, donor: sanitized, token });
    }

    // FileDB
    const donors = fileDb.get('donors');
    const matched = donors.find(d => {
      const dDigits = String(d.phone || '').replace(/[^0-9]/g, '');
      const d10 = dDigits.length >= 10 ? dDigits.slice(-10) : dDigits;
      return (
        (d.username && d.username.toLowerCase() === cleanId) ||
        (d.email && d.email.toLowerCase() === cleanId) ||
        (digitsId && dDigits && dDigits === digitsId) ||
        (digits10 && d10 && d10 === digits10) ||
        (d.name && d.name.toLowerCase() === cleanId)
      );
    });

    if (!matched || !(await comparePassword(cleanPass, matched.password))) {
      return res.status(401).json({ error: 'Invalid donor credentials. Please check your username/password.' });
    }

    if (!isBcryptHash(matched.password)) {
      const hashed = await hashPassword(cleanPass);
      fileDb.update('donors', matched.id, { password: hashed });
    }

    const sanitized = sanitizeUser({ ...matched, role: matched.role || 'DONOR' });
    const token = signToken(sanitized);
    res.json({ success: true, donor: sanitized, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const verifyDonorPassword = async (req, res) => {
  try {
    const { password } = req.body;
    const donorId = req.user?.sub;
    if (!donorId || !password) {
      return res.status(400).json({ valid: false, error: 'Password is required.' });
    }

    if (getDBMode() === 'MONGODB') {
      const donor = await UserModel.findOne({ ...buildIdFilter(donorId), role: 'DONOR' });
      const valid = donor ? await comparePassword(password.trim(), donor.password) : false;
      return res.json({ valid });
    }

    const donor = fileDb.findById('donors', donorId);
    const valid = donor ? await comparePassword(password.trim(), donor.password) : false;
    res.json({ valid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const updateDonorProfile = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user && req.user.role !== 'ADMIN' && req.user.sub !== id) {
      return res.status(403).json({ error: 'You can only update your own donor profile.' });
    }

    const updateFields = { ...req.body };
    delete updateFields._id;
    delete updateFields.role;

    if (updateFields.password) {
      updateFields.password = await hashPassword(updateFields.password);
    }

    if (updateFields.org && !updateFields.organization) {
      updateFields.organization = updateFields.org;
    } else if (updateFields.organization && !updateFields.org) {
      updateFields.org = updateFields.organization;
    }

    if (getDBMode() === 'MONGODB') {
      const donor = await UserModel.findOneAndUpdate(
        { ...buildIdFilter(id), role: 'DONOR' },
        updateFields,
        { new: true }
      );
      if (!donor) return res.status(404).json({ error: 'Donor not found' });
      return res.json({ success: true, donor: sanitizeUser(donor) });
    }

    const updated = fileDb.update('donors', id, updateFields);
    if (!updated) return res.status(404).json({ error: 'Donor not found' });
    res.json({ success: true, donor: sanitizeUser(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const registerVolunteer = async (req, res) => {
  try {
    const {
      id,
      name,
      phone,
      password,
      username,
      email,
      age,
      gender,
      workingSuitableTime,
      transportType,
      preferableRoute,
      serviceAreas,
      maximumDistanceKm,
      idDocumentType,
      idDocumentNumber,
      idDocumentPreview
    } = req.body;
    if (!name || !phone || !password) {
      return res.status(400).json({ error: 'Name, phone, and password are required.' });
    }

    const cleanUser = (username || name.toLowerCase().replace(/\s+/g, '')).trim();
    const passwordHash = await hashPassword(password);

    const volunteerPayload = {
      id: id || `vol-${Date.now()}`,
      name,
      username: cleanUser,
      password: passwordHash,
      phone,
      email: email || '',
      age,
      gender,
      workingSuitableTime,
      role: 'VOLUNTEER',
      status: 'PENDING',
      transportType: transportType || 'Two-Wheeler (with insulated crate)',
      preferableRoute: preferableRoute || 'Pune / Maharashtra Regional Corridor',
      serviceAreas: serviceAreas || ['Maharashtra'],
      maximumDistanceKm: maximumDistanceKm || 10,
      isAvailable: false,
      idDocumentType: idDocumentType || 'Govt ID',
      idDocumentNumber: idDocumentNumber || 'DOC-2026-9481',
      idDocumentPreview: idDocumentPreview || 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=400&auto=format&fit=crop&q=60',
      completedRescues: 0,
      mealsDistributed: 0,
      hoursVolunteered: 0,
      rating: 5.0,
      rewardPoints: 100,
      tier: 'Registered Novice',
      joinedDate: new Date().toISOString().split('T')[0],
      badges: [{ id: 'b0', title: 'Registered Volunteer', icon: '🌱', desc: 'Completed background registration & ID upload' }]
    };

    let createdVol;
    if (getDBMode() === 'MONGODB') {
      const existing = await UserModel.findOne({ username: cleanUser });
      if (existing) {
        return res.status(400).json({ error: 'A volunteer with this username already exists.' });
      }
      createdVol = await UserModel.create(volunteerPayload);
    } else {
      const existing = fileDb.get('volunteers').find(v => v.username && v.username.toLowerCase() === cleanUser.toLowerCase());
      if (existing) {
        return res.status(400).json({ error: 'A volunteer with this username already exists.' });
      }
      createdVol = fileDb.insert('volunteers', volunteerPayload);
    }

    const sanitized = sanitizeUser(createdVol);
    const token = signToken(sanitized);
    emitRealtimeEvent('volunteer:updated', sanitized);

    // Notify Admin Panel about pending KYC verification request
    try {
      const notifPayload = {
        id: `notif-vol-reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        forRole: 'ADMIN',
        volunteerId: sanitized.id,
        title: 'New Volunteer Application (KYC Pending)',
        message: `${sanitized.name} applied with ${sanitized.idDocumentType || 'Govt ID'}. Verify in Sevak Fleet before they can accept rescues.`,
        read: false,
        timestamp: new Date().toISOString()
      };
      if (getDBMode() === 'MONGODB') {
        const n = await NotificationModel.create(notifPayload);
        emitRealtimeEvent('notification:created', n, 'ADMIN');
      } else {
        const n = fileDb.insert('notifications', notifPayload);
        emitRealtimeEvent('notification:created', n, 'ADMIN');
      }
    } catch {
      // Non-fatal notification error
    }

    res.status(201).json({ success: true, volunteer: sanitized, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const loginVolunteer = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const cleanUser = username.trim().toLowerCase();
    const digitsUser = cleanUser.replace(/[^0-9]/g, '');
    const cleanPass = password.trim();

    if (getDBMode() === 'MONGODB') {
      const vol = await UserModel.findOne({
        role: 'VOLUNTEER',
        $or: [{ username: cleanUser }, { email: cleanUser }, { phone: username.trim() }]
      });

      if (!vol || !(await comparePassword(cleanPass, vol.password))) {
        return res.status(401).json({ error: 'Invalid volunteer credentials.' });
      }

      if (!isBcryptHash(vol.password)) {
        vol.password = await hashPassword(cleanPass);
        await vol.save();
      }

      const sanitized = sanitizeUser(vol);
      const token = signToken(sanitized);
      return res.json({ success: true, volunteer: sanitized, token });
    }

    const volunteers = fileDb.get('volunteers');
    const matched = volunteers.find(v =>
      (v.username && v.username.toLowerCase() === cleanUser) ||
      (v.email && v.email.toLowerCase() === cleanUser) ||
      (digitsUser && v.phone && v.phone.replace(/[^0-9]/g, '') === digitsUser)
    );

    if (!matched || !(await comparePassword(cleanPass, matched.password))) {
      return res.status(401).json({ error: 'Invalid volunteer credentials.' });
    }

    if (!isBcryptHash(matched.password)) {
      const hashed = await hashPassword(cleanPass);
      fileDb.update('volunteers', matched.id, { password: hashed });
    }

    const sanitized = sanitizeUser({ ...matched, role: matched.role || 'VOLUNTEER' });
    const token = signToken(sanitized);
    res.json({ success: true, volunteer: sanitized, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const loginAdmin = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Admin username and password are required.' });
    }

    const expectedUser = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
    const expectedPass = process.env.ADMIN_PASSWORD || 'admin123';

    const userMatch = username.trim().toLowerCase() === expectedUser;
    const passMatch = await comparePassword(password.trim(), expectedPass);

    if (!userMatch || !passMatch) {
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }

    const adminProfile = {
      id: 'admin-01',
      name: 'AnnaSetu Operations Commander',
      username: expectedUser,
      role: 'ADMIN'
    };

    const token = signToken(adminProfile);
    res.json({ success: true, admin: adminProfile, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const getCurrentSession = async (req, res) => {
  try {
    const sub = req.user?.sub;
    const role = req.user?.role;
    if (sub && role && role !== 'ADMIN') {
      if (getDBMode() === 'MONGODB') {
        const userDoc = await UserModel.findOne(buildIdFilter(sub));
        if (userDoc) {
          return res.json({ success: true, user: sanitizeUser(userDoc) });
        }
      } else {
        const collection = role === 'DONOR' ? 'donors' : 'volunteers';
        const found = fileDb.findById(collection, sub);
        if (found) {
          return res.json({ success: true, user: sanitizeUser(found) });
        }
      }
    }
    res.json({ success: true, user: req.user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const getDonors = async (req, res) => {
  try {
    if (getDBMode() === 'MONGODB') {
      const list = await UserModel.find({ role: 'DONOR' }).select('-password').sort({ createdAt: -1 });
      return res.json(list);
    }
    const list = fileDb.get('donors').map(sanitizeUser);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
