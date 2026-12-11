import {
  INITIAL_DONATIONS,
  INITIAL_DESTINATIONS,
  INITIAL_VOLUNTEERS,
  INITIAL_NOTIFICATIONS
} from './mockData';
import { ROLES, VOLUNTEER_STATUS } from '../constants/roles';
import { DONATION_STATUS } from '../constants/donationStatus';
import { apiService } from './apiService';
import { socketService } from './socketService';
import { MAHARASHTRA_DEFAULT_CORRIDORS, MAHARASHTRA_CITIES } from '../constants/maharashtraCities';

const STORAGE_KEYS = {
  DONATIONS: 'annasetu_donations',
  DESTINATIONS: 'annasetu_destinations',
  VOLUNTEERS: 'annasetu_volunteers',
  NOTIFICATIONS: 'annasetu_notifications',
  ACTIVE_ROLE: 'annasetu_active_role',
  ACTIVE_VOLUNTEER_ID: 'annasetu_active_volunteer_id',
  VOLUNTEER_LOGGED_IN: 'annasetu_volunteer_logged_in',
  DONOR_USER: 'annasetu_donor_user',
  DONOR_USERS_LIST: 'annasetu_donor_users_list',
  DONOR_POPUP_SEEN: 'annasetu_donor_popup_seen',
  CORRIDORS: 'annasetu_corridors',
  ADMIN_USER: 'annasetu_admin_user',
  LIVE_LOCATIONS: 'annasetu_live_locations',
  SELECTED_CITY: 'annasetu_selected_city'
};

export const DEFAULT_CORRIDORS = MAHARASHTRA_DEFAULT_CORRIDORS;

let backendStatus = { status: 'CHECKING', databaseMode: 'UNKNOWN' };

export const DEFAULT_DONORS = [];

const CLEAN_DATA_VERSION = 'annasetu_clean_v3';

const notifyChange = () => {
  window.dispatchEvent(new CustomEvent('annasetu:stateChange'));
};

export const storageService = {
  // Initialize storage & sync with backend database
  init() {
    if (typeof window !== 'undefined' && localStorage.getItem(CLEAN_DATA_VERSION) !== 'true') {
      [
        STORAGE_KEYS.DONATIONS,
        STORAGE_KEYS.DESTINATIONS,
        STORAGE_KEYS.VOLUNTEERS,
        STORAGE_KEYS.NOTIFICATIONS,
        STORAGE_KEYS.CORRIDORS,
        STORAGE_KEYS.DONOR_USERS_LIST,
        STORAGE_KEYS.DONOR_USER,
        STORAGE_KEYS.ACTIVE_VOLUNTEER_ID,
        STORAGE_KEYS.LIVE_LOCATIONS,
        STORAGE_KEYS.VOLUNTEER_LOGGED_IN
      ].forEach((k) => localStorage.removeItem(k));
      apiService.clearAuthToken('DONOR');
      apiService.clearAuthToken('VOLUNTEER');
      localStorage.setItem(CLEAN_DATA_VERSION, 'true');
    }

    if (!localStorage.getItem(STORAGE_KEYS.DONATIONS)) {
      localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(INITIAL_DONATIONS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.DESTINATIONS)) {
      localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(INITIAL_DESTINATIONS));
    }
    
    // Check if stored volunteers need upgrading with credentials & extra fields
    const storedVols = localStorage.getItem(STORAGE_KEYS.VOLUNTEERS);
    if (!storedVols) {
      localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(INITIAL_VOLUNTEERS));
    } else {
      try {
        const parsed = JSON.parse(storedVols);
        if (!parsed[0] || !parsed[0].username) {
          localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(INITIAL_VOLUNTEERS));
        }
      } catch {
        localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(INITIAL_VOLUNTEERS));
      }
    }

    // Default registered food donors list
    if (!localStorage.getItem(STORAGE_KEYS.DONOR_USERS_LIST)) {
      localStorage.setItem(STORAGE_KEYS.DONOR_USERS_LIST, JSON.stringify(DEFAULT_DONORS));
    }

    if (!localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS)) {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(INITIAL_NOTIFICATIONS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CORRIDORS)) {
      localStorage.setItem(STORAGE_KEYS.CORRIDORS, JSON.stringify(DEFAULT_CORRIDORS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ACTIVE_ROLE)) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.DONOR);
    }
    if (!localStorage.getItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID)) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID, '');
    }
    if (localStorage.getItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN) === null) {
      localStorage.setItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN, apiService.getAuthToken('VOLUNTEER') ? 'true' : 'false');
    }

    // Connect and sync with Node.js Express backend and MongoDB/FileDB
    this.initRealtimeSocket();
    this.syncWithBackend();
    this.startAutoSync(15000);

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', () => this.syncWithBackend());
      window.addEventListener('storage', (e) => {
        if (!e.key || e.key.startsWith('annasetu_')) {
          notifyChange();
        }
      });
    }
  },

  socketInitialized: false,

  initRealtimeSocket() {
    if (typeof window === 'undefined' || this.socketInitialized) return;
    this.socketInitialized = true;
    socketService.connect();

    const upsertById = (storageKey, fallbackList, item, prepend = false) => {
      if (!item) return;
      let list = fallbackList;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) list = JSON.parse(raw);
      } catch {
        list = fallbackList;
      }
      const idx = list.findIndex(e => (item.id && e.id === item.id) || (item._id && e._id === item._id));
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...item };
      } else if (prepend) {
        list.unshift(item);
      } else {
        list.push(item);
      }
      localStorage.setItem(storageKey, JSON.stringify(list));
      notifyChange();
    };

    socketService.on('donation:created', (donation) => upsertById(STORAGE_KEYS.DONATIONS, INITIAL_DONATIONS, donation, true));
    socketService.on('donation:updated', (donation) => upsertById(STORAGE_KEYS.DONATIONS, INITIAL_DONATIONS, donation, true));
    socketService.on('volunteer:updated', (vol) => upsertById(STORAGE_KEYS.VOLUNTEERS, INITIAL_VOLUNTEERS, vol, false));
    socketService.on('volunteer:deleted', ({ id }) => {
      this._purgeVolunteerFromLocalCache(id);
    });
    socketService.on('destination:created', (dest) => upsertById(STORAGE_KEYS.DESTINATIONS, INITIAL_DESTINATIONS, dest, false));
    socketService.on('destination:updated', (dest) => upsertById(STORAGE_KEYS.DESTINATIONS, INITIAL_DESTINATIONS, dest, false));
    socketService.on('destination:deleted', ({ id }) => {
      if (!id) return;
      const list = this.getDestinations().filter(d => d.id !== id && d._id !== id);
      localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(list));
      notifyChange();
    });
    socketService.on('corridor:updated', (corridor) => upsertById(STORAGE_KEYS.CORRIDORS, DEFAULT_CORRIDORS, corridor, false));
    socketService.on('notification:created', (notif) => upsertById(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS, notif, true));
    socketService.on('notification:updated', (notif) => {
      if (!notif?.id) return;
      const list = this.getNotifications();
      const updated = list.map(n => (n.id === notif.id ? { ...n, ...notif } : n));
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));
      notifyChange();
    });

    socketService.on('volunteer:locationsSnapshot', (pings) => {
      if (!Array.isArray(pings)) return;
      const map = {};
      pings.forEach(p => {
        if (p?.volunteerId) map[p.volunteerId] = p;
      });
      localStorage.setItem(STORAGE_KEYS.LIVE_LOCATIONS, JSON.stringify(map));
      notifyChange();
    });

    socketService.on('volunteer:locationUpdate', (ping) => {
      if (!ping?.volunteerId) return;
      const map = this.getLiveVolunteerLocations();
      map[ping.volunteerId] = ping;
      localStorage.setItem(STORAGE_KEYS.LIVE_LOCATIONS, JSON.stringify(map));
      notifyChange();
    });

    window.addEventListener('annasetu:socketStatus', (e) => {
      const isLive = Boolean(e?.detail?.connected);
      this.stopAutoSync();
      this.startAutoSync(isLive ? 15000 : 4000);
    });
  },

  getLiveVolunteerLocations() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.LIVE_LOCATIONS);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  },

  sendVolunteerGpsPing(volunteerId, name, lat, lng, extra = {}) {
    if (!volunteerId || typeof lat !== 'number' || typeof lng !== 'number') return;
    const accuracy = typeof extra === 'number' ? extra : extra?.accuracy ?? null;
    const ping = {
      volunteerId,
      name,
      lat,
      lng,
      accuracy,
      speed: typeof extra === 'object' ? extra?.speed ?? null : null,
      heading: typeof extra === 'object' ? extra?.heading ?? null : null,
      donationId: typeof extra === 'object' ? extra?.donationId ?? null : null,
      updatedAt: new Date().toISOString()
    };
    const map = this.getLiveVolunteerLocations();
    map[volunteerId] = ping;
    localStorage.setItem(STORAGE_KEYS.LIVE_LOCATIONS, JSON.stringify(map));
    socketService.emitVolunteerLocation(ping);
    if (apiService.getAuthToken('VOLUNTEER') || apiService.getAuthToken('ADMIN')) {
      apiService.publishLiveLocation(ping).catch(() => {});
    }
    notifyChange();
  },

  syncTimer: null,

  startAutoSync(intervalMs = 15000) {
    if (typeof window === 'undefined' || this.syncTimer) return;
    this.syncTimer = setInterval(() => {
      this.syncWithBackend();
    }, intervalMs);
  },

  stopAutoSync() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  },

  async syncWithBackend() {
    try {
      const health = await apiService.checkHealth();
      backendStatus = health;

      if (health.status === 'ONLINE') {
        // Hydrate active Donor session from JWT if local user object is missing
        if (apiService.getAuthToken('DONOR') && !this.getDonorUser()) {
          const meRes = await apiService.getSessionMe('DONOR').catch(() => null);
          if (meRes?.success && meRes.user) {
            const hydrated = {
              ...meRes.user,
              org: meRes.user.org || meRes.user.organization || '',
              isLoggedIn: true
            };
            localStorage.setItem(STORAGE_KEYS.DONOR_USER, JSON.stringify(hydrated));
            localStorage.setItem(STORAGE_KEYS.DONOR_POPUP_SEEN, 'true');
            notifyChange();
          }
        }

        // Fetch latest from backend database
        const [serverDonations, serverVolunteers, serverDestinations, serverNotifs, serverCorridors, serverLiveLocs] = await Promise.all([
          apiService.getDonations().catch(() => null),
          apiService.getVolunteers().catch(() => null),
          apiService.getDestinations().catch(() => null),
          apiService.getNotifications().catch(() => null),
          apiService.getCorridors().catch(() => null),
          apiService.getLiveLocations().catch(() => null)
        ]);

        let hasChange = false;

        if (Array.isArray(serverDonations)) {
          const currentDonations = this.getDonations();
          const pendingLocal = currentDonations.filter(
            d => d._pendingSync && !serverDonations.some(sd => sd.id === d.id || (sd.publicReference && sd.publicReference === d.publicReference))
          );

          // Automatically retry syncing any offline/failed-on-transient-error local donations back to MongoDB
          if (pendingLocal.length > 0 && (apiService.getAuthToken('DONOR') || apiService.getAuthToken('ADMIN'))) {
            for (const pendingItem of pendingLocal) {
              const payload = { ...pendingItem };
              delete payload._pendingSync;
              apiService.createDonation(payload).then((res) => {
                const syncedRecord = res?.donation || res;
                if (syncedRecord?.id) {
                  const latest = this.getDonations();
                  const updatedList = latest.map(item =>
                    item.id === pendingItem.id ? { ...item, ...syncedRecord, _pendingSync: false } : item
                  );
                  localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(updatedList));
                  notifyChange();
                }
              }).catch(() => {});
            }
          }

          const mergedDonations = [...pendingLocal, ...serverDonations];
          const currentDonationsRaw = localStorage.getItem(STORAGE_KEYS.DONATIONS);
          const mergedDonationsRaw = JSON.stringify(mergedDonations);
          if (currentDonationsRaw !== mergedDonationsRaw) {
            localStorage.setItem(STORAGE_KEYS.DONATIONS, mergedDonationsRaw);
            hasChange = true;
          }
        }

        if (Array.isArray(serverVolunteers)) {
          const currentVolunteersRaw = localStorage.getItem(STORAGE_KEYS.VOLUNTEERS);
          const serverVolunteersRaw = JSON.stringify(serverVolunteers);
          if (currentVolunteersRaw !== serverVolunteersRaw) {
            localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, serverVolunteersRaw);
            hasChange = true;
          }
        }

        if (Array.isArray(serverDestinations)) {
          const currentDestsRaw = localStorage.getItem(STORAGE_KEYS.DESTINATIONS);
          const serverDestsRaw = JSON.stringify(serverDestinations);
          if (currentDestsRaw !== serverDestsRaw) {
            localStorage.setItem(STORAGE_KEYS.DESTINATIONS, serverDestsRaw);
            hasChange = true;
          }
        }

        if (Array.isArray(serverNotifs) && (serverNotifs.length > 0 || apiService.getAuthToken())) {
          const currentNotifsRaw = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
          const serverNotifsRaw = JSON.stringify(serverNotifs);
          if (currentNotifsRaw !== serverNotifsRaw) {
            localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, serverNotifsRaw);
            hasChange = true;
          }
        }

        if (Array.isArray(serverCorridors) && serverCorridors.length > 0) {
          const currentCorridors = this.getCorridors();
          const mergedCorridors = serverCorridors.map(sc => {
            const localFallback = DEFAULT_CORRIDORS.find(dc => dc.id === sc.id) || currentCorridors.find(cc => cc.id === sc.id) || {};
            return { ...localFallback, ...sc };
          });
          const currentCorridorsRaw = localStorage.getItem(STORAGE_KEYS.CORRIDORS);
          const mergedCorridorsRaw = JSON.stringify(mergedCorridors);
          if (currentCorridorsRaw !== mergedCorridorsRaw) {
            localStorage.setItem(STORAGE_KEYS.CORRIDORS, mergedCorridorsRaw);
            hasChange = true;
          }
        }

        if (Array.isArray(serverLiveLocs) && serverLiveLocs.length > 0) {
          const currentMap = this.getLiveVolunteerLocations();
          const mergedMap = { ...currentMap };
          serverLiveLocs.forEach(p => {
            if (p?.volunteerId) mergedMap[p.volunteerId] = p;
          });
          const prevRaw = localStorage.getItem(STORAGE_KEYS.LIVE_LOCATIONS);
          const nextRaw = JSON.stringify(mergedMap);
          if (prevRaw !== nextRaw) {
            localStorage.setItem(STORAGE_KEYS.LIVE_LOCATIONS, nextRaw);
            hasChange = true;
          }
        }

        if (hasChange) {
          notifyChange();
        }
      }
    } catch (err) {
      backendStatus = { status: 'OFFLINE' };
    }
  },

  getBackendStatus() {
    return backendStatus;
  },

  // Role & Persona Management
  getActiveRole() {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_ROLE) || ROLES.DONOR;
  },

  setActiveRole(role, volunteerId = null) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, role);
    if (volunteerId) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID, volunteerId);
    }
    notifyChange();
  },

  getActiveVolunteerId() {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID) || '';
  },

  // Volunteer Authentication State
  isVolunteerLoggedIn() {
    return localStorage.getItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN) === 'true' && Boolean(apiService.getAuthToken('VOLUNTEER'));
  },

  async loginVolunteer(username, password) {
    const cleanUser = (username || '').trim();
    const cleanPass = (password || '').trim();

    try {
      const apiRes = await apiService.loginVolunteer(cleanUser, cleanPass);
      if (apiRes?.success && apiRes.volunteer) {
        if (apiRes.token) {
          apiService.setAuthToken('VOLUNTEER', apiRes.token);
        }
        const vol = { ...apiRes.volunteer };
        delete vol.password;
        const list = this.getVolunteers();
        const idx = list.findIndex(v => v.id === vol.id || (v.username && v.username === vol.username));
        if (idx >= 0) list[idx] = { ...list[idx], ...vol };
        else list.push(vol);
        localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(list));
        localStorage.setItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN, 'true');
        localStorage.setItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID, vol.id);
        localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.VOLUNTEER);
        socketService.refreshAuth();
        notifyChange();
        return { success: true, volunteer: vol };
      }
    } catch (err) {
      if (err.status === 401) {
        return { success: false, error: err.message || 'Invalid volunteer credentials.' };
      }
      console.warn('[StorageService] Volunteer API login unreachable, falling back to local cache:', err.message);
    }

    const list = this.getVolunteers();
    const lowerUser = cleanUser.toLowerCase();
    const matched = list.find(v =>
      ((v.username && v.username.toLowerCase() === lowerUser) ||
       (v.email && v.email.toLowerCase() === lowerUser)) &&
      (v.password === cleanPass)
    );

    if (matched) {
      const cleanMatched = { ...matched };
      delete cleanMatched.password;
      localStorage.setItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN, 'true');
      localStorage.setItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID, cleanMatched.id);
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.VOLUNTEER);
      notifyChange();
      return { success: true, volunteer: cleanMatched };
    }

    return { success: false, error: 'Invalid volunteer credentials. Try aarav / aarav123 or priya / priya123.' };
  },

  logoutVolunteer() {
    localStorage.setItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN, 'false');
    apiService.clearAuthToken('VOLUNTEER');
    socketService.refreshAuth();
    notifyChange();
  },

  // Admin Authentication State
  getAdminUser() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ADMIN_USER);
      if (!data || !apiService.getAuthToken('ADMIN')) return null;
      return JSON.parse(data);
    } catch {
      return null;
    }
  },

  isAdminLoggedIn() {
    return Boolean(this.getAdminUser() && apiService.getAuthToken('ADMIN'));
  },

  async loginAdmin(username, password) {
    try {
      const res = await apiService.loginAdmin(username, password);
      if (res?.success && res.token && res.admin) {
        apiService.setAuthToken('ADMIN', res.token);
        localStorage.setItem(STORAGE_KEYS.ADMIN_USER, JSON.stringify(res.admin));
        socketService.refreshAuth();
        notifyChange();
        return { success: true, admin: res.admin };
      }
      return { success: false, error: 'Invalid admin credentials.' };
    } catch (err) {
      return { success: false, error: err.message || 'Admin login failed.' };
    }
  },

  logoutAdmin() {
    localStorage.removeItem(STORAGE_KEYS.ADMIN_USER);
    apiService.clearAuthToken('ADMIN');
    socketService.refreshAuth();
    notifyChange();
  },

  getCurrentVolunteer() {
    const list = this.getVolunteers();
    const currentId = this.getActiveVolunteerId();
    return list.find(v => v.id === currentId) || list[0];
  },

  // Donor Authentication & Registration State
  getRegisteredDonors() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DONOR_USERS_LIST);
      return data ? JSON.parse(data) : DEFAULT_DONORS;
    } catch {
      return DEFAULT_DONORS;
    }
  },

  getDonorUser() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DONOR_USER);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  isDonorLoggedIn() {
    const donor = this.getDonorUser();
    return Boolean(donor && donor.name && donor.isLoggedIn !== false);
  },

  async registerDonor(donorData) {
    const cleanPhone = (donorData.phone || '').trim();
    const cleanEmail = (donorData.email || '').trim().toLowerCase();
    const cleanName = (donorData.name || '').trim();
    const cleanPass = String(donorData.password || '').trim();

    if (!cleanName || !cleanPhone) {
      return { success: false, error: 'Please provide your full name and mobile number.' };
    }
    if (!cleanPass || cleanPass.length < 4) {
      return { success: false, error: 'Password must be at least 4 characters long.' };
    }

    const fallbackId = `donor-${Date.now()}`;
    const address = donorData.address?.trim() || 'Maharashtra, India';
    const landmark = donorData.landmark?.trim() || '';
    const org = donorData.org?.trim() || '';

    try {
      const apiRes = await apiService.registerDonor({
        id: fallbackId,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        password: cleanPass,
        address,
        landmark,
        organization: org,
        org
      });

      if (apiRes?.success && apiRes.donor) {
        if (apiRes.token) {
          apiService.setAuthToken('DONOR', apiRes.token);
        }
        const savedDonor = {
          ...apiRes.donor,
          org: apiRes.donor.org || apiRes.donor.organization || org,
          isLoggedIn: true
        };
        delete savedDonor.password;

        const donors = this.getRegisteredDonors();
        const filtered = donors.filter(d => d.id !== savedDonor.id && d.phone !== savedDonor.phone);
        localStorage.setItem(STORAGE_KEYS.DONOR_USERS_LIST, JSON.stringify([savedDonor, ...filtered]));
        localStorage.setItem(STORAGE_KEYS.DONOR_USER, JSON.stringify(savedDonor));
        localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.DONOR);
        localStorage.setItem(STORAGE_KEYS.DONOR_POPUP_SEEN, 'true');
        localStorage.setItem('annasetu_first_visit_popup_v2_seen', 'true');
        socketService.refreshAuth();
        notifyChange();
        return { success: true, donor: savedDonor };
      }
    } catch (err) {
      // Real backend validation/duplicate error: surface immediately rather than creating a broken local-only account
      if (err.status && err.status >= 400 && err.status < 500) {
        return {
          success: false,
          error: err.message || 'An account with this mobile number or email already exists. Please use Sign In.'
        };
      }
      console.warn('[StorageService] Donor registration API unreachable, storing locally:', err.message);
    }

    // Offline fallback only when backend server is unreachable
    const donors = this.getRegisteredDonors();
    const digits10 = cleanPhone.replace(/\D/g, '').slice(-10);
    const existing = donors.find(d => {
      const d10 = String(d.phone || '').replace(/\D/g, '').slice(-10);
      return (digits10 && d10 === digits10) || (cleanEmail && d.email && d.email.toLowerCase() === cleanEmail);
    });
    if (existing) {
      return { success: false, error: 'A donor account with this mobile number or email already exists. Please sign in.' };
    }

    const newDonor = {
      id: fallbackId,
      name: cleanName,
      org,
      phone: cleanPhone,
      email: cleanEmail,
      address,
      landmark,
      password: cleanPass,
      registeredAt: new Date().toISOString(),
      isLoggedIn: true
    };
    localStorage.setItem(STORAGE_KEYS.DONOR_USERS_LIST, JSON.stringify([newDonor, ...donors]));
    localStorage.setItem(STORAGE_KEYS.DONOR_USER, JSON.stringify(newDonor));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.DONOR);
    localStorage.setItem(STORAGE_KEYS.DONOR_POPUP_SEEN, 'true');
    notifyChange();
    return { success: true, donor: newDonor };
  },

  async loginDonor(identifier, password) {
    if (typeof identifier === 'object' && identifier !== null) {
      const data = identifier;
      const cleanIdent = (data.phone || data.email || data.name || '').trim();
      const cleanPass = (data.password || '').trim();
      return this.authenticateDonor(cleanIdent, cleanPass, data);
    }
    return this.authenticateDonor(identifier, password);
  },

  async authenticateDonor(identifier, password, fallbackData = null) {
    const cleanIdent = (identifier || '').trim();
    const cleanPass = (password || '').trim();

    try {
      const apiRes = await apiService.loginDonor(cleanIdent, cleanPass);
      if (apiRes?.success && apiRes.donor) {
        if (apiRes.token) {
          apiService.setAuthToken('DONOR', apiRes.token);
        }
        const activeUser = {
          ...apiRes.donor,
          org: apiRes.donor.org || apiRes.donor.organization || '',
          isLoggedIn: true
        };
        delete activeUser.password;
        const donors = this.getRegisteredDonors();
        const idx = donors.findIndex(d => d.id === activeUser.id || (d.phone && d.phone === activeUser.phone));
        if (idx >= 0) donors[idx] = { ...donors[idx], ...activeUser };
        else donors.unshift(activeUser);
        localStorage.setItem(STORAGE_KEYS.DONOR_USERS_LIST, JSON.stringify(donors));
        localStorage.setItem(STORAGE_KEYS.DONOR_USER, JSON.stringify(activeUser));
        localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.DONOR);
        localStorage.setItem(STORAGE_KEYS.DONOR_POPUP_SEEN, 'true');
        localStorage.setItem('annasetu_first_visit_popup_v2_seen', 'true');
        socketService.refreshAuth();
        notifyChange();
        return { success: true, donor: activeUser };
      }
    } catch (err) {
      if (err.status === 401) {
        return { success: false, error: err.message || 'Incorrect donor phone/name or password.' };
      }
      console.warn('[StorageService] Donor API login unreachable, checking local cache:', err.message);
    }

    const donors = this.getRegisteredDonors();
    const cleanId = cleanIdent.toLowerCase();
    const digits10 = cleanId.replace(/\D/g, '').slice(-10);

    const matched = donors.find(d => {
      const d10 = String(d.phone || '').replace(/\D/g, '').slice(-10);
      return (
        (d.phone && d.phone.replace(/\s+/g, '') === cleanId.replace(/\s+/g, '')) ||
        (digits10 && d10 && d10 === digits10) ||
        (d.email && d.email.toLowerCase() === cleanId) ||
        (d.name && d.name.toLowerCase() === cleanId)
      );
    });

    if (matched) {
      if (cleanPass && matched.password && matched.password !== cleanPass) {
        return { success: false, error: 'Incorrect password for this donor account.' };
      }
      const activeUser = { ...matched, isLoggedIn: true };
      localStorage.setItem(STORAGE_KEYS.DONOR_USER, JSON.stringify(activeUser));
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.DONOR);
      localStorage.setItem(STORAGE_KEYS.DONOR_POPUP_SEEN, 'true');
      localStorage.setItem('annasetu_first_visit_popup_v2_seen', 'true');
      notifyChange();
      return { success: true, donor: activeUser };
    }

    if (fallbackData && fallbackData.name) {
      return this.registerDonor(fallbackData);
    }

    return {
      success: false,
      error: 'Donor account not found or incorrect password. Please check your phone/name and password, or register a new account.'
    };
  },

  updateDonorProfile(updatedFields) {
    const current = this.getDonorUser();
    if (!current) return { success: false, error: 'No active donor session.' };

    const donors = this.getRegisteredDonors();
    const index = donors.findIndex(d => d.id === current.id || d.phone === current.phone);

    const merged = {
      ...current,
      ...updatedFields,
      isLoggedIn: true
    };

    if (index !== -1) {
      donors[index] = { ...donors[index], ...updatedFields };
    } else {
      donors.unshift(merged);
    }

    localStorage.setItem(STORAGE_KEYS.DONOR_USERS_LIST, JSON.stringify(donors));
    localStorage.setItem(STORAGE_KEYS.DONOR_USER, JSON.stringify(merged));

    if (current.id) {
      apiService.updateDonorProfile(current.id, updatedFields).catch(err => {
        console.warn('[StorageService] Donor profile update push to API failed:', err.message);
      });
    }

    notifyChange();
    return { success: true, donor: merged };
  },

  verifyDonorPassword(enteredPassword) {
    const current = this.getDonorUser();
    if (!current) return false;
    const cleanEntered = (enteredPassword || '').trim();
    return !current.password || current.password === cleanEntered;
  },

  async verifyDonorPasswordAsync(enteredPassword) {
    const cleanEntered = (enteredPassword || '').trim();
    if (!cleanEntered) return false;
    try {
      const res = await apiService.verifyDonorPassword(cleanEntered);
      return Boolean(res?.valid);
    } catch {
      return this.verifyDonorPassword(cleanEntered);
    }
  },

  logoutDonor() {
    const existing = this.getDonorUser();
    if (existing) {
      localStorage.setItem(STORAGE_KEYS.DONOR_USER, JSON.stringify({ ...existing, isLoggedIn: false }));
    }
    apiService.clearAuthToken('DONOR');
    socketService.refreshAuth();
    notifyChange();
  },

  isDonorPopupSeen() {
    return localStorage.getItem(STORAGE_KEYS.DONOR_POPUP_SEEN) === 'true';
  },

  setDonorPopupSeen(seen = true) {
    localStorage.setItem(STORAGE_KEYS.DONOR_POPUP_SEEN, seen ? 'true' : 'false');
  },

  // Donations
  getDonations() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DONATIONS);
      return data ? JSON.parse(data) : INITIAL_DONATIONS;
    } catch {
      return INITIAL_DONATIONS;
    }
  },

  getDonation(id) {
    const list = this.getDonations();
    return list.find(d => d.id === id);
  },

  async addDonation(newDonationData) {
    const list = this.getDonations();
    const id = newDonationData.id || `AS-2026-${Math.floor(100 + Math.random() * 900)}`;
    const donor = this.getDonorUser();
    const resolvedDonorName = newDonationData.donorName || donor?.name || 'Guest Donor';
    const resolvedDonorPhone = newDonationData.donorPhone || donor?.phone || '';
    const photosList = Array.isArray(newDonationData.foodPhotos) && newDonationData.foodPhotos.length > 0
      ? newDonationData.foodPhotos.filter(Boolean).slice(0, 4)
      : (newDonationData.foodPhoto ? [newDonationData.foodPhoto] : []);
    const primaryPhoto = photosList[0] || newDonationData.foodPhoto || '';
    const defaultTimeline = [
      {
        status: DONATION_STATUS.SUBMITTED,
        timestamp: new Date().toISOString(),
        actor: `Donor (${resolvedDonorName})`,
        note: `Report submitted for ${newDonationData.quantityMeals} meals. Safe consumption deadline: ${new Date(newDonationData.safeConsumptionDeadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
      }
    ];
    const newDonation = {
      id,
      publicReference: id.replace('2026-', ''),
      status: DONATION_STATUS.SUBMITTED,
      createdAt: new Date().toISOString(),
      isRealUserReport: true,
      isUserCreated: true,
      _pendingSync: true,
      ...newDonationData,
      donorName: resolvedDonorName,
      donorPhone: resolvedDonorPhone,
      donorOrg: newDonationData.donorOrg || donor?.org || '',
      foodPhoto: primaryPhoto,
      foodPhotos: photosList,
      timeline: Array.isArray(newDonationData.timeline) && newDonationData.timeline.length > 0
        ? newDonationData.timeline
        : defaultTimeline
    };

    const updated = [newDonation, ...list];
    localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(updated));
    notifyChange();

    // Persist to backend database via API and surface auth/validation failures instead of dropping silently
    try {
      const payloadForApi = { ...newDonation };
      delete payloadForApi._pendingSync;
      const res = await apiService.createDonation(payloadForApi);
      const syncedRecord = res?.donation || res;
      if (syncedRecord?.id) {
        const finalDonation = { ...newDonation, ...syncedRecord, _pendingSync: false };
        const latest = this.getDonations();
        const synced = latest.map(item => (item.id === id ? finalDonation : item));
        localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(synced));
        notifyChange();
        this.syncWithBackend();
        return { ok: true, donation: finalDonation };
      }
      return { ok: true, donation: newDonation };
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        // Roll back local entry so Donor prompts login cleanly rather than leaving unsaved phantom record
        const rolledBack = this.getDonations().filter(item => item.id !== id);
        localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(rolledBack));
        notifyChange();
        return {
          ok: false,
          authRequired: true,
          error: err.message || 'Please sign in as an Annadata (Donor) so your donation publishes to the Admin Panel.'
        };
      }
      if (err?.status >= 400 && err?.status < 500) {
        const rolledBack = this.getDonations().filter(item => item.id !== id);
        localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(rolledBack));
        notifyChange();
        return { ok: false, error: err.message || 'Could not validate food donation details.' };
      }

      // Network offline: keep _pendingSync in localStorage + local fallback notification
      console.warn('[StorageService] Network offline during donation upload, stored locally:', err.message);
      this.addNotification({
        forRole: ROLES.ADMIN,
        title: 'New Food Report Submitted (Local)',
        message: `${newDonation.quantityMeals} meals at ${newDonation.pickupAddress} reported.`,
        donationId: id
      });
      return { ok: true, offline: true, donation: newDonation };
    }
  },

  updateDonationStatus(donationId, newStatus, extraData = {}, actor = 'System') {
    const list = this.getDonations();
    const index = list.findIndex(d => d.id === donationId);
    if (index === -1) return null;

    const donation = { ...list[index] };
    const oldStatus = donation.status;
    donation.status = newStatus;

    // Merge any extra metadata (e.g. proofDetails, assignedVolunteerId, destinationId)
    Object.assign(donation, extraData);

    // Append to timeline
    const timelineEntry = {
      status: newStatus,
      timestamp: new Date().toISOString(),
      actor,
      note: extraData.statusNote || `Status updated from ${oldStatus} to ${newStatus}.`
    };

    donation.timeline = [...(donation.timeline || []), timelineEntry];
    list[index] = donation;

    localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(list));

    // Persist update to backend database via API (server creates authoritative notifications when online)
    apiService.updateDonationStatus(donationId, newStatus, extraData, actor)
      .then((serverUpdated) => {
        if (serverUpdated?.id) {
          const latest = this.getDonations();
          const mergedList = latest.map(item => (item.id === donationId ? { ...item, ...serverUpdated } : item));
          localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(mergedList));
          notifyChange();
        }
        this.syncWithBackend();
      })
      .catch(err => {
        console.warn('[StorageService] Background API status update failed, using local fallback:', err.message);
        if (newStatus === DONATION_STATUS.ASSIGNED_AWAITING_ACCEPTANCE) {
          this.addNotification({
            forRole: ROLES.VOLUNTEER,
            title: 'New Rescue Offer Available',
            message: `${donation.quantityMeals} meals at ${donation.pickupAddress} assigned. Tap to view and accept.`,
            donationId
          });
        } else if (newStatus === DONATION_STATUS.ACCEPTED) {
          this.addNotification({
            forRole: ROLES.DONOR,
            title: 'Volunteer Committed to Pickup',
            message: `${donation.assignedVolunteerName || 'A volunteer'} accepted your rescue and is on the way.`,
            donationId
          });
          this.addNotification({
            forRole: ROLES.ADMIN,
            title: 'Volunteer Confirmed Rescue',
            message: `${donation.assignedVolunteerName || 'Volunteer'} accepted rescue #${donation.publicReference} (${donation.quantityMeals} meals). Now actively in transit!`,
            donationId
          });
        } else if (newStatus === DONATION_STATUS.VOLUNTEER_AT_PICKUP) {
          this.addNotification({
            forRole: ROLES.DONOR,
            title: 'Volunteer Arrived at Pickup',
            message: `${donation.assignedVolunteerName || 'Volunteer'} has arrived at your location.`,
            donationId
          });
        } else if (newStatus === DONATION_STATUS.PROOF_SUBMITTED) {
          this.addNotification({
            forRole: ROLES.ADMIN,
            title: 'Distribution Evidence Awaiting Review',
            message: `Volunteer submitted proof photos for rescue ${donation.publicReference} (${donation.quantityMeals} meals).`,
            donationId
          });
        }
      });

    if (newStatus === DONATION_STATUS.COMPLETED) {
      // Award Karma Reward Points & Community Impact to the Volunteer
      const assignedVolId = donation.assignedVolunteerId;
      const assignedVolName = donation.assignedVolunteerName;
      const volunteers = this.getVolunteers();
      const volIndex = volunteers.findIndex(v => v.id === assignedVolId || v.name === assignedVolName);

      const mealsCount = Number(donation.quantityMeals) || 50;
      const earnedPoints = 150 + Math.floor(mealsCount * 0.5); // 150 base pts + 0.5 pts per meal

      if (volIndex !== -1) {
        const vol = volunteers[volIndex];
        vol.completedRescues = (Number(vol.completedRescues) || 0) + 1;
        vol.mealsDistributed = (Number(vol.mealsDistributed) || 0) + mealsCount;
        vol.hoursVolunteered = (Number(vol.hoursVolunteered) || 0) + 2;
        vol.rewardPoints = (Number(vol.rewardPoints) || 0) + earnedPoints;

        // Dynamic Tier Upgrade
        if (vol.rewardPoints >= 1500) {
          vol.tier = 'Platinum Lifesaver';
        } else if (vol.rewardPoints >= 700) {
          vol.tier = 'Gold Star Courier';
        } else if (vol.rewardPoints >= 300) {
          vol.tier = 'Silver Courier';
        }

        // Add Milestone Badges
        if (!vol.badges) vol.badges = [];
        if (vol.completedRescues >= 1 && !vol.badges.some(b => b.id === 'b_first_rescue')) {
          vol.badges.push({
            id: 'b_first_rescue',
            title: 'First Rescue Champion',
            icon: '🏅',
            desc: 'Successfully completed first verified surplus rescue mission'
          });
        }
        if (vol.mealsDistributed >= 500 && !vol.badges.some(b => b.id === 'b_500_meals')) {
          vol.badges.push({
            id: 'b_500_meals',
            title: '500 Meals Hero',
            icon: '🌟',
            desc: 'Delivered over 500 nourishing community meals'
          });
        }

        volunteers[volIndex] = vol;
        localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(volunteers));

        // Push to backend server
        apiService.updateVolunteerProfile(vol.id, vol).catch(err => {
          console.warn('[StorageService] Push volunteer points to API failed:', err.message);
        });

        // Notify Volunteer about their reward points!
        this.addNotification({
          forRole: ROLES.VOLUNTEER,
          title: `🎉 +${earnedPoints} Karma Points Earned!`,
          message: `Admin verified your rescue #${donation.publicReference} (${mealsCount} meals). New balance: ${vol.rewardPoints} pts! Check My Achievements.`,
          donationId
        });
      }

      this.addNotification({
        forRole: ROLES.DONOR,
        title: 'Food Rescue Completed!',
        message: `Your surplus food safely nourished the community at ${donation.destinationName || 'an approved shelter'}. Verified photos ready to view. Thank you!`,
        donationId
      });
    }

    notifyChange();
    return donation;
  },

  // Destinations
  getDestinations() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DESTINATIONS);
      return data ? JSON.parse(data) : INITIAL_DESTINATIONS;
    } catch {
      return INITIAL_DESTINATIONS;
    }
  },

  addDestination(dest) {
    const list = this.getDestinations();
    const id = dest.id || `${dest.zoneCategory === 'HOTSPOT' ? 'hotspot' : 'dest'}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newDest = { id, active: true, ...dest };
    list.push(newDest);
    localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(list));

    // Persist to backend database
    apiService.addDestination(newDest).then((created) => {
      if (created?.id) {
        const latest = this.getDestinations();
        const synced = latest.map(d => (d.id === id ? { ...d, ...created } : d));
        localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(synced));
        notifyChange();
      }
      this.syncWithBackend();
    }).catch(err => {
      console.warn('[StorageService] Destination push to API failed:', err.message);
    });

    notifyChange();
    return newDest;
  },

  updateDestination(id, updates) {
    const list = this.getDestinations();
    const idx = list.findIndex(d => d.id === id || d._id === id);
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...updates };
    localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(list));

    apiService.updateDestination(id, updates).catch(err => {
      console.warn('[StorageService] Destination update API failed:', err.message);
    });

    notifyChange();
    return list[idx];
  },

  deleteDestination(id) {
    const list = this.getDestinations().filter(d => d.id !== id && d._id !== id);
    localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(list));

    apiService.deleteDestination(id)
      .then(() => {
        this.syncWithBackend();
      })
      .catch(err => {
        console.warn('[StorageService] Destination delete API failed:', err.message);
      });

    notifyChange();
    return list;
  },

  async fetchAdminDonors() {
    try {
      const donors = await apiService.getDonors();
      if (Array.isArray(donors)) {
        localStorage.setItem(STORAGE_KEYS.DONOR_USERS_LIST, JSON.stringify(donors));
        return donors;
      }
    } catch (err) {
      console.warn('[StorageService] Donor list fetch skipped:', err.message);
    }
    return this.getRegisteredDonors();
  },

  getDonorUsersList() {
    return this.getRegisteredDonors();
  },

  // Volunteers
  getVolunteers() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.VOLUNTEERS);
      return data ? JSON.parse(data) : INITIAL_VOLUNTEERS;
    } catch {
      return INITIAL_VOLUNTEERS;
    }
  },

  registerVolunteer(volunteerData) {
    const list = this.getVolunteers();
    const id = `vol-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const newVol = {
      ...volunteerData,
      id,
      status: VOLUNTEER_STATUS.PENDING,
      completedRescues: 0,
      mealsDistributed: 0,
      hoursVolunteered: 0,
      rating: 5.0,
      rewardPoints: 100,
      tier: 'Registered Novice',
      joinedDate: new Date().toISOString().split('T')[0],
      isAvailable: false,
      badges: [
        { id: 'b0', title: 'Registered Volunteer', icon: '🌱', desc: 'Completed background registration & ID upload' }
      ],
      awards: []
    };
    list.push(newVol);
    localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(list));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID, id);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.VOLUNTEER);
    localStorage.setItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN, 'true');

    // Persist to backend database (server also creates Admin KYC notification)
    apiService.registerVolunteer(newVol).then(res => {
      if (res?.token) {
        apiService.setAuthToken('VOLUNTEER', res.token);
        socketService.refreshAuth();
      }
      this.syncWithBackend();
    }).catch(err => {
      console.warn('[StorageService] Volunteer registration push to API failed:', err.message);
      this.addNotification({
        forRole: ROLES.ADMIN,
        title: 'New Volunteer Application',
        message: `${newVol.name} registered. ID proof: ${newVol.idDocumentType || 'Govt ID'}. Review application to verify.`,
        volunteerId: id
      });
    });

    notifyChange();
    return newVol;
  },

  updateVolunteerProfile(volunteerId, updatedFields) {
    const list = this.getVolunteers();
    const index = list.findIndex(v => v.id === volunteerId);
    if (index === -1) return null;

    list[index] = { ...list[index], ...updatedFields };
    localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(list));

    apiService.updateVolunteerProfile(volunteerId, updatedFields).catch(err => {
      console.warn('[StorageService] Volunteer profile update push to API failed:', err.message);
    });

    notifyChange();
    return list[index];
  },

  updateVolunteerStatus(volunteerId, status, notes = '') {
    const list = this.getVolunteers();
    const index = list.findIndex(v => v.id === volunteerId);
    if (index === -1) return null;

    list[index].status = status;
    list[index].verificationNotes = notes;
    if (status === VOLUNTEER_STATUS.VERIFIED_ACTIVE) {
      list[index].isAvailable = true;
    }

    localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(list));

    // Persist to backend database (server emits targeted VOLUNTEER notification)
    apiService.updateVolunteerStatus(volunteerId, status, notes).then(() => {
      this.syncWithBackend();
    }).catch(err => {
      console.warn('[StorageService] Volunteer status update push to API failed:', err.message);
      this.addNotification({
        forRole: ROLES.VOLUNTEER,
        recipientId: volunteerId,
        volunteerId,
        title: status === VOLUNTEER_STATUS.VERIFIED_ACTIVE ? 'Profile Approved & Verified!' : 'Volunteer Application Update',
        message: status === VOLUNTEER_STATUS.VERIFIED_ACTIVE
          ? 'Your volunteer credentials are verified. You can now receive rescue offers!'
          : `Your application status: ${status}. ${notes}`
      });
    });

    notifyChange();
    return list[index];
  },

  toggleVolunteerAvailability(volunteerId) {
    const list = this.getVolunteers();
    const index = list.findIndex(v => v.id === volunteerId);
    if (index === -1) return null;

    list[index].isAvailable = !list[index].isAvailable;
    localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(list));

    // Push to backend server
    apiService.toggleVolunteerAvailability(volunteerId).catch(err => {
      console.warn('[StorageService] Push volunteer availability to API failed:', err.message);
    });

    notifyChange();
    return list[index];
  },

  _purgeVolunteerFromLocalCache(volunteerId) {
    if (!volunteerId) return;

    const volunteers = this.getVolunteers().filter(v => v.id !== volunteerId && v._id !== volunteerId);
    localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(volunteers));

    const liveLocs = this.getLiveVolunteerLocations();
    if (liveLocs && liveLocs[volunteerId]) {
      delete liveLocs[volunteerId];
      localStorage.setItem(STORAGE_KEYS.LIVE_LOCATIONS, JSON.stringify(liveLocs));
    }

    const notifs = this.getNotifications().filter(
      n => n.recipientId !== volunteerId && n.volunteerId !== volunteerId
    );
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));

    const activeStatuses = new Set([
      DONATION_STATUS.ASSIGNED_AWAITING_ACCEPTANCE,
      DONATION_STATUS.ACCEPTED,
      DONATION_STATUS.VOLUNTEER_AT_PICKUP
    ]);
    const donations = this.getDonations().map(d => {
      const next = { ...d };
      if (Array.isArray(next.matchedVolunteerIds)) {
        next.matchedVolunteerIds = next.matchedVolunteerIds.filter(vid => vid !== volunteerId);
      }
      if (Array.isArray(next.declinedByVolunteerIds)) {
        next.declinedByVolunteerIds = next.declinedByVolunteerIds.filter(vid => vid !== volunteerId);
      }
      if (next.assignedVolunteerId === volunteerId && activeStatuses.has(next.status)) {
        next.status = DONATION_STATUS.APPROVED_FOR_MATCHING;
        next.assignedVolunteerId = null;
        next.assignedVolunteerName = null;
      }
      return next;
    });
    localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(donations));

    if (localStorage.getItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID) === volunteerId) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID, '');
      localStorage.setItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN, 'false');
      apiService.clearAuthToken('VOLUNTEER');
      socketService.refreshAuth();
    }

    notifyChange();
  },

  async deleteVolunteer(volunteerId) {
    if (!volunteerId) return { ok: false };
    this._purgeVolunteerFromLocalCache(volunteerId);
    try {
      const res = await apiService.deleteVolunteer(volunteerId);
      this.syncWithBackend();
      return { ok: true, ...res };
    } catch (err) {
      console.warn('[StorageService] Volunteer delete push to API failed:', err.message);
      return { ok: false, error: err.message };
    }
  },

  // Selected Maharashtra City / Custom City Focus
  getSelectedCity() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SELECTED_CITY);
      return raw ? JSON.parse(raw) : MAHARASHTRA_CITIES[0];
    } catch {
      return MAHARASHTRA_CITIES[0];
    }
  },

  setSelectedCity(cityObj) {
    if (!cityObj) return;
    localStorage.setItem(STORAGE_KEYS.SELECTED_CITY, JSON.stringify(cityObj));
    notifyChange();
  },

  // Corridors & Green Transit
  getCorridors() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CORRIDORS);
      return data ? JSON.parse(data) : DEFAULT_CORRIDORS;
    } catch {
      return DEFAULT_CORRIDORS;
    }
  },

  updateCorridorTraffic(corridorId, trafficUpdates) {
    const list = this.getCorridors();
    const updated = list.map(c => (c.id === corridorId ? { ...c, ...trafficUpdates } : c));
    localStorage.setItem(STORAGE_KEYS.CORRIDORS, JSON.stringify(updated));

    apiService.updateCorridorTraffic(corridorId, trafficUpdates).catch(err => {
      console.warn('[StorageService] Corridor traffic update push to API failed:', err.message);
    });

    notifyChange();
    return updated;
  },

  rerouteMission(donationId, corridorName, bypassRouteName, note) {
    const list = this.getDonations();
    const index = list.findIndex(d => d.id === donationId);
    if (index !== -1) {
      const donation = { ...list[index] };
      const timelineEntry = {
        status: DONATION_STATUS.DISTRIBUTION_IN_PROGRESS,
        timestamp: new Date().toISOString(),
        actor: 'Admin Traffic Command',
        note: note || `Diverted via ${bypassRouteName} to bypass traffic jam on ${corridorName}.`
      };
      donation.reroutedVia = bypassRouteName;
      donation.reroutedAt = new Date().toISOString();
      donation.status = DONATION_STATUS.DISTRIBUTION_IN_PROGRESS;
      donation.timeline = [...(donation.timeline || []), timelineEntry];
      list[index] = donation;
      localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(list));

      // Local notification cache (server also creates this when online)
      const notifs = this.getNotifications();
      const localNotif = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        forRole: ROLES.VOLUNTEER,
        title: 'Navigation Route Updated by Admin',
        message: `${corridorName || 'Corridor'} traffic high. Please take ${bypassRouteName} bypass for rescue #${donation.publicReference}.`,
        donationId,
        read: false,
        timestamp: new Date().toISOString()
      };
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([localNotif, ...notifs]));
    }

    apiService.rerouteMission(donationId, bypassRouteName, corridorName, note).catch(err => {
      console.warn('[StorageService] Reroute API push failed, saved locally:', err.message);
    });

    notifyChange();
  },

  broadcastAdvisory(corridorName, message) {
    const notifs = this.getNotifications();
    const newNotif = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      read: false,
      forRole: ROLES.VOLUNTEER,
      title: `Traffic Advisory: ${corridorName || 'City Corridors'}`,
      message
    };
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([newNotif, ...notifs]));

    apiService.broadcastAdvisory(corridorName, message).catch(err => {
      console.warn('[StorageService] Broadcast advisory API push failed, saved locally:', err.message);
    });

    notifyChange();
    return newNotif;
  },

  // Notifications
  getNotifications(role = null) {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      const list = data ? JSON.parse(data) : INITIAL_NOTIFICATIONS;
      return role ? list.filter(n => !n.forRole || n.forRole === role) : list;
    } catch {
      return INITIAL_NOTIFICATIONS;
    }
  },

  addNotification(notif) {
    const list = this.getNotifications();
    const newNotif = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      read: false,
      ...notif
    };
    const updated = [newNotif, ...list];
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));

    apiService.addNotification(newNotif).catch(err => {
      console.warn('[StorageService] Notification API push failed:', err.message);
    });

    notifyChange();
    return newNotif;
  },

  markNotificationRead(id) {
    const list = this.getNotifications();
    const updated = list.map(n => (n.id === id ? { ...n, read: true } : n));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));

    apiService.markNotificationRead(id).catch(err => {
      console.warn('[StorageService] Mark notification read API push failed:', err.message);
    });

    notifyChange();
  },

  markAllNotificationsRead(role = null) {
    const list = this.getNotifications();
    const updated = list.map(n => (!role || n.forRole === role ? { ...n, read: true } : n));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));

    apiService.markAllNotificationsRead(role).catch(err => {
      console.warn('[StorageService] Mark all notifications read API push failed:', err.message);
    });

    notifyChange();
  },

  // Reset to clean demo data
  resetDemoData() {
    localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(INITIAL_DONATIONS));
    localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(INITIAL_DESTINATIONS));
    localStorage.setItem(STORAGE_KEYS.VOLUNTEERS, JSON.stringify(INITIAL_VOLUNTEERS));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(INITIAL_NOTIFICATIONS));
    localStorage.setItem(STORAGE_KEYS.CORRIDORS, JSON.stringify(DEFAULT_CORRIDORS));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ROLE, ROLES.DONOR);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_VOLUNTEER_ID, '');
    localStorage.setItem(STORAGE_KEYS.VOLUNTEER_LOGGED_IN, 'false');
    localStorage.removeItem(STORAGE_KEYS.DONOR_USER);
    localStorage.removeItem(STORAGE_KEYS.LIVE_LOCATIONS);
    notifyChange();
  }
};
