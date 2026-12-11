// Supports build-time VITE_API_URL (web/Capacitor APK) and runtime override in localStorage
const getApiBase = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  const runtimeUrl = typeof window !== 'undefined' ? window.localStorage.getItem('annasetu_api_url') : '';
  const base = (runtimeUrl || envUrl || '').trim().replace(/\/$/, '');
  return `${base}/api`;
};

const TOKEN_KEYS = {
  DONOR: 'annasetu_token_donor',
  VOLUNTEER: 'annasetu_token_volunteer',
  ADMIN: 'annasetu_token_admin'
};

const isAdminRouteActive = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  return path.startsWith('/admin') || hash.startsWith('#admin') || hash.startsWith('#/admin') || search.includes('admin');
};

const getActiveToken = (preferredRole = null) => {
  if (typeof window === 'undefined') return null;
  if (preferredRole && TOKEN_KEYS[preferredRole]) {
    return window.localStorage.getItem(TOKEN_KEYS[preferredRole]);
  }
  if (isAdminRouteActive()) {
    return window.localStorage.getItem(TOKEN_KEYS.ADMIN);
  }
  const activeRole = window.localStorage.getItem('annasetu_active_role') || 'DONOR';
  return (
    window.localStorage.getItem(TOKEN_KEYS[activeRole]) ||
    window.localStorage.getItem(TOKEN_KEYS.DONOR) ||
    window.localStorage.getItem(TOKEN_KEYS.VOLUNTEER) ||
    window.localStorage.getItem(TOKEN_KEYS.ADMIN)
  );
};

const getAuthHeaders = (preferredRole = null, includeJson = true) => {
  const headers = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  const token = getActiveToken(preferredRole);
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

const handleResponse = async (res) => {
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const err = new Error(errorData.error || `HTTP error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
};

export const apiService = {
  getApiBase,

  setAuthToken(role, token) {
    if (typeof window === 'undefined' || !TOKEN_KEYS[role]) return;
    if (token) {
      window.localStorage.setItem(TOKEN_KEYS[role], token);
    } else {
      window.localStorage.removeItem(TOKEN_KEYS[role]);
    }
  },

  clearAuthToken(role) {
    if (typeof window === 'undefined' || !TOKEN_KEYS[role]) return;
    window.localStorage.removeItem(TOKEN_KEYS[role]);
  },

  getAuthToken(role = null) {
    return getActiveToken(role);
  },

  // Health
  async checkHealth() {
    try {
      const res = await fetch(`${getApiBase()}/health`, { signal: AbortSignal.timeout(3000) });
      return await handleResponse(res);
    } catch {
      return { status: 'OFFLINE' };
    }
  },

  // Auth: Admin
  async loginAdmin(username, password) {
    const res = await fetch(`${getApiBase()}/auth/login-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return handleResponse(res);
  },

  async getSessionMe(role = null) {
    const res = await fetch(`${getApiBase()}/auth/me`, {
      headers: getAuthHeaders(role, false)
    });
    return handleResponse(res);
  },

  // Auth: Donors
  async registerDonor(donorData) {
    const res = await fetch(`${getApiBase()}/auth/register-donor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(donorData)
    });
    return handleResponse(res);
  },

  async loginDonor(identifier, password) {
    const res = await fetch(`${getApiBase()}/auth/login-donor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    return handleResponse(res);
  },

  async verifyDonorPassword(password) {
    const res = await fetch(`${getApiBase()}/auth/verify-donor-password`, {
      method: 'POST',
      headers: getAuthHeaders('DONOR'),
      body: JSON.stringify({ password })
    });
    return handleResponse(res);
  },

  async updateDonorProfile(id, updatedFields) {
    const res = await fetch(`${getApiBase()}/auth/donor-profile/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAuthHeaders('DONOR'),
      body: JSON.stringify(updatedFields)
    });
    return handleResponse(res);
  },

  // Auth: Volunteers
  async registerVolunteer(volData) {
    const res = await fetch(`${getApiBase()}/auth/register-volunteer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(volData)
    });
    return handleResponse(res);
  },

  async loginVolunteer(username, password) {
    const res = await fetch(`${getApiBase()}/auth/login-volunteer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return handleResponse(res);
  },

  // Donations
  async getDonations() {
    const res = await fetch(`${getApiBase()}/donations`);
    return handleResponse(res);
  },

  async getDonationById(id) {
    const res = await fetch(`${getApiBase()}/donations/${encodeURIComponent(id)}`);
    return handleResponse(res);
  },

  async createDonation(data) {
    const preferredRole = getActiveToken('DONOR') ? 'DONOR' : null;
    const res = await fetch(`${getApiBase()}/donations`, {
      method: 'POST',
      headers: getAuthHeaders(preferredRole),
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },

  async updateDonationStatus(id, status, extraData = {}, actor = 'System') {
    const res = await fetch(`${getApiBase()}/donations/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, extraData, actor })
    });
    return handleResponse(res);
  },

  // Volunteers
  async getVolunteers() {
    const res = await fetch(`${getApiBase()}/volunteers`);
    return handleResponse(res);
  },

  async updateVolunteerStatus(id, status, notes = '') {
    const res = await fetch(`${getApiBase()}/volunteers/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders('ADMIN'),
      body: JSON.stringify({ status, notes })
    });
    return handleResponse(res);
  },

  async updateVolunteerProfile(id, updatedFields) {
    const res = await fetch(`${getApiBase()}/volunteers/${encodeURIComponent(id)}/profile`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(updatedFields)
    });
    return handleResponse(res);
  },

  async toggleVolunteerAvailability(id) {
    const res = await fetch(`${getApiBase()}/volunteers/${encodeURIComponent(id)}/availability`, {
      method: 'PATCH',
      headers: getAuthHeaders('VOLUNTEER', false)
    });
    return handleResponse(res);
  },

  async deleteVolunteer(id) {
    const res = await fetch(`${getApiBase()}/volunteers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders('ADMIN', false)
    });
    return handleResponse(res);
  },

  // Destinations
  async getDestinations(includeInactive = false) {
    const url = includeInactive ? `${getApiBase()}/destinations?all=true` : `${getApiBase()}/destinations`;
    const res = await fetch(url);
    return handleResponse(res);
  },

  async addDestination(data) {
    const res = await fetch(`${getApiBase()}/destinations`, {
      method: 'POST',
      headers: getAuthHeaders('ADMIN'),
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },

  async updateDestination(id, data) {
    const res = await fetch(`${getApiBase()}/destinations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAuthHeaders('ADMIN'),
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },

  async deleteDestination(id) {
    const res = await fetch(`${getApiBase()}/destinations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders('ADMIN', false)
    });
    return handleResponse(res);
  },

  // Admin: Donors Registry
  async getDonors() {
    const res = await fetch(`${getApiBase()}/auth/donors`, {
      headers: getAuthHeaders('ADMIN', false)
    });
    return handleResponse(res);
  },

  // Notifications
  async getNotifications(role = null) {
    const url = role ? `${getApiBase()}/notifications?role=${encodeURIComponent(role)}` : `${getApiBase()}/notifications`;
    const res = await fetch(url, {
      headers: getAuthHeaders(null, false)
    });
    return handleResponse(res);
  },

  async addNotification(notif) {
    const res = await fetch(`${getApiBase()}/notifications`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(notif)
    });
    return handleResponse(res);
  },

  async markNotificationRead(id) {
    const res = await fetch(`${getApiBase()}/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      headers: getAuthHeaders(null, false)
    });
    return handleResponse(res);
  },

  async markAllNotificationsRead(role = null) {
    const res = await fetch(`${getApiBase()}/notifications/read-all`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ role })
    });
    return handleResponse(res);
  },

  // Corridors & Traffic
  async getCorridors() {
    const res = await fetch(`${getApiBase()}/corridors`);
    return handleResponse(res);
  },

  async updateCorridorTraffic(id, trafficData) {
    const res = await fetch(`${getApiBase()}/corridors/${encodeURIComponent(id)}/traffic`, {
      method: 'PATCH',
      headers: getAuthHeaders('ADMIN'),
      body: JSON.stringify(trafficData)
    });
    return handleResponse(res);
  },

  async rerouteMission(donationId, bypassRouteName, corridorName, note) {
    const res = await fetch(`${getApiBase()}/corridors/reroute`, {
      method: 'POST',
      headers: getAuthHeaders('ADMIN'),
      body: JSON.stringify({ donationId, bypassRouteName, corridorName, note })
    });
    return handleResponse(res);
  },

  async broadcastAdvisory(corridorName, message) {
    const res = await fetch(`${getApiBase()}/corridors/broadcast`, {
      method: 'POST',
      headers: getAuthHeaders('ADMIN'),
      body: JSON.stringify({ corridorName, message })
    });
    return handleResponse(res);
  },

  // Live Maps, Geocoding & Routing
  async geocodeAddress(query, city = '') {
    const cityParam = city ? `&city=${encodeURIComponent(city)}` : '';
    const res = await fetch(`${getApiBase()}/maps/geocode?q=${encodeURIComponent(query)}${cityParam}`);
    return handleResponse(res);
  },

  async suggestPlaces(query, city = '') {
    const cityParam = city ? `&city=${encodeURIComponent(city)}` : '';
    const res = await fetch(`${getApiBase()}/maps/suggest?q=${encodeURIComponent(query)}${cityParam}`);
    return handleResponse(res);
  },

  async reverseGeocode(lat, lng) {
    const res = await fetch(`${getApiBase()}/maps/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
    return handleResponse(res);
  },

  async getLiveRoute(fromLat, fromLng, toLat, toLng) {
    const res = await fetch(
      `${getApiBase()}/maps/route?fromLat=${encodeURIComponent(fromLat)}&fromLng=${encodeURIComponent(fromLng)}&toLat=${encodeURIComponent(toLat)}&toLng=${encodeURIComponent(toLng)}`
    );
    return handleResponse(res);
  },

  async getLiveLocations() {
    const res = await fetch(`${getApiBase()}/maps/live-locations`);
    return handleResponse(res);
  },

  async publishLiveLocation(payload) {
    const res = await fetch(`${getApiBase()}/maps/live-location`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  // Sync offline/localStorage state to backend database
  async syncClientData(data) {
    const res = await fetch(`${getApiBase()}/sync`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  }
};
