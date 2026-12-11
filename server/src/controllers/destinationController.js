import { fileDb } from '../data/fileDb.js';
import { getDBMode } from '../config/db.js';
import { DestinationModel } from '../models/Destination.js';
import { NotificationModel } from '../models/Notification.js';
import { buildIdFilter } from '../utils/idQuery.js';
import { emitRealtimeEvent } from '../realtime/socketServer.js';
import { resolveTextCoords, geocodeAddressLive } from '../utils/geoProximity.js';

export const getDestinations = async (req, res) => {
  try {
    const includeInactive = req.query.all === 'true';
    if (getDBMode() === 'MONGODB') {
      const filter = includeInactive ? {} : { active: true };
      const list = await DestinationModel.find(filter);
      return res.json(list);
    }
    const list = fileDb.get('destinations');
    res.json(includeInactive ? list : list.filter(d => d.active !== false));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const addDestination = async (req, res) => {
  try {
    const {
      id,
      name,
      type,
      zoneCategory,
      city,
      address,
      coordinates,
      estimatedPeopleCount,
      notes,
      contactPerson,
      contactPhone,
      capacityMeals
    } = req.body;

    const category = zoneCategory === 'HOTSPOT' ? 'HOTSPOT' : 'SHELTER';
    const resolvedContact = String(contactPerson || '').trim() || (category === 'HOTSPOT' ? 'Admin Marked Zone' : '');
    const resolvedPhone = String(contactPhone || '').trim() || (category === 'HOTSPOT' ? 'Admin Desk' : '');

    if (!name || !address || (category !== 'HOTSPOT' && (!resolvedContact || !resolvedPhone))) {
      return res.status(400).json({ error: 'Name, address, contact person, and phone are required.' });
    }

    const fullQuery = city && !address.toLowerCase().includes(city.toLowerCase())
      ? `${address}, ${city}, Maharashtra`
      : address;
    let resolvedCoords = coordinates && typeof coordinates.lat === 'number' && typeof coordinates.lng === 'number'
      ? coordinates
      : null;
    if (!resolvedCoords && !process.env.NODE_TEST_CONTEXT) {
      const liveHit = await geocodeAddressLive(fullQuery, { city, timeoutMs: 3000 });
      if (liveHit && typeof liveHit.lat === 'number' && typeof liveHit.lng === 'number') {
        resolvedCoords = { lat: liveHit.lat, lng: liveHit.lng };
      }
    }
    if (!resolvedCoords) {
      const coordTuple = resolveTextCoords(fullQuery, coordinates);
      resolvedCoords = coordTuple ? { lat: coordTuple[0], lng: coordTuple[1] } : coordinates;
    }
    const peopleEst = Number(estimatedPeopleCount) || Number(capacityMeals) || 50;

    const destData = {
      id: id || `${category === 'HOTSPOT' ? 'hotspot' : 'dest'}-${Date.now()}`,
      name,
      type: type || (category === 'HOTSPOT' ? 'Admin Need Hotspot' : 'Night Shelter & Community Kitchen'),
      zoneCategory: category,
      city: String(city || '').trim(),
      address,
      coordinates: resolvedCoords,
      estimatedPeopleCount: peopleEst,
      notes: String(notes || '').trim(),
      contactPerson: resolvedContact,
      contactPhone: resolvedPhone,
      capacityMeals: Number(capacityMeals) || peopleEst || 200,
      active: true
    };

    let created;
    if (getDBMode() === 'MONGODB') {
      created = await DestinationModel.create(destData);
      emitRealtimeEvent('destination:created', created);
    } else {
      created = fileDb.insert('destinations', destData);
      emitRealtimeEvent('destination:created', created);
    }

    if (category === 'HOTSPOT') {
      const notifPayload = {
        id: `notif-hs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        forRole: 'VOLUNTEER',
        title: `New Need Hotspot${city ? ` in ${city}` : ''} (~${peopleEst} people)`,
        message: `Admin marked "${name}" at ${address} where ~${peopleEst} needy people gather.${notes ? ` Note: ${notes}` : ''}`,
        read: false,
        timestamp: new Date().toISOString()
      };
      try {
        if (getDBMode() === 'MONGODB') {
          const n = await NotificationModel.create(notifPayload);
          emitRealtimeEvent('notification:created', n, 'VOLUNTEER');
        } else {
          const n = fileDb.insert('notifications', notifPayload);
          emitRealtimeEvent('notification:created', n, 'VOLUNTEER');
        }
      } catch {
        // Non-fatal notification broadcast error
      }
    }

    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const updateDestination = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    const allowed = ['name', 'type', 'zoneCategory', 'city', 'address', 'coordinates', 'notes', 'contactPerson', 'contactPhone', 'active'];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });
    if (req.body.capacityMeals !== undefined) {
      updates.capacityMeals = Number(req.body.capacityMeals) || 200;
    }
    if (req.body.estimatedPeopleCount !== undefined) {
      updates.estimatedPeopleCount = Number(req.body.estimatedPeopleCount) || 50;
    }
    if (updates.address && (!updates.coordinates || typeof updates.coordinates.lat !== 'number') && !process.env.NODE_TEST_CONTEXT) {
      const liveHit = await geocodeAddressLive(updates.address, { city: updates.city || '', timeoutMs: 3000 });
      if (liveHit && typeof liveHit.lat === 'number' && typeof liveHit.lng === 'number') {
        updates.coordinates = { lat: liveHit.lat, lng: liveHit.lng };
      }
    }

    if (getDBMode() === 'MONGODB') {
      const updated = await DestinationModel.findOneAndUpdate(buildIdFilter(id), updates, { new: true });
      if (!updated) return res.status(404).json({ error: 'Destination not found' });
      emitRealtimeEvent('destination:updated', updated);
      return res.json(updated);
    }

    const updated = fileDb.update('destinations', id, updates);
    if (!updated) return res.status(404).json({ error: 'Destination not found' });
    emitRealtimeEvent('destination:updated', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const deleteDestination = async (req, res) => {
  try {
    const { id } = req.params;
    if (getDBMode() === 'MONGODB') {
      const deleted = await DestinationModel.findOneAndDelete(buildIdFilter(id));
      if (!deleted) return res.status(404).json({ error: 'Destination not found' });
      emitRealtimeEvent('destination:deleted', { id: deleted.id || String(deleted._id) });
      return res.json({ success: true, id: deleted.id || String(deleted._id) });
    }

    const deleted = fileDb.remove('destinations', id);
    if (!deleted) return res.status(404).json({ error: 'Destination not found' });
    emitRealtimeEvent('destination:deleted', { id: deleted.id });
    res.json({ success: true, id: deleted.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
