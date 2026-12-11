import { Server } from 'socket.io';
import { verifyToken } from '../utils/authUtils.js';

let io = null;
const liveVolunteerLocations = new Map();

export const initSocketServer = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']
    }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (token) {
      try {
        socket.user = verifyToken(token);
      } catch {
        // Allow public socket connection for non-sensitive live updates
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    socket.join('public');
    if (socket.user?.role) {
      socket.join(`role:${socket.user.role}`);
      if (socket.user.sub) {
        socket.join(`user:${socket.user.sub}`);
      }
    }

    // Send current live volunteer GPS snapshot to newly connected clients
    socket.emit('volunteer:locationsSnapshot', Array.from(liveVolunteerLocations.values()));

    socket.on('auth:refresh', (token) => {
      try {
        const decoded = verifyToken(token);
        socket.user = decoded;
        if (decoded?.role) socket.join(`role:${decoded.role}`);
        if (decoded?.sub) socket.join(`user:${decoded.sub}`);
      } catch {
        // Ignore invalid token refresh
      }
    });

    socket.on('volunteer:location', (data) => {
      const volunteerId = data?.volunteerId || socket.user?.sub;
      if (!volunteerId || typeof data?.lat !== 'number' || typeof data?.lng !== 'number') return;
      recordVolunteerLocation({
        ...data,
        volunteerId,
        name: data.name || socket.user?.name || 'Volunteer'
      });
    });
  });

  return io;
};

export const recordVolunteerLocation = (data) => {
  if (!data || !data.volunteerId || typeof data.lat !== 'number' || typeof data.lng !== 'number') {
    return null;
  }
  const ping = {
    volunteerId: data.volunteerId,
    name: data.name || 'Volunteer',
    lat: data.lat,
    lng: data.lng,
    accuracy: data.accuracy ?? null,
    heading: data.heading ?? null,
    speed: data.speed ?? null,
    donationId: data.donationId || null,
    updatedAt: new Date().toISOString()
  };
  liveVolunteerLocations.set(ping.volunteerId, ping);
  if (io) {
    io.emit('volunteer:locationUpdate', ping);
  }
  return ping;
};

export const emitRealtimeEvent = (eventName, payload, targetRole = null) => {
  if (!io) return;
  if (targetRole) {
    io.to(`role:${targetRole}`).to('role:ADMIN').emit(eventName, payload);
  } else {
    io.emit(eventName, payload);
  }
};

export const getLiveVolunteerLocations = () => Array.from(liveVolunteerLocations.values());

export const removeVolunteerLocation = (volunteerId) => {
  if (!volunteerId) return false;
  return liveVolunteerLocations.delete(volunteerId);
};
