import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/common/Button';
import { StatusChip } from '../../components/common/StatusChip';
import { CountdownTimer } from '../../components/common/CountdownTimer';
import { DonationReviewModal } from './DonationReviewModal';
import { ProofReviewModal } from './ProofReviewModal';
import { VolunteerVerificationModal } from './VolunteerVerificationModal';
import { AddDestinationModal } from './AddDestinationModal';
import { CorridorTrafficCommand } from './CorridorTrafficCommand';
import { LiveVolunteerRouteMap } from './LiveVolunteerRouteMap';
import { NeedHotspotsCommand } from './NeedHotspotsCommand';
import { storageService } from '../../services/storageService';
import { DONATION_STATUS } from '../../constants/donationStatus';
import { VOLUNTEER_STATUS } from '../../constants/roles';
import { resolveLocationCoords, haversineDistanceKm, parseVolunteerRouteStops } from '../../utils/geoUtils';
import {
  Activity,
  AlertTriangle,
  Building,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  Edit3,
  Eye,
  Flame,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Smartphone,
  Terminal,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  Zap
} from 'lucide-react';

const csvEscape = (value) => {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const formatIstTime = (date = new Date()) =>
  date.toLocaleTimeString('en-IN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Kolkata'
  });

export const AdminDashboard = ({
  donations = [],
  destinations = [],
  volunteers = [],
  onUpdateDonationStatus,
  onUpdateVolunteerStatus,
  onAddDestination,
  onNavigateApp,
  onLogoutAdmin
}) => {
  const [activeTab, setActiveTab] = useState('OVERVIEW'); // OVERVIEW | LIVE_MAP | LEDGER | PROOFS | CORRIDORS | VOLUNTEERS | DESTINATIONS | DONORS
  const [ledgerFilter, setLedgerFilter] = useState('ALL'); // ALL | UNREVIEWED | ACTIVE | COMPLETED | EXPIRED
  const [volunteerFilter, setVolunteerFilter] = useState('ALL'); // ALL | PENDING | ONLINE | SUSPENDED
  const [corridors, setCorridors] = useState(() => storageService.getCorridors());
  const [selectedCity, setSelectedCity] = useState(() => storageService.getSelectedCity());
  const [liveLocations, setLiveLocations] = useState(() => storageService.getLiveVolunteerLocations());
  const [notifications, setNotifications] = useState(() => storageService.getNotifications());
  const [donorsList, setDonorsList] = useState(() => storageService.getRegisteredDonors());
  const [searchQuery, setSearchQuery] = useState('');
  const [clockTick, setClockTick] = useState(() => formatIstTime());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedVolunteerId, setSelectedVolunteerId] = useState(null);
  const [selectedDonationId, setSelectedDonationId] = useState(null);
  const [dispatchFeedback, setDispatchFeedback] = useState('');

  // Modal states
  const [reviewingDonation, setReviewingDonation] = useState(null);
  const [reviewingProof, setReviewingProof] = useState(null);
  const [verifyingVolunteer, setVerifyingVolunteer] = useState(null);
  const [isAddDestModalOpen, setIsAddDestModalOpen] = useState(false);
  const [editingDestination, setEditingDestination] = useState(null);
  const [confirmDeleteDestId, setConfirmDeleteDestId] = useState(null);

  // Live IST telemetry clock (1s)
  useEffect(() => {
    const timer = setInterval(() => {
      setClockTick(formatIstTime());
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync DB state & fetch admin-level donors list on mount
  const [backendStatus, setBackendStatus] = useState(() => storageService.getBackendStatus());

  useEffect(() => {
    storageService.fetchAdminDonors().then((list) => {
      if (Array.isArray(list)) setDonorsList(list);
    });

    const handleStateChange = () => {
      setBackendStatus(storageService.getBackendStatus());
      setCorridors(storageService.getCorridors());
      setSelectedCity(storageService.getSelectedCity());
      setLiveLocations(storageService.getLiveVolunteerLocations());
      setNotifications(storageService.getNotifications());
    };
    window.addEventListener('annasetu:stateChange', handleStateChange);
    return () => window.removeEventListener('annasetu:stateChange', handleStateChange);
  }, []);

  // Core operational metrics & queues
  const unreviewed = useMemo(
    () =>
      donations.filter(
        d =>
          d.status === DONATION_STATUS.SUBMITTED ||
          d.status === DONATION_STATUS.UNDER_REVIEW ||
          d.status === DONATION_STATUS.APPROVED_FOR_MATCHING
      ),
    [donations]
  );

  const awaitingOffers = useMemo(
    () => donations.filter(d => d.status === DONATION_STATUS.ASSIGNED_AWAITING_ACCEPTANCE),
    [donations]
  );

  const activeOps = useMemo(
    () =>
      donations.filter(
        d =>
          d.status === DONATION_STATUS.ASSIGNED_AWAITING_ACCEPTANCE ||
          d.status === DONATION_STATUS.ACCEPTED ||
          d.status === DONATION_STATUS.VOLUNTEER_AT_PICKUP ||
          d.status === DONATION_STATUS.PICKED_UP ||
          d.status === DONATION_STATUS.DISTRIBUTION_IN_PROGRESS
      ),
    [donations]
  );

  const proofsAwaiting = useMemo(
    () => donations.filter(d => d.status === DONATION_STATUS.PROOF_SUBMITTED),
    [donations]
  );

  const completedRescues = useMemo(
    () => donations.filter(d => d.status === DONATION_STATUS.COMPLETED),
    [donations]
  );

  const expiredOrRejected = useMemo(
    () =>
      donations.filter(
        d =>
          d.status === DONATION_STATUS.EXPIRED ||
          d.status === DONATION_STATUS.REJECTED ||
          d.status === DONATION_STATUS.CANCELLED
      ),
    [donations]
  );

  const totalMealsDelivered = useMemo(
    () => completedRescues.reduce((acc, d) => acc + (Number(d.quantityMeals) || 0), 0),
    [completedRescues]
  );

  const pendingVolunteers = useMemo(
    () => volunteers.filter(v => v.status === VOLUNTEER_STATUS.PENDING),
    [volunteers]
  );

  const onlineVolunteers = useMemo(
    () => volunteers.filter(v => v.status === VOLUNTEER_STATUS.VERIFIED_ACTIVE && v.isAvailable),
    [volunteers]
  );

  const suspendedVolunteers = useMemo(
    () => volunteers.filter(v => v.status === VOLUNTEER_STATUS.SUSPENDED || v.status === VOLUNTEER_STATUS.REJECTED),
    [volunteers]
  );

  const shelterCapacityStats = useMemo(() => {
    const activeDest = destinations.filter(d => d.active !== false);
    const totalCap = activeDest.reduce((sum, d) => sum + (Number(d.capacityMeals) || 200), 0);
    const allocated = donations
      .filter(
        d =>
          d.destinationId &&
          d.status !== DONATION_STATUS.REJECTED &&
          d.status !== DONATION_STATUS.CANCELLED &&
          d.status !== DONATION_STATUS.EXPIRED
      )
      .reduce((sum, d) => sum + (Number(d.quantityMeals) || 0), 0);
    const pct = totalCap > 0 ? Math.min(100, Math.round((allocated / totalCap) * 100)) : 0;
    return { activeCount: activeDest.length, totalCap, allocated, pct };
  }, [destinations, donations]);

  // Priority Watchdog Queue (sorted by urgency/nearest expiry)
  const priorityQueue = useMemo(() => {
    const combined = [...unreviewed, ...proofsAwaiting, ...awaitingOffers];
    return combined.sort((a, b) => {
      const tA = a.safeConsumptionDeadline ? new Date(a.safeConsumptionDeadline).getTime() : Number.MAX_SAFE_INTEGER;
      const tB = b.safeConsumptionDeadline ? new Date(b.safeConsumptionDeadline).getTime() : Number.MAX_SAFE_INTEGER;
      return tA - tB;
    });
  }, [unreviewed, proofsAwaiting, awaitingOffers]);

  // Live Cyber Telemetry Event Feed (synthesizes GPS pings, timeline transitions, and alerts)
  const telemetryEvents = useMemo(() => {
    const events = [];

    Object.values(liveLocations || {}).forEach((loc) => {
      events.push({
        id: `gps-${loc.volunteerId}`,
        ts: loc.updatedAt ? new Date(loc.updatedAt).getTime() : nowMs,
        timeLabel: loc.updatedAt ? formatIstTime(new Date(loc.updatedAt)) : clockTick,
        tag: 'GPS',
        tone: 'cyan',
        text: `${loc.name || loc.volunteerId} telemetry locked @ ${Number(loc.lat).toFixed(4)}, ${Number(loc.lng).toFixed(4)}`
      });
    });

    donations.slice(0, 12).forEach((d) => {
      const latestStep = Array.isArray(d.timeline) && d.timeline.length > 0 ? d.timeline[d.timeline.length - 1] : null;
      const tsStr = latestStep?.timestamp || d.updatedAt || d.createdAt;
      const tsMs = tsStr ? new Date(tsStr).getTime() : 0;
      const isUrgent =
        d.status === DONATION_STATUS.SUBMITTED ||
        d.status === DONATION_STATUS.EXPIRED ||
        d.status === DONATION_STATUS.PROOF_SUBMITTED;
      events.push({
        id: `don-${d.id}-${d.status}`,
        ts: tsMs,
        timeLabel: tsMs ? formatIstTime(new Date(tsMs)) : '--:--:--',
        tag: d.status,
        tone: d.status === DONATION_STATUS.COMPLETED ? 'success' : isUrgent ? 'urgent' : 'cyan',
        text: `#${d.publicReference || d.id} (${d.quantityMeals || 0} meals): ${latestStep?.note || d.foodDescription}`
      });
    });

    notifications.slice(0, 8).forEach((n) => {
      const tsMs = n.timestamp ? new Date(n.timestamp).getTime() : 0;
      events.push({
        id: `notif-${n.id}`,
        ts: tsMs,
        timeLabel: tsMs ? formatIstTime(new Date(tsMs)) : '--:--:--',
        tag: n.forRole || 'ALERT',
        tone: 'urgent',
        text: `${n.title}: ${n.message}`
      });
    });

    return events.sort((a, b) => b.ts - a.ts).slice(0, 20);
  }, [liveLocations, donations, notifications, nowMs, clockTick]);

  // Consolidated Donor Registry (merges MongoDB/local donors with any donor names present on donations)
  const donorRegistryRows = useMemo(() => {
    const map = new Map();
    donorsList.forEach((d) => {
      const key = (d.phone || d.email || d.name || d.id).toLowerCase();
      map.set(key, {
        id: d.id || d._id || key,
        name: d.name,
        org: d.org || d.organization || '',
        phone: d.phone || '',
        email: d.email || '',
        address: d.address || '',
        reportsCount: 0,
        mealsDonated: 0
      });
    });

    donations.forEach((don) => {
      const key = (don.donorPhone || don.donorName || don.id).toLowerCase();
      const existing = map.get(key) || {
        id: key,
        name: don.donorName || 'Food Donor',
        org: don.donorOrg || '',
        phone: don.donorPhone || '',
        email: '',
        address: don.pickupAddress || '',
        reportsCount: 0,
        mealsDonated: 0
      };
      existing.reportsCount += 1;
      if (don.status !== DONATION_STATUS.REJECTED && don.status !== DONATION_STATUS.CANCELLED) {
        existing.mealsDonated += Number(don.quantityMeals) || 0;
      }
      map.set(key, existing);
    });

    return Array.from(map.values());
  }, [donorsList, donations]);

  // Search helper
  const filterList = (list) => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      item =>
        (item.foodDescription && item.foodDescription.toLowerCase().includes(q)) ||
        (item.publicReference && item.publicReference.toLowerCase().includes(q)) ||
        (item.donorName && item.donorName.toLowerCase().includes(q)) ||
        (item.pickupAddress && item.pickupAddress.toLowerCase().includes(q)) ||
        (item.assignedVolunteerName && item.assignedVolunteerName.toLowerCase().includes(q)) ||
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.address && item.address.toLowerCase().includes(q))
    );
  };

  // Export Audit CSV
  const handleExportCsv = () => {
    const headers = ['Ref', 'Food Description', 'Meals', 'Status', 'Donor', 'Donor Phone', 'Pickup Address', 'Volunteer', 'Shelter Destination', 'Deadline'];
    const rows = donations.map(d =>
      [
        d.publicReference || d.id,
        d.foodDescription,
        d.quantityMeals || 0,
        d.status,
        d.donorName,
        d.donorPhone,
        d.pickupAddress,
        d.assignedVolunteerName || 'Unassigned',
        d.destinationName || 'Unassigned',
        d.safeConsumptionDeadline || ''
      ]
        .map(csvEscape)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `annasetu-ops-ledger-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Map traffic handlers
  const simulatedJamCorridor = corridors.find(c => c.trafficLevel === 'HIGH');
  const simulatedJamCorridorId = simulatedJamCorridor ? simulatedJamCorridor.id : null;

  const handleSelectCity = (cityObj) => {
    setSelectedCity(cityObj);
    storageService.setSelectedCity(cityObj);
  };

  const handleToggleMapJam = (corridorId) => {
    if (simulatedJamCorridorId === corridorId) {
      storageService.updateCorridorTraffic(corridorId, {
        trafficLevel: 'LOW',
        trafficStatusText: 'Optimal Flow • Green Transit Corridor',
        typicalDelayMins: 4
      });
    } else {
      if (simulatedJamCorridorId) {
        storageService.updateCorridorTraffic(simulatedJamCorridorId, {
          trafficLevel: 'LOW',
          trafficStatusText: 'Optimal Flow • Green Transit Corridor',
          typicalDelayMins: 4
        });
      }
      storageService.updateCorridorTraffic(corridorId, {
        trafficLevel: 'HIGH',
        trafficStatusText: '🚨 HEAVY CONGESTION • Peak Signal Queue Backed Up (+26 min)',
        typicalDelayMins: 28
      });
    }
  };

  const handleExecuteMapDetour = (corridor) => {
    const activeMission = activeOps[0] || donations[0];
    if (!activeMission || !corridor) return;
    const note = `Admin Traffic Command: Activated detour via ${corridor.bypassRouteName} to bypass congestion on ${corridor.name}.`;
    storageService.rerouteMission(activeMission.id, corridor.name, corridor.bypassRouteName, note);
  };

  // Active Ledger subset
  const ledgerSource =
    ledgerFilter === 'UNREVIEWED'
      ? unreviewed
      : ledgerFilter === 'ACTIVE'
      ? activeOps
      : ledgerFilter === 'COMPLETED'
      ? completedRescues
      : ledgerFilter === 'EXPIRED'
      ? expiredOrRejected
      : donations;

  const filteredVolunteers = filterList(
    volunteerFilter === 'PENDING'
      ? pendingVolunteers
      : volunteerFilter === 'ONLINE'
      ? onlineVolunteers
      : volunteerFilter === 'SUSPENDED'
      ? suspendedVolunteers
      : volunteers
  );

  // Selected Donor Request & Nearest-Volunteer Ranking
  const liveDonorRequests = useMemo(
    () =>
      donations.filter(
        d =>
          d.status !== DONATION_STATUS.COMPLETED &&
          d.status !== DONATION_STATUS.CANCELLED &&
          d.status !== DONATION_STATUS.EXPIRED &&
          d.status !== DONATION_STATUS.REJECTED
      ),
    [donations]
  );

  const activeSelectedDonation = useMemo(() => {
    if (selectedDonationId) {
      return donations.find(d => d.id === selectedDonationId) || null;
    }
    return unreviewed[0] || liveDonorRequests[0] || null;
  }, [selectedDonationId, donations, unreviewed, liveDonorRequests]);

  const getVolCoords = (vol, idx = 0) => {
    const liveGps = liveLocations?.[vol.id];
    if (liveGps && typeof liveGps.lat === 'number' && typeof liveGps.lng === 'number') {
      return [liveGps.lat, liveGps.lng];
    }
    return resolveLocationCoords(
      `${vol.preferableRoute || ''} ${Array.isArray(vol.serviceAreas) ? vol.serviceAreas.join(' ') : ''}`,
      null,
      idx + 3
    );
  };

  const getDonCoords = (don, idx = 0) => {
    if (!don) return null;
    return resolveLocationCoords(don.pickupAddress || '', don.pickupCoordinates, idx + 2);
  };

  const getRankedVolunteersForDonation = (don) => {
    const dCoords = getDonCoords(don, 0);
    return volunteers
      .map((vol, idx) => {
        const vCoords = getVolCoords(vol, idx);
        const distKm = dCoords ? haversineDistanceKm(vCoords[0], vCoords[1], dCoords[0], dCoords[1]) : null;
        return { vol, distKm, vCoords };
      })
      .sort((a, b) => {
        const aVerified = a.vol.status === VOLUNTEER_STATUS.VERIFIED_ACTIVE ? 1 : 0;
        const bVerified = b.vol.status === VOLUNTEER_STATUS.VERIFIED_ACTIVE ? 1 : 0;
        if (aVerified !== bVerified) return bVerified - aVerified;
        const aOnline = a.vol.isAvailable ? 1 : 0;
        const bOnline = b.vol.isAvailable ? 1 : 0;
        if (aOnline !== bOnline) return bOnline - aOnline;
        if (a.distKm !== null && b.distKm !== null) return a.distKm - b.distKm;
        return 0;
      });
  };

  const handleDirectDispatchToVolunteer = (don, targetVol, distKm = null) => {
    if (!don || !targetVol || !onUpdateDonationStatus) return;
    const activeShelter = destinations.find(d => d.active !== false) || destinations[0];
    const distTag = distKm !== null ? ` (~${distKm} km away)` : '';
    const meta = {
      destinationId: activeShelter?.id || don.destinationId || 'dest-community-zone',
      destinationName: activeShelter?.name || don.destinationName || 'Assigned Community Shelter',
      assignedVolunteerId: targetVol.id,
      assignedVolunteerName: targetVol.name,
      assignmentResponseBy: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      statusNote: `Admin sent Donor pickup address (${don.pickupAddress}) to nearest volunteer ${targetVol.name}${distTag}.`
    };
    onUpdateDonationStatus(don.id, DONATION_STATUS.ASSIGNED_AWAITING_ACCEPTANCE, meta, 'Admin');
    setSelectedVolunteerId(targetVol.id);
    setSelectedDonationId(don.id);
    setDispatchFeedback(
      `✓ Sent #${don.publicReference} (${don.quantityMeals} meals) & pickup address "${don.pickupAddress}" to ${targetVol.name}${distTag}.`
    );
    setTimeout(() => setDispatchFeedback(''), 7000);
  };

  const selectedVolObj = selectedVolunteerId
    ? volunteers.find(v => v.id === selectedVolunteerId || v._id === selectedVolunteerId)
    : null;

  const hotspotZones = useMemo(
    () => destinations.filter(d => d.zoneCategory === 'HOTSPOT' || (d.type || '').toLowerCase().includes('need')),
    [destinations]
  );

  const navItems = [
    { id: 'OVERVIEW', label: 'Command Desk', icon: LayoutDashboard, badge: priorityQueue.length > 0 ? priorityQueue.length : null, badgeType: 'alert' },
    { id: 'LIVE_MAP', label: 'Tactical Map & GPS', icon: MapIcon, badge: Object.keys(liveLocations || {}).length || corridors.length, badgeType: 'cyan' },
    { id: 'LEDGER', label: 'Dispatch Ledger', icon: Activity, badge: donations.length },
    { id: 'PROOFS', label: 'Proof Audits', icon: CheckCircle2, badge: proofsAwaiting.length || null, badgeType: 'alert' },
    { id: 'CORRIDORS', label: 'Corridor Traffic', icon: Compass, badge: simulatedJamCorridorId ? '1 JAM' : null, badgeType: 'alert' },
    { id: 'VOLUNTEERS', label: 'Sevak Fleet (KYC)', icon: UserCheck, badge: pendingVolunteers.length ? `${pendingVolunteers.length} KYC` : volunteers.length, badgeType: pendingVolunteers.length ? 'alert' : 'cyan' },
    { id: 'HOTSPOTS', label: 'Need Hotspots', icon: Flame, badge: hotspotZones.length > 0 ? hotspotZones.length : 'NEW', badgeType: hotspotZones.length > 0 ? 'alert' : 'cyan' },
    { id: 'DESTINATIONS', label: 'Shelter Network', icon: Building, badge: destinations.length },
    { id: 'DONORS', label: 'Donor Registry', icon: HeartHandshake, badge: donorRegistryRows.length }
  ];

  const renderLedgerTable = (rows, emptyHeading, emptySub) => (
    <div className="admin-table-wrapper">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Ref &amp; Food Payload</th>
            <th>Meals</th>
            <th>Safety Window</th>
            <th>Pickup Vector</th>
            <th>Assigned Sevak / Hub</th>
            <th>Status</th>
            <th style={{ textAlign: 'right' }}>Command</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((donation) => {
            const foodThumbs = Array.isArray(donation.foodPhotos) && donation.foodPhotos.length > 0
              ? donation.foodPhotos
              : (donation.foodPhoto ? [donation.foodPhoto] : []);
            const hasPickupProof = Boolean(donation.pickupPhoto);
            const hasDistProof = Boolean(donation.proofDetails?.distributionPhoto);
            const assignedVolObj = volunteers.find(
              v => v.id === donation.assignedVolunteerId || v.name === donation.assignedVolunteerName
            );

            return (
            <tr key={donation.id}>
              <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ display: 'flex', gap: '3px', flexShrink: 0 }}>
                    {foodThumbs.slice(0, 2).map((thumb, tIdx) => (
                      <img
                        key={tIdx}
                        src={thumb}
                        alt=""
                        style={{ width: '34px', height: '34px', borderRadius: '6px', objectFit: 'cover', border: '1px solid #1e3252' }}
                      />
                    ))}
                    {hasDistProof && (
                      <img
                        src={donation.proofDetails.distributionPhoto}
                        alt="Delivery proof"
                        title="Delivery Proof Photo"
                        style={{ width: '34px', height: '34px', borderRadius: '6px', objectFit: 'cover', border: '1.5px solid #10b981' }}
                      />
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ color: '#f8fafc', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '190px' }}>
                      {donation.foodDescription}
                    </strong>
                    <div className="cyber-mono" style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                      #{donation.publicReference} • {donation.donorName}{donation.donorPhone ? ` (${donation.donorPhone})` : ''}
                    </div>
                    <div className="cyber-mono" style={{ fontSize: '9.5px', color: '#64748b' }}>
                      📷 {foodThumbs.length} food{hasPickupProof ? ' + pickup' : ''}{hasDistProof ? ' + delivery proof' : ''}
                    </div>
                  </div>
                </div>
              </td>

              <td className="cyber-mono" style={{ fontWeight: 800, color: '#fbbf24', whiteSpace: 'nowrap' }}>
                {donation.quantityMeals}
                {donation.proofDetails?.peopleServed && (
                  <div style={{ fontSize: '9.5px', color: '#34d399', fontWeight: 700 }}>
                    {donation.proofDetails.peopleServed} fed
                  </div>
                )}
              </td>

              <td>
                {donation.safeConsumptionDeadline ? (
                  <CountdownTimer targetTime={donation.safeConsumptionDeadline} compact />
                ) : (
                  <span style={{ fontSize: '11px', color: '#64748b' }}>--</span>
                )}
              </td>

              <td style={{ maxWidth: '185px' }}>
                <div style={{ fontSize: '12px', color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={donation.pickupAddress}>
                  📍 {donation.pickupAddress}
                </div>
                {donation.pickupLandmark && (
                  <div style={{ fontSize: '10px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {donation.pickupLandmark}
                  </div>
                )}
              </td>

              <td>
                <div style={{ fontSize: '12px', fontWeight: 600, color: donation.assignedVolunteerName ? '#7dd3fc' : '#64748b' }}>
                  {donation.assignedVolunteerName || 'Unassigned'}
                  {assignedVolObj?.phone ? ` (${assignedVolObj.phone})` : ''}
                </div>
                {donation.destinationName && (
                  <div style={{ fontSize: '10.5px', color: '#34d399', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '165px' }} title={donation.destinationName}>
                    ➔ {donation.destinationName}
                  </div>
                )}
              </td>

              <td>
                <StatusChip status={donation.status} />
              </td>

              <td style={{ textAlign: 'right' }}>
                {donation.status === DONATION_STATUS.SUBMITTED ||
                donation.status === DONATION_STATUS.UNDER_REVIEW ||
                donation.status === DONATION_STATUS.APPROVED_FOR_MATCHING ? (
                  <Button variant="primary" size="sm" icon={Zap} onClick={() => setReviewingDonation(donation)}>
                    Dispatch
                  </Button>
                ) : donation.status === DONATION_STATUS.PROOF_SUBMITTED ? (
                  <Button variant="success" size="sm" icon={CheckCircle2} onClick={() => setReviewingProof(donation)}>
                    Verify Proof
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" icon={Eye} onClick={() => setReviewingDonation(donation)}>
                    Full Audit
                  </Button>
                )}
              </td>
            </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan="7" style={{ textAlign: 'center', padding: '32px 16px', color: '#64748b' }}>
                <p style={{ fontSize: '13.5px', fontWeight: 700, color: '#cbd5e1', margin: 0 }}>{emptyHeading}</p>
                <p style={{ fontSize: '12px', marginTop: '5px', maxWidth: '420px', margin: '5px auto 0' }}>{emptySub}</p>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="cyber-shell animate-fade-in">
      {/* ================= LEFT VERTICAL CYBER COMMAND RAIL ================= */}
      <aside className="cyber-rail">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.25) 0%, rgba(245, 158, 11, 0.22) 100%)',
                border: '1px solid rgba(56, 189, 248, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#38bdf8'
              }}
            >
              <ShieldCheck size={18} />
            </div>
            <div>
              <div className="cyber-mono" style={{ fontSize: '12.5px', fontWeight: 800, color: '#f8fafc', letterSpacing: '0.06em' }}>
                ANNASETU<span style={{ color: '#38bdf8' }}>//OPS</span>
              </div>
              <div className="cyber-mono" style={{ fontSize: '10px', color: '#34d399', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#22c55e' }} className="animate-pulse" />
                {backendStatus?.databaseMode === 'MONGODB' ? 'ATLAS ONLINE' : 'NODE :5000 READY'}
              </div>
            </div>
          </div>

          <div
            className="cyber-mono"
            style={{
              fontSize: '10.5px',
              fontWeight: 700,
              color: '#7dd3fc',
              padding: '3px 7px',
              borderRadius: '6px',
              backgroundColor: 'rgba(56, 189, 248, 0.1)',
              border: '1px solid rgba(56, 189, 248, 0.25)'
            }}
          >
            {clockTick} IST
          </div>
        </div>

        {/* Navigation Modules */}
        <nav className="cyber-rail-nav" aria-label="Operations Command Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`cyber-nav-btn ${isActive ? 'active' : ''}`}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Icon size={15} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className={`cyber-nav-badge ${item.badgeType || ''}`}>{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* System Watchdog & Session Controls */}
        <div
          style={{
            marginTop: 'auto',
            paddingTop: '12px',
            borderTop: '1px solid #162642',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <div
            style={{
              padding: '9px 10px',
              borderRadius: '10px',
              backgroundColor: 'rgba(5, 10, 20, 0.8)',
              border: '1px solid #162642',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px'
            }}
          >
            <div className="cyber-mono" style={{ fontSize: '9.5px', fontWeight: 700, color: '#64748b', letterSpacing: '0.06em' }}>
              AUTONOMOUS WATCHDOGS
            </div>
            <div className="cyber-mono" style={{ fontSize: '10.5px', color: '#34d399', display: 'flex', justifyContent: 'space-between' }}>
              <span>EXPIRY GUARD (60s)</span>
              <span>ARMED</span>
            </div>
            <div className="cyber-mono" style={{ fontSize: '10.5px', color: '#7dd3fc', display: 'flex', justifyContent: 'space-between' }}>
              <span>OFFER TIMEOUT (15m)</span>
              <span>ARMED</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {onNavigateApp && (
              <Button variant="outline" size="sm" icon={Smartphone} onClick={onNavigateApp} style={{ flex: 1, fontSize: '11px' }}>
                Community App
              </Button>
            )}
            {onLogoutAdmin && (
              <Button variant="outline" size="sm" icon={LogOut} onClick={onLogoutAdmin} style={{ fontSize: '11px', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.35)' }}>
                Lock
              </Button>
            )}
          </div>
        </div>
      </aside>

      {/* ================= MAIN OPERATIONS WORKSPACE ================= */}
      <div className="cyber-workspace">
        {/* Top Command Header Bar */}
        <div className="cyber-topbar">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: 'clamp(16px, 2.2vw, 20px)', fontWeight: 800, margin: 0, color: '#f8fafc', letterSpacing: '-0.01em' }}>
                MAHARASHTRA SURPLUS FOOD RESCUE // COMMAND CENTER
              </h1>
              <span
                className="cyber-mono"
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '999px',
                  backgroundColor: priorityQueue.length > 0 ? 'rgba(245, 158, 11, 0.18)' : 'rgba(16, 185, 129, 0.16)',
                  color: priorityQueue.length > 0 ? '#fbbf24' : '#34d399',
                  border: `1px solid ${priorityQueue.length > 0 ? 'rgba(245, 158, 11, 0.45)' : 'rgba(16, 185, 129, 0.4)'}`
                }}
              >
                {priorityQueue.length > 0 ? `⚠ ${priorityQueue.length} QUEUE ACTION(S) PENDING` : '✓ ALL QUEUES NOMINAL'}
              </span>
            </div>
            <p style={{ fontSize: '11.5px', color: '#94a3b8', margin: '2px 0 0' }}>
              Real-time dispatch telemetry, shelter capacity load, volunteer KYC control &amp; Maharashtra route tracking.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div className="admin-search-wrapper" style={{ width: '220px' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', zIndex: 1 }} />
              <input
                type="text"
                placeholder="Search #Ref, food, donor, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '31px', height: '34px', fontSize: '12px' }}
              />
            </div>

            <Button variant="outline" size="sm" icon={Download} onClick={handleExportCsv} style={{ fontSize: '11.5px' }}>
              Export CSV
            </Button>

            <Button
              variant="outline"
              size="sm"
              icon={Flame}
              onClick={() => setActiveTab('HOTSPOTS')}
              style={{ fontSize: '11.5px', borderColor: 'rgba(249, 115, 22, 0.45)', color: '#fdba74' }}
            >
              Need Hotspots ({hotspotZones.length})
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => {
                setEditingDestination(null);
                setIsAddDestModalOpen(true);
              }}
              style={{ fontSize: '11.5px' }}
            >
              Add Shelter
            </Button>
          </div>
        </div>

        {/* 6-Card HUD Readout Strip */}
        <div className="cyber-hud-strip">
          <div className={`cyber-hud-card ${activeTab === 'LEDGER' && ledgerFilter === 'COMPLETED' ? 'active' : ''}`} onClick={() => { setActiveTab('LEDGER'); setLedgerFilter('COMPLETED'); }}>
            <div className="cyber-hud-label">
              <span>DELIVERED RESCUES</span>
              <TrendingUp size={13} style={{ color: '#34d399' }} />
            </div>
            <div className="cyber-hud-value" style={{ color: '#34d399' }}>{completedRescues.length}</div>
            <div className="cyber-hud-sub">{totalMealsDelivered} meals delivered • {donations.length} total req</div>
          </div>

          <div
            className={`cyber-hud-card ${activeTab === 'LEDGER' && ledgerFilter === 'UNREVIEWED' ? 'active' : ''}`}
            style={{ borderColor: unreviewed.length > 0 ? 'rgba(245, 158, 11, 0.55)' : undefined }}
            onClick={() => { setActiveTab('LEDGER'); setLedgerFilter('UNREVIEWED'); }}
          >
            <div className="cyber-hud-label">
              <span>PENDING TRIAGE</span>
              <AlertTriangle size={13} style={{ color: '#fbbf24' }} />
            </div>
            <div className="cyber-hud-value" style={{ color: unreviewed.length > 0 ? '#fbbf24' : '#f8fafc' }}>{unreviewed.length}</div>
            <div className="cyber-hud-sub">Awaiting admin dispatch</div>
          </div>

          <div className={`cyber-hud-card ${activeTab === 'LEDGER' && ledgerFilter === 'ACTIVE' ? 'active' : ''}`} onClick={() => { setActiveTab('LEDGER'); setLedgerFilter('ACTIVE'); }}>
            <div className="cyber-hud-label">
              <span>ACTIVE TRANSIT</span>
              <Radio size={13} style={{ color: '#38bdf8' }} />
            </div>
            <div className="cyber-hud-value" style={{ color: '#38bdf8' }}>{activeOps.length}</div>
            <div className="cyber-hud-sub">{awaitingOffers.length} awaiting courier accept</div>
          </div>

          <div className={`cyber-hud-card ${activeTab === 'PROOFS' ? 'active' : ''}`} onClick={() => setActiveTab('PROOFS')}>
            <div className="cyber-hud-label">
              <span>PROOF AUDITS</span>
              <CheckCircle2 size={13} style={{ color: '#a78bfa' }} />
            </div>
            <div className="cyber-hud-value" style={{ color: proofsAwaiting.length > 0 ? '#c4b5fd' : '#f8fafc' }}>{proofsAwaiting.length}</div>
            <div className="cyber-hud-sub">Delivery photos queued</div>
          </div>

          <div className={`cyber-hud-card ${activeTab === 'VOLUNTEERS' ? 'active' : ''}`} onClick={() => setActiveTab('VOLUNTEERS')}>
            <div className="cyber-hud-label">
              <span>SEVAKS ONLINE</span>
              <UserCheck size={13} style={{ color: '#22c55e' }} />
            </div>
            <div className="cyber-hud-value" style={{ color: '#86efac' }}>
              {onlineVolunteers.length}<span style={{ fontSize: '13px', color: '#64748b' }}>/{volunteers.length}</span>
            </div>
            <div className="cyber-hud-sub">{pendingVolunteers.length} pending KYC verify</div>
          </div>

          <div className={`cyber-hud-card ${activeTab === 'DESTINATIONS' ? 'active' : ''}`} onClick={() => setActiveTab('DESTINATIONS')}>
            <div className="cyber-hud-label">
              <span>SHELTER LOAD</span>
              <Building size={13} style={{ color: '#f59e0b' }} />
            </div>
            <div className="cyber-hud-value">{shelterCapacityStats.pct}%</div>
            <div className="cyber-hud-sub">
              {shelterCapacityStats.activeCount} active hubs • {shelterCapacityStats.totalCap} cap
            </div>
          </div>
        </div>

        {/* ================= MODULE 1: COMMAND DESK OVERVIEW (VOLUNTEERS | MAP | DONOR REQUESTS) ================= */}
        {activeTab === 'OVERVIEW' && (
          <>
            {dispatchFeedback && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(16, 185, 129, 0.16)',
                  border: '1px solid rgba(16, 185, 129, 0.45)',
                  color: '#a7f3d0',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <CheckCircle2 size={16} style={{ color: '#34d399', flexShrink: 0 }} />
                <span>{dispatchFeedback}</span>
              </div>
            )}

            {/* 3-Column Side-by-Side Desk: Active Volunteers | Live Tactical Map | Live Donor Requests */}
            <div className="cyber-ops-3col">
              {/* LEFT SIDEBAR: LIVE ACTIVE VOLUNTEERS & AREAS */}
              <div className="cyber-panel" style={{ padding: '12px' }}>
                <div className="cyber-panel-header">
                  <span className="cyber-panel-title">
                    <UserCheck size={14} style={{ color: '#34d399' }} />
                    Live Volunteers ({onlineVolunteers.length}/{volunteers.length})
                  </span>
                  {selectedVolunteerId && (
                    <button
                      type="button"
                      onClick={() => setSelectedVolunteerId(null)}
                      className="cyber-mono"
                      style={{ fontSize: '10px', color: '#f87171', fontWeight: 700, cursor: 'pointer' }}
                    >
                      CLEAR RED ROUTE
                    </button>
                  )}
                </div>

                <p style={{ fontSize: '11px', color: '#94a3b8', margin: '-4px 0 2px', lineHeight: 1.35 }}>
                  Click any volunteer to highlight their active route in <strong style={{ color: '#f87171' }}>RED</strong> on the map.
                </p>

                <div className="cyber-side-feed">
                  {volunteers.length === 0 ? (
                    <div style={{ padding: '18px 10px', textAlign: 'center', borderRadius: '10px', border: '1px dashed #1e3252' }}>
                      <p className="cyber-mono" style={{ fontSize: '11px', color: '#94a3b8', margin: 0 }}>NO VOLUNTEERS REGISTERED</p>
                    </div>
                  ) : (
                    getRankedVolunteersForDonation(activeSelectedDonation).map(({ vol, distKm }, rankIdx) => {
                      const isSelected = selectedVolunteerId === vol.id;
                      const isOnline = vol.status === VOLUNTEER_STATUS.VERIFIED_ACTIVE && vol.isAvailable;
                      const isNearest = rankIdx === 0 && activeSelectedDonation && distKm !== null && vol.status === VOLUNTEER_STATUS.VERIFIED_ACTIVE;
                      const parsedRoute = parseVolunteerRouteStops(vol.preferableRoute, vol.serviceAreas);
                      const hasLiveGps = Boolean(liveLocations?.[vol.id]);
                      const canDirectSend =
                        activeSelectedDonation &&
                        (activeSelectedDonation.status === DONATION_STATUS.SUBMITTED ||
                          activeSelectedDonation.status === DONATION_STATUS.UNDER_REVIEW ||
                          activeSelectedDonation.status === DONATION_STATUS.APPROVED_FOR_MATCHING ||
                          activeSelectedDonation.status === DONATION_STATUS.ASSIGNED_AWAITING_ACCEPTANCE);

                      return (
                        <div
                          key={vol.id}
                          onClick={() => setSelectedVolunteerId(prev => (prev === vol.id ? null : vol.id))}
                          className={`cyber-select-card ${isSelected ? 'selected-vol' : ''}`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedVolunteerId(prev => (prev === vol.id ? null : vol.id));
                            }
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <strong style={{ fontSize: '12.5px', color: '#f8fafc' }}>{vol.name}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              {isNearest && (
                                <span
                                  className="cyber-mono"
                                  style={{
                                    fontSize: '9px',
                                    fontWeight: 800,
                                    padding: '1px 5px',
                                    borderRadius: '4px',
                                    backgroundColor: 'rgba(245, 158, 11, 0.22)',
                                    color: '#fbbf24',
                                    border: '1px solid rgba(245, 158, 11, 0.45)'
                                  }}
                                >
                                  ⚡ NEAREST
                                </span>
                              )}
                              <span
                                className="cyber-mono"
                                style={{
                                  fontSize: '9.5px',
                                  fontWeight: 700,
                                  padding: '1px 6px',
                                  borderRadius: '999px',
                                  backgroundColor: isOnline ? 'rgba(16, 185, 129, 0.18)' : 'rgba(100, 116, 139, 0.2)',
                                  color: isOnline ? '#34d399' : '#94a3b8'
                                }}
                              >
                                {isOnline ? '● ACTIVE' : vol.status === VOLUNTEER_STATUS.PENDING ? 'KYC' : '○ OFF'}
                              </span>
                            </div>
                          </div>

                          <div style={{ fontSize: '11px', color: '#7dd3fc', fontWeight: 600 }}>
                            📍 {parsedRoute.city} • {parsedRoute.stops.slice(0, 3).join(', ')}
                          </div>

                          <div style={{ fontSize: '10.5px', color: '#94a3b8', display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                            <span>{vol.transportType?.split('(')[0].trim() || 'Courier'}</span>
                            {distKm !== null && (
                              <span className="cyber-mono" style={{ color: isNearest ? '#fbbf24' : '#cbd5e1', fontWeight: 700 }}>
                                {distKm} km away
                              </span>
                            )}
                          </div>

                          {hasLiveGps && (
                            <div className="cyber-mono" style={{ fontSize: '9.5px', color: '#34d399' }}>
                              🛰 Live GPS: {liveLocations[vol.id].lat.toFixed(4)}, {liveLocations[vol.id].lng.toFixed(4)}
                            </div>
                          )}

                          {isSelected && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginTop: '3px', paddingTop: '5px', borderTop: '1px solid rgba(239, 68, 68, 0.3)' }}>
                              <span className="cyber-mono" style={{ fontSize: '9.5px', color: '#fca5a5', fontWeight: 700 }}>
                                🔴 RED ROUTE ON MAP
                              </span>
                              {canDirectSend && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDirectDispatchToVolunteer(activeSelectedDonation, vol, distKm);
                                  }}
                                  style={{ fontSize: '10px', padding: '3px 7px', minHeight: '26px' }}
                                >
                                  Send Address ➔
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* CENTER PANEL: LIVE OPERATIONS MAP (VOLUNTEERS + DONOR REQUESTS + RED ACTIVE ROUTE) */}
              <div className="cyber-panel" style={{ padding: '12px' }}>
                {selectedVolObj && (
                  <div
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(239, 68, 68, 0.14)',
                      border: '1px solid rgba(239, 68, 68, 0.45)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      fontSize: '11.5px'
                    }}
                  >
                    <span style={{ color: '#fecaca', fontWeight: 700 }}>
                      🔴 Showing Active Route (RED): <strong>{selectedVolObj.name}</strong> — {selectedVolObj.preferableRoute || 'Custom Corridor'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedVolunteerId(null)}
                      style={{ color: '#fca5a5', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Reset
                    </button>
                  </div>
                )}

                <LiveVolunteerRouteMap
                  corridors={corridors}
                  donations={donations}
                  volunteers={volunteers}
                  destinations={destinations}
                  selectedCity={selectedCity}
                  onSelectCity={handleSelectCity}
                  selectedVolunteerId={selectedVolunteerId}
                  selectedDonationId={activeSelectedDonation?.id || null}
                  onSelectVolunteerPin={(vid) => setSelectedVolunteerId(vid)}
                  onSelectDonationPin={(did) => setSelectedDonationId(did)}
                  simulatedJamCorridorId={simulatedJamCorridorId}
                  onToggleJam={handleToggleMapJam}
                  onExecuteDetour={handleExecuteMapDetour}
                  onOpenAdvisory={() => setActiveTab('CORRIDORS')}
                  height="385px"
                />
              </div>

              {/* RIGHT SIDEBAR: LIVE DONOR FOOD REQUESTS & NEAREST VOLUNTEER DISPATCH */}
              <div className="cyber-panel" style={{ padding: '12px' }}>
                <div className="cyber-panel-header">
                  <span className="cyber-panel-title">
                    <HeartHandshake size={14} style={{ color: '#fbbf24' }} />
                    Live Donor Requests ({liveDonorRequests.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('LEDGER');
                      setLedgerFilter('UNREVIEWED');
                    }}
                    className="cyber-mono"
                    style={{ fontSize: '10px', fontWeight: 700, color: '#38bdf8', cursor: 'pointer' }}
                  >
                    LEDGER ➔
                  </button>
                </div>

                <p style={{ fontSize: '11px', color: '#94a3b8', margin: '-4px 0 2px', lineHeight: 1.35 }}>
                  Click a request to locate donor on map &amp; dispatch nearest active volunteer.
                </p>

                <div className="cyber-side-feed">
                  {liveDonorRequests.length === 0 ? (
                    <div style={{ padding: '18px 10px', textAlign: 'center', borderRadius: '10px', backgroundColor: 'rgba(16, 185, 129, 0.06)', border: '1px dashed rgba(16, 185, 129, 0.3)' }}>
                      <p className="cyber-mono" style={{ fontSize: '11px', fontWeight: 700, color: '#34d399', margin: 0 }}>
                        NO ACTIVE DONOR REQUESTS
                      </p>
                      <p style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                        Incoming surplus food donations will stream here live.
                      </p>
                    </div>
                  ) : (
                    liveDonorRequests.map((item) => {
                      const isSelected = activeSelectedDonation?.id === item.id;
                      const minsLeft = item.safeConsumptionDeadline
                        ? Math.round((new Date(item.safeConsumptionDeadline).getTime() - nowMs) / 60000)
                        : null;
                      const isCritical = minsLeft !== null && minsLeft <= 90;
                      const isProof = item.status === DONATION_STATUS.PROOF_SUBMITTED;
                      const needsDispatch =
                        item.status === DONATION_STATUS.SUBMITTED ||
                        item.status === DONATION_STATUS.UNDER_REVIEW ||
                        item.status === DONATION_STATUS.APPROVED_FOR_MATCHING;
                      const rankedNearest = getRankedVolunteersForDonation(item)[0];
                      const nearestVol = rankedNearest?.vol;
                      const nearestDist = rankedNearest?.distKm;

                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedDonationId(item.id)}
                          className={`cyber-select-card ${isSelected ? 'selected-donor' : ''}`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedDonationId(item.id);
                            }
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span className="cyber-mono" style={{ fontSize: '11px', fontWeight: 800, color: isCritical ? '#f87171' : '#fbbf24' }}>
                              #{item.publicReference} • {item.quantityMeals} Meals
                            </span>
                            <StatusChip status={item.status} />
                          </div>

                          <strong style={{ fontSize: '12px', color: '#f8fafc', lineHeight: 1.3 }}>
                            {item.foodDescription}
                          </strong>

                          <div style={{ fontSize: '11px', color: '#cbd5e1', lineHeight: 1.35 }}>
                            📍 {item.pickupAddress}
                          </div>

                          <div className="cyber-mono" style={{ fontSize: '10px', color: '#94a3b8', display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                            <span>Donor: {item.donorName}</span>
                            <span style={{ color: isCritical ? '#fca5a5' : '#94a3b8' }}>
                              {minsLeft !== null ? `${Math.max(0, minsLeft)}m left` : ''}
                            </span>
                          </div>

                          {(() => {
                            const photos = Array.isArray(item.foodPhotos) && item.foodPhotos.length > 0
                              ? item.foodPhotos
                              : (item.foodPhoto ? [item.foodPhoto] : []);
                            if (photos.length === 0) return null;
                            return (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                                {photos.slice(0, 4).map((src, pIdx) => (
                                  <img
                                    key={pIdx}
                                    src={src}
                                    alt={`Food ${pIdx + 1}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setReviewingDonation(item);
                                    }}
                                    style={{
                                      width: '32px',
                                      height: '32px',
                                      borderRadius: '5px',
                                      objectFit: 'cover',
                                      border: '1px solid #334155',
                                      cursor: 'pointer'
                                    }}
                                  />
                                ))}
                                <span className="cyber-mono" style={{ fontSize: '9.5px', color: '#94a3b8', marginLeft: '2px' }}>
                                  📷 {photos.length} photo{photos.length > 1 ? 's' : ''}
                                </span>
                              </div>
                            );
                          })()}

                          {needsDispatch && nearestVol && (
                            <div className="cyber-mono" style={{ fontSize: '10px', color: '#fbbf24', fontWeight: 700 }}>
                              ⚡ Near Path: {nearestVol.name}{nearestDist !== null ? ` (~${nearestDist} km)` : ''}
                            </div>
                          )}

                          {item.assignedVolunteerName && (
                            <div className="cyber-mono" style={{ fontSize: '10px', color: '#7dd3fc', fontWeight: 700 }}>
                              🏍 Assigned: {item.assignedVolunteerName}
                            </div>
                          )}

                          {/* Quick Nearest-Volunteer Dispatch Controls */}
                          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '3px', paddingTop: '5px', borderTop: '1px solid #162642' }}>
                            {isProof ? (
                              <Button
                                variant="success"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReviewingProof(item);
                                }}
                                style={{ flex: 1, fontSize: '10.5px', minHeight: '28px', padding: '4px 8px' }}
                              >
                                ✅ Verify Proof
                              </Button>
                            ) : (
                              <>
                                {needsDispatch && nearestVol && (
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    icon={Zap}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDirectDispatchToVolunteer(item, nearestVol, nearestDist);
                                    }}
                                    style={{ flex: 1, fontSize: '10px', minHeight: '28px', padding: '4px 7px' }}
                                    title={`Send donor address directly to nearest volunteer ${nearestVol.name}`}
                                  >
                                    Send Nearest ({nearestVol.name.split(' ')[0]}{nearestDist !== null ? ` • ${nearestDist}km` : ''})
                                  </Button>
                                )}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReviewingDonation(item);
                                  }}
                                  style={{ fontSize: '10px', minHeight: '28px', padding: '4px 8px' }}
                                >
                                  {needsDispatch ? 'Options' : 'Manage'}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Real-Time Telemetry Event Terminal */}
            <div className="cyber-panel">
              <div className="cyber-panel-header">
                <span className="cyber-panel-title">
                  <Terminal size={14} style={{ color: '#38bdf8' }} />
                  Live System Telemetry Console
                </span>
                <span className="cyber-mono" style={{ fontSize: '10px', color: '#34d399' }}>
                  STREAMING
                </span>
              </div>

              <div className="cyber-terminal-feed">
                {telemetryEvents.length === 0 ? (
                  <div className="cyber-log-row">
                    <span style={{ color: '#64748b' }}>[{clockTick}]</span>
                    <span style={{ color: '#38bdf8' }}>[SYS]</span>
                    <span style={{ color: '#cbd5e1' }}>
                      Control room initialized. Listening on Socket.io &amp; MongoDB Atlas...
                    </span>
                  </div>
                ) : (
                  telemetryEvents.map((ev) => (
                    <div key={ev.id} className={`cyber-log-row ${ev.tone}`}>
                      <span style={{ color: '#64748b', flexShrink: 0 }}>[{ev.timeLabel}]</span>
                      <span style={{ color: ev.tone === 'urgent' ? '#fbbf24' : ev.tone === 'success' ? '#34d399' : '#38bdf8', fontWeight: 700, flexShrink: 0 }}>
                        [{ev.tag}]
                      </span>
                      <span style={{ color: '#cbd5e1', wordBreak: 'break-word' }}>{ev.text}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Bottom Master Ledger Table */}
            <div className="cyber-panel">
              <div className="cyber-panel-header">
                <span className="cyber-panel-title">
                  <Activity size={14} style={{ color: '#38bdf8' }} />
                  Active &amp; Recent Food Rescues Matrix ({filterList(donations).length})
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <Button variant="outline" size="sm" onClick={() => setActiveTab('LEDGER')} style={{ fontSize: '11px' }}>
                    Full Ledger View ➔
                  </Button>
                </div>
              </div>
              {renderLedgerTable(
                filterList(donations).slice(0, 12),
                'No surplus food reports yet',
                'Once donors submit surplus food from the community app, missions populate live in this matrix.'
              )}
            </div>
          </>
        )}

        {/* ================= MODULE 2: FULL-SCREEN TACTICAL MAP ================= */}
        {activeTab === 'LIVE_MAP' && (
          <div className="cyber-panel" style={{ padding: '14px' }}>
            <LiveVolunteerRouteMap
              corridors={corridors}
              donations={donations}
              volunteers={volunteers}
              destinations={destinations}
              selectedCity={selectedCity}
              onSelectCity={handleSelectCity}
              simulatedJamCorridorId={simulatedJamCorridorId}
              onToggleJam={handleToggleMapJam}
              onExecuteDetour={handleExecuteMapDetour}
              onOpenAdvisory={() => setActiveTab('CORRIDORS')}
              height="560px"
            />
          </div>
        )}

        {/* ================= MODULE 3: DISPATCH LEDGER ================= */}
        {activeTab === 'LEDGER' && (
          <div className="cyber-panel">
            <div className="cyber-panel-header" style={{ flexWrap: 'wrap' }}>
              <span className="cyber-panel-title">
                <Activity size={14} style={{ color: '#38bdf8' }} />
                Surplus Food Dispatch Ledger ({filterList(ledgerSource).length})
              </span>
              <div className="admin-filter-tabs">
                {[
                  { id: 'ALL', label: `All (${donations.length})` },
                  { id: 'UNREVIEWED', label: `Pending (${unreviewed.length})` },
                  { id: 'ACTIVE', label: `In Transit (${activeOps.length})` },
                  { id: 'COMPLETED', label: `Completed (${completedRescues.length})` },
                  { id: 'EXPIRED', label: `Expired/Closed (${expiredOrRejected.length})` }
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLedgerFilter(f.id)}
                    className="admin-filter-tab"
                    style={{
                      backgroundColor: ledgerFilter === f.id ? '#38bdf8' : 'transparent',
                      color: ledgerFilter === f.id ? '#050a14' : '#94a3b8'
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            {renderLedgerTable(
              filterList(ledgerSource),
              'No reports match this filter',
              'Switch ledger tabs or clear your search query to inspect other rescue missions.'
            )}
          </div>
        )}

        {/* ================= MODULE 4: PROOF AUDITS ================= */}
        {activeTab === 'PROOFS' && (
          <div className="cyber-panel">
            <div className="cyber-panel-header">
              <span className="cyber-panel-title">
                <CheckCircle2 size={14} style={{ color: '#34d399' }} />
                Distribution Proof Verification Queue ({filterList(proofsAwaiting).length})
              </span>
            </div>
            {renderLedgerTable(
              filterList(proofsAwaiting),
              'No distribution proofs awaiting review',
              'When volunteers deliver meals and upload shelter hand-off photos, audit cases appear here.'
            )}
          </div>
        )}

        {/* ================= MODULE 5: CORRIDORS & TRAFFIC ================= */}
        {activeTab === 'CORRIDORS' && (
          <CorridorTrafficCommand
            donations={donations}
            volunteers={volunteers}
            destinations={destinations}
            selectedCity={selectedCity}
            onSelectCity={handleSelectCity}
            onRerouteMission={(donationId, note, bypassRoute, corridorName) => {
              storageService.rerouteMission(donationId, corridorName, bypassRoute, note);
            }}
            onBroadcastAdvisory={(corridorName, message) => {
              storageService.broadcastAdvisory(corridorName, message);
            }}
          />
        )}

        {/* ================= MODULE 6: SEVAK FLEET & KYC ================= */}
        {activeTab === 'VOLUNTEERS' && (
          <div className="cyber-panel">
            <div className="cyber-panel-header" style={{ flexWrap: 'wrap' }}>
              <span className="cyber-panel-title">
                <UserCheck size={14} style={{ color: '#38bdf8' }} />
                Annasevak Volunteer Fleet &amp; KYC Control ({filteredVolunteers.length})
              </span>
              <div className="admin-filter-tabs">
                {[
                  { id: 'ALL', label: `All (${volunteers.length})` },
                  { id: 'PENDING', label: `Pending KYC (${pendingVolunteers.length})` },
                  { id: 'ONLINE', label: `Online Ready (${onlineVolunteers.length})` },
                  { id: 'SUSPENDED', label: `Suspended/Rejected (${suspendedVolunteers.length})` }
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setVolunteerFilter(f.id)}
                    className="admin-filter-tab"
                    style={{
                      backgroundColor: volunteerFilter === f.id ? '#38bdf8' : 'transparent',
                      color: volunteerFilter === f.id ? '#050a14' : '#94a3b8'
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Volunteer</th>
                    <th>KYC &amp; Live Duty</th>
                    <th>Transport</th>
                    <th>Route &amp; Service Areas</th>
                    <th>Performance</th>
                    <th style={{ textAlign: 'right' }}>Authority</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVolunteers.map((vol) => {
                    const volActiveRescue = donations.find(
                      d =>
                        (d.assignedVolunteerId === vol.id || d.assignedVolunteerName === vol.name) &&
                        (d.status === DONATION_STATUS.ACCEPTED ||
                          d.status === DONATION_STATUS.VOLUNTEER_AT_PICKUP ||
                          d.status === DONATION_STATUS.PICKED_UP ||
                          d.status === DONATION_STATUS.DISTRIBUTION_IN_PROGRESS ||
                          d.status === DONATION_STATUS.PROOF_SUBMITTED)
                    );

                    return (
                      <tr key={vol.id}>
                        <td>
                          <strong style={{ color: '#f8fafc' }}>{vol.name}</strong>
                          <div className="cyber-mono" style={{ fontSize: '11px', color: '#64748b' }}>{vol.phone}</div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                            <span
                              className="cyber-mono"
                              style={{
                                padding: '2px 7px',
                                borderRadius: '999px',
                                fontSize: '10px',
                                fontWeight: 700,
                                backgroundColor:
                                  vol.status === 'VERIFIED_ACTIVE'
                                    ? 'var(--status-success-bg)'
                                    : vol.status === 'SUSPENDED' || vol.status === 'REJECTED'
                                    ? 'var(--status-danger-bg)'
                                    : 'var(--status-urgent-bg)',
                                color:
                                  vol.status === 'VERIFIED_ACTIVE'
                                    ? 'var(--status-success-text)'
                                    : vol.status === 'SUSPENDED' || vol.status === 'REJECTED'
                                    ? 'var(--status-danger-text)'
                                    : 'var(--status-urgent-text)',
                                border: `1px solid ${
                                  vol.status === 'VERIFIED_ACTIVE'
                                    ? 'var(--status-success-border)'
                                    : vol.status === 'SUSPENDED' || vol.status === 'REJECTED'
                                    ? 'var(--status-danger-border)'
                                    : 'var(--status-urgent-border)'
                                }`
                              }}
                            >
                              {vol.status}
                            </span>

                            {volActiveRescue ? (
                              <span className="cyber-mono" style={{ fontSize: '10px', color: '#38bdf8', fontWeight: 700 }}>
                                ● On Mission #{volActiveRescue.publicReference}
                              </span>
                            ) : vol.isAvailable ? (
                              <span className="cyber-mono" style={{ fontSize: '10px', color: '#34d399', fontWeight: 700 }}>
                                ● Online Ready
                              </span>
                            ) : (
                              <span className="cyber-mono" style={{ fontSize: '10px', color: '#64748b' }}>
                                ○ Offline
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ color: '#94a3b8' }}>{vol.transportType}</td>
                        <td style={{ color: '#94a3b8', maxWidth: '240px' }}>
                          <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#e2e8f0' }}>{vol.preferableRoute || 'Custom Corridor'}</div>
                          <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                            {vol.maximumDistanceKm} km • {Array.isArray(vol.serviceAreas) ? vol.serviceAreas.join(', ') : vol.serviceAreas}
                          </div>
                        </td>
                        <td>
                          <div className="cyber-mono" style={{ fontWeight: 700, color: '#fbbf24', fontSize: '12.5px' }}>
                            {vol.completedRescues || 0} rescues
                          </div>
                          <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                            {vol.rewardPoints || 100} pts • {vol.tier || 'Sevak'}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                            {vol.status === VOLUNTEER_STATUS.PENDING ? (
                              <Button variant="primary" size="sm" icon={UserCheck} onClick={() => setVerifyingVolunteer(vol)}>
                                Verify KYC
                              </Button>
                            ) : (
                              <>
                                {vol.status === VOLUNTEER_STATUS.VERIFIED_ACTIVE && vol.isAvailable && !volActiveRescue && unreviewed.length > 0 && (
                                  <Button variant="primary" size="sm" onClick={() => setReviewingDonation(unreviewed[0])}>
                                    ⚡ Dispatch
                                  </Button>
                                )}
                                <Button variant="outline" size="sm" onClick={() => setVerifyingVolunteer(vol)}>
                                  Manage
                                </Button>
                              </>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              icon={Trash2}
                              title={`Delete ${vol.name} profile & data`}
                              onClick={() => {
                                const vid = vol.id || vol._id;
                                if (window.confirm(`Permanently delete volunteer "${vol.name}" and all their profile, ID proof, GPS, and notification data?`)) {
                                  storageService.deleteVolunteer(vid);
                                  if (selectedVolunteerId === vid) setSelectedVolunteerId(null);
                                  setDispatchFeedback(`✓ Deleted volunteer "${vol.name}" and associated records.`);
                                  setTimeout(() => setDispatchFeedback(''), 5000);
                                }
                              }}
                              style={{ color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.35)', padding: '4px 8px' }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredVolunteers.length === 0 && (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '28px 16px', color: '#64748b' }}>
                        No volunteers in this category yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= MODULE 7: SHELTER NETWORK (FULL CRUD) ================= */}
        {activeTab === 'DESTINATIONS' && (
          <div className="cyber-panel">
            <div className="cyber-panel-header" style={{ flexWrap: 'wrap' }}>
              <div>
                <span className="cyber-panel-title">
                  <Building size={14} style={{ color: '#fbbf24' }} />
                  Verified Shelter Network &amp; Intake Quotas ({destinations.length})
                </span>
                <p style={{ fontSize: '11.5px', color: '#64748b', margin: '3px 0 0' }}>
                  Add, edit capacity, pause/reactivate, or remove shelter hubs across Maharashtra.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => {
                  setEditingDestination(null);
                  setIsAddDestModalOpen(true);
                }}
              >
                Add Shelter Hub
              </Button>
            </div>

            {filterList(destinations).length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center', borderRadius: '12px', border: '1px dashed #1e3252' }}>
                <p style={{ fontSize: '14px', fontWeight: 700, color: '#cbd5e1', margin: 0 }}>
                  No shelter distribution hubs registered yet
                </p>
                <p style={{ fontSize: '12px', color: '#64748b', margin: '6px auto 12px', maxWidth: '400px' }}>
                  Add at least one verified night shelter or community kitchen so Admin can allocate incoming surplus food dispatches.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  icon={Plus}
                  onClick={() => {
                    setEditingDestination(null);
                    setIsAddDestModalOpen(true);
                  }}
                >
                  Register First Shelter
                </Button>
              </div>
            ) : (
              <div className="admin-destinations-grid">
                {filterList(destinations).map((d) => {
                  const destId = d.id || d._id;
                  const isActive = d.active !== false;
                  const allocatedMeals = donations
                    .filter(
                      item =>
                        item.destinationId === destId &&
                        item.status !== DONATION_STATUS.REJECTED &&
                        item.status !== DONATION_STATUS.CANCELLED &&
                        item.status !== DONATION_STATUS.EXPIRED
                    )
                    .reduce((sum, item) => sum + (Number(item.quantityMeals) || 0), 0);
                  const maxCap = Number(d.capacityMeals) || 200;
                  const fillPct = Math.min(100, Math.round((allocatedMeals / maxCap) * 100));
                  const isNearCap = fillPct >= 80;
                  const isModerateCap = fillPct >= 50 && fillPct < 80;

                  return (
                    <div
                      key={destId}
                      className="as-card as-card-elevated"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        opacity: isActive ? 1 : 0.65,
                        borderColor: isActive ? '#1e3252' : '#475569'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', margin: 0 }}>{d.name}</h4>
                          <p style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 600, margin: '2px 0 0' }}>{d.type}</p>
                        </div>
                        <span
                          className="cyber-mono"
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '4px',
                            backgroundColor: isActive ? 'var(--status-success-bg)' : 'rgba(100, 116, 139, 0.2)',
                            color: isActive ? 'var(--status-success-text)' : '#94a3b8'
                          }}
                        >
                          {isActive ? 'ACTIVE' : 'PAUSED'}
                        </span>
                      </div>

                      <p style={{ fontSize: '11.5px', color: '#94a3b8', margin: 0 }}>📍 {d.address}</p>

                      {/* Daily Intake Quota */}
                      <div style={{ padding: '8px 10px', backgroundColor: '#060c18', borderRadius: '8px', border: '1px solid #162642' }}>
                        <div className="cyber-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', marginBottom: '4px' }}>
                          <span style={{ color: '#94a3b8' }}>Intake Quota:</span>
                          <strong style={{ color: isNearCap ? '#f87171' : isModerateCap ? '#fbbf24' : '#34d399' }}>
                            {allocatedMeals} / {maxCap} ({fillPct}%)
                          </strong>
                        </div>
                        <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${fillPct}%`,
                              height: '100%',
                              backgroundColor: isNearCap ? '#ef4444' : isModerateCap ? '#f59e0b' : '#10b981',
                              transition: 'width 0.35s ease'
                            }}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#64748b' }}>
                        <span>{d.contactPerson}</span>
                        <a href={`tel:${d.contactPhone}`} style={{ color: '#7dd3fc', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                          <Phone size={11} /> {d.contactPhone}
                        </a>
                      </div>

                      {/* Admin Shelter CRUD Controls */}
                      <div style={{ display: 'flex', gap: '6px', paddingTop: '8px', borderTop: '1px solid #162642', marginTop: 'auto' }}>
                        <Button
                          variant="outline"
                          size="sm"
                          icon={Edit3}
                          onClick={() => {
                            setEditingDestination(d);
                            setIsAddDestModalOpen(true);
                          }}
                          style={{ flex: 1, fontSize: '11px', padding: '4px 8px' }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          icon={isActive ? PauseCircle : PlayCircle}
                          onClick={() => storageService.updateDestination(destId, { active: !isActive })}
                          style={{ fontSize: '11px', padding: '4px 8px' }}
                        >
                          {isActive ? 'Pause' : 'Activate'}
                        </Button>
                        {confirmDeleteDestId !== destId ? (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Trash2}
                            onClick={() => setConfirmDeleteDestId(destId)}
                            style={{ fontSize: '11px', padding: '4px 8px', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.35)' }}
                          >
                            Remove
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              icon={Trash2}
                              onClick={() => {
                                storageService.deleteDestination(destId);
                                setConfirmDeleteDestId(null);
                              }}
                              style={{ fontSize: '11px', padding: '4px 8px', backgroundColor: '#dc2626', borderColor: '#ef4444', color: '#ffffff' }}
                            >
                              Confirm
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmDeleteDestId(null)}
                              style={{ fontSize: '11px', padding: '4px 7px' }}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= MODULE 8: ANNADATA DONOR REGISTRY ================= */}
        {activeTab === 'HOTSPOTS' && (
          <NeedHotspotsCommand
            destinations={destinations}
            onAddDestination={onAddDestination}
            onUpdateDestination={(id, updates) => storageService.updateDestination(id, updates)}
            onDeleteDestination={(id) => storageService.deleteDestination(id)}
          />
        )}

        {activeTab === 'DONORS' && (
          <div className="cyber-panel">
            <div className="cyber-panel-header">
              <span className="cyber-panel-title">
                <Users size={14} style={{ color: '#fbbf24' }} />
                Registered Annadata (Food Donors) Registry ({filterList(donorRegistryRows).length})
              </span>
            </div>

            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Donor Name &amp; Org</th>
                    <th>Contact</th>
                    <th>Pickup Address</th>
                    <th>Reports</th>
                    <th>Total Meals Contributed</th>
                  </tr>
                </thead>
                <tbody>
                  {filterList(donorRegistryRows).map((donor) => (
                    <tr key={donor.id}>
                      <td>
                        <strong style={{ color: '#f8fafc' }}>{donor.name}</strong>
                        {donor.org && <div style={{ fontSize: '11px', color: '#fbbf24' }}>{donor.org}</div>}
                      </td>
                      <td className="cyber-mono" style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                        <div>{donor.phone || 'N/A'}</div>
                        {donor.email && <div style={{ fontSize: '10.5px', color: '#64748b' }}>{donor.email}</div>}
                      </td>
                      <td style={{ color: '#94a3b8', maxWidth: '240px' }}>{donor.address || 'Provided per donation'}</td>
                      <td className="cyber-mono" style={{ fontWeight: 700, color: '#7dd3fc' }}>{donor.reportsCount}</td>
                      <td className="cyber-mono" style={{ fontWeight: 800, color: '#34d399' }}>{donor.mealsDonated} Meals</td>
                    </tr>
                  ))}
                  {filterList(donorRegistryRows).length === 0 && (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '28px 16px', color: '#64748b' }}>
                        No registered food donors yet. Donors appear here as soon as they create a profile or submit surplus food.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ================= COMMAND MODALS ================= */}
      <DonationReviewModal
        isOpen={Boolean(reviewingDonation)}
        onClose={() => setReviewingDonation(null)}
        donation={reviewingDonation}
        destinations={destinations}
        volunteers={volunteers}
        onApproveAndAssign={(id, meta) => {
          onUpdateDonationStatus(id, DONATION_STATUS.ASSIGNED_AWAITING_ACCEPTANCE, meta, 'Admin');
          setReviewingDonation(null);
        }}
        onReject={(id) => {
          onUpdateDonationStatus(id, DONATION_STATUS.REJECTED, { statusNote: 'Admin rejected report due to food safety/timing constraints.' }, 'Admin');
          setReviewingDonation(null);
        }}
      />

      <ProofReviewModal
        isOpen={Boolean(reviewingProof)}
        onClose={() => setReviewingProof(null)}
        donation={reviewingProof}
        onCompleteRescue={(id, note) => {
          onUpdateDonationStatus(
            id,
            DONATION_STATUS.COMPLETED,
            {
              completedAt: new Date().toISOString(),
              statusNote: note
            },
            'Admin'
          );
        }}
        onRequestClarification={(id, note) => {
          onUpdateDonationStatus(id, DONATION_STATUS.CLARIFICATION_REQUIRED, { statusNote: note }, 'Admin');
        }}
      />

      <VolunteerVerificationModal
        isOpen={Boolean(verifyingVolunteer)}
        onClose={() => setVerifyingVolunteer(null)}
        volunteer={verifyingVolunteer}
        onApprove={(id, notes) => {
          onUpdateVolunteerStatus(id, VOLUNTEER_STATUS.VERIFIED_ACTIVE, notes);
        }}
        onReject={(id, notes) => {
          onUpdateVolunteerStatus(id, VOLUNTEER_STATUS.REJECTED, notes);
        }}
        onSuspend={(id, notes) => {
          onUpdateVolunteerStatus(id, VOLUNTEER_STATUS.SUSPENDED, notes);
        }}
        onDelete={(id) => {
          const deletedName = verifyingVolunteer?.name || 'Volunteer';
          storageService.deleteVolunteer(id);
          if (selectedVolunteerId === id) setSelectedVolunteerId(null);
          setDispatchFeedback(`✓ Deleted volunteer "${deletedName}" and associated data.`);
          setTimeout(() => setDispatchFeedback(''), 5000);
        }}
      />

      <AddDestinationModal
        isOpen={isAddDestModalOpen}
        onClose={() => {
          setIsAddDestModalOpen(false);
          setEditingDestination(null);
        }}
        editingDestination={editingDestination}
        onAddDestination={(dest) => {
          if (onAddDestination) onAddDestination(dest);
        }}
        onUpdateDestination={(id, updates) => {
          storageService.updateDestination(id, updates);
        }}
      />
    </div>
  );
};
