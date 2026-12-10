import { io } from 'socket.io-client';
import { apiService } from './apiService';

const getSocketUrl = () => {
  if (typeof window === 'undefined') return '';
  const runtimeUrl = window.localStorage.getItem('annasetu_api_url');
  const envUrl = import.meta.env.VITE_API_URL;
  const base = (runtimeUrl || envUrl || '').trim().replace(/\/$/, '');
  return base || window.location.origin;
};

let socket = null;
let connected = false;
const listeners = new Map();

export const socketService = {
  connect() {
    if (typeof window === 'undefined') return null;
    if (socket) return socket;

    socket = io(getSocketUrl(), {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      auth: {
        token: apiService.getAuthToken() || ''
      }
    });

    socket.on('connect', () => {
      connected = true;
      window.dispatchEvent(new CustomEvent('annasetu:socketStatus', { detail: { connected: true } }));
    });

    socket.on('disconnect', () => {
      connected = false;
      window.dispatchEvent(new CustomEvent('annasetu:socketStatus', { detail: { connected: false } }));
    });

    // Attach registered listeners
    for (const [eventName, handlers] of listeners.entries()) {
      handlers.forEach((handler) => socket.on(eventName, handler));
    }

    return socket;
  },

  refreshAuth() {
    const token = apiService.getAuthToken() || '';
    if (socket) {
      socket.auth = { token };
      if (socket.connected) {
        socket.emit('auth:refresh', token);
      }
    }
  },

  on(eventName, handler) {
    if (!listeners.has(eventName)) {
      listeners.set(eventName, new Set());
    }
    listeners.get(eventName).add(handler);
    if (socket) {
      socket.on(eventName, handler);
    }
    return () => {
      listeners.get(eventName)?.delete(handler);
      if (socket) {
        socket.off(eventName, handler);
      }
    };
  },

  emitVolunteerLocation(payload) {
    if (socket && socket.connected) {
      socket.emit('volunteer:location', payload);
    }
  },

  isConnected() {
    return connected;
  }
};
