import React, { useState, useEffect } from 'react';
import { Button } from '../../components/common/Button';
import { StatusChip } from '../../components/common/StatusChip';
import { CountdownTimer } from '../../components/common/CountdownTimer';
import { Modal } from '../../components/common/Modal';
import { SubmitProofModal } from './SubmitProofModal';
import { PhotoCaptureInput } from '../../components/common/PhotoCaptureInput';
import { SAMPLE_FOOD_PHOTOS } from '../../services/mockData';
import { DONATION_STATUS } from '../../constants/donationStatus';
import {
  Navigation,
  MapPin,
  Clock,
  Phone,
  CheckCircle2,
  AlertTriangle,
  Building,
  Utensils,
  Camera,
  ArrowRight,
  ShieldAlert,
  Radio,
  ExternalLink,
  Flame,
  Users
} from 'lucide-react';
import { LeafletMapCanvas } from '../../components/map/LeafletMapCanvas';
import { resolveLocationCoords, buildGoogleMapsNavUrl } from '../../utils/geoUtils';
import { storageService } from '../../services/storageService';
import { mapService } from '../../services/mapService';

export const ActiveRescuePage = ({
  rescue,
  destinations = [],
  onUpdateStatus,
  onBack
}) => {
  const [isPickupConfirmOpen, setIsPickupConfirmOpen] = useState(false);
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [pickupPhoto, setPickupPhoto] = useState(rescue?.pickupPhoto || rescue?.foodPhoto || SAMPLE_FOOD_PHOTOS[0]);
  const [gpsPingStatus, setGpsPingStatus] = useState('');
  const [isLiveTracking, setIsLiveTracking] = useState(true);
  const [resolvedPickup, setResolvedPickup] = useState(null);
  const [resolvedDest, setResolvedDest] = useState(null);
  const [roadRoute, setRoadRoute] = useState(null);

  useEffect(() => {
    let active = true;
    if (!rescue) return;

    const loadGeoAndRoute = async () => {
      const pCoords = await mapService.resolveAddressCoords(rescue.pickupAddress, rescue.pickupCoordinates, 1);
      const dCoords = await mapService.resolveAddressCoords(rescue.destinationName || 'Maharashtra, India', null, 2);
      if (!active) return;
      setResolvedPickup(pCoords);
      setResolvedDest(dCoords);

      const route = await mapService.fetchRoadRoute(pCoords, dCoords);
      if (active && route) {
        setRoadRoute(route);
      }
    };

    loadGeoAndRoute();
    return () => {
      active = false;
    };
  }, [rescue?.id, rescue?.pickupAddress, rescue?.destinationName]);

  // Continuous live GPS watchPosition while volunteer is on an active rescue
  useEffect(() => {
    if (!rescue || !isLiveTracking || typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      return;
    }

    const volId = rescue.assignedVolunteerId || storageService.getActiveVolunteerId();
    const volName = rescue.assignedVolunteerName || 'Volunteer';

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        storageService.sendVolunteerGpsPing(volId, volName, lat, lng, {
          accuracy: pos.coords.accuracy,
          speed: pos.coords.speed,
          heading: pos.coords.heading,
          donationId: rescue.id
        });
        setGpsPingStatus(`Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
      },
      () => {
        // Silent fallback if browser permission denied; manual Share button still works
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [rescue?.id, rescue?.assignedVolunteerId, rescue?.assignedVolunteerName, isLiveTracking]);

  if (!rescue) {
    return (
      <div className="as-card" style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
        <Navigation size={32} style={{ color: 'var(--text-tertiary)', margin: '0 auto 8px' }} />
        <h3 style={{ fontSize: '16px', fontWeight: 700 }}>No Active Rescue</h3>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          You have no active accepted rescues at this moment.
        </p>
      </div>
    );
  }

  // Determine current step index based on donation status
  // 1: ACCEPTED -> Next action: "Arrived at Pickup"
  // 2: VOLUNTEER_AT_PICKUP -> Next action: "Confirm Picked Up"
  // 3: PICKED_UP / DISTRIBUTION_IN_PROGRESS -> Next action: "Submit Distribution Proof"
  // 4: PROOF_SUBMITTED -> Waiting for Admin verification!
  let currentStepIndex = 1;
  if (rescue.status === DONATION_STATUS.VOLUNTEER_AT_PICKUP) {
    currentStepIndex = 2;
  } else if (rescue.status === DONATION_STATUS.PICKED_UP || rescue.status === DONATION_STATUS.DISTRIBUTION_IN_PROGRESS) {
    currentStepIndex = 3;
  } else if (rescue.status === DONATION_STATUS.PROOF_SUBMITTED) {
    currentStepIndex = 4;
  }

  const handleArrivedAtPickup = () => {
    onUpdateStatus(rescue.id, DONATION_STATUS.VOLUNTEER_AT_PICKUP, {
      statusNote: 'Volunteer recorded arrival checkpoint at donor premises.'
    });
  };

  const handleConfirmPickup = () => {
    onUpdateStatus(rescue.id, DONATION_STATUS.PICKED_UP, {
      pickupPhoto: pickupPhoto,
      pickedUpAt: new Date().toISOString(),
      statusNote: 'Food confirmed collected from donor with photo verification. In transit to destination.'
    });
    setIsPickupConfirmOpen(false);
  };

  const handleProofSubmitted = (proofData) => {
    onUpdateStatus(rescue.id, DONATION_STATUS.PROOF_SUBMITTED, {
      proofDetails: proofData,
      statusNote: `Distribution proof submitted for ${proofData.peopleServed} people. Awaiting admin verification.`
    });
  };

  const pickupCoords = resolvedPickup || resolveLocationCoords(rescue.pickupAddress, rescue.pickupCoordinates, 1);
  const destCoords = resolvedDest || resolveLocationCoords(rescue.destinationName || 'Maharashtra', null, 2);
  const liveLocations = storageService.getLiveVolunteerLocations();
  const volGps = rescue.assignedVolunteerId ? liveLocations[rescue.assignedVolunteerId] : null;

  const handleBroadcastLiveGps = () => {
    const volId = rescue.assignedVolunteerId || storageService.getActiveVolunteerId();
    const volName = rescue.assignedVolunteerName || 'Volunteer';
    if ('geolocation' in navigator) {
      setGpsPingStatus('Locating...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          storageService.sendVolunteerGpsPing(volId, volName, pos.coords.latitude, pos.coords.longitude, {
            accuracy: pos.coords.accuracy,
            speed: pos.coords.speed,
            heading: pos.coords.heading,
            donationId: rescue.id
          });
          setGpsPingStatus(`Live GPS shared (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
        },
        () => {
          storageService.sendVolunteerGpsPing(volId, volName, pickupCoords[0], pickupCoords[1], {
            accuracy: 25,
            donationId: rescue.id
          });
          setGpsPingStatus('Shared corridor checkpoint GPS');
        },
        { timeout: 5000, enableHighAccuracy: true }
      );
    } else {
      storageService.sendVolunteerGpsPing(volId, volName, pickupCoords[0], pickupCoords[1], {
        accuracy: 25,
        donationId: rescue.id
      });
      setGpsPingStatus('Shared corridor checkpoint GPS');
    }
  };

  const routeMarkers = [
    {
      id: 'pickup',
      lat: pickupCoords[0],
      lng: pickupCoords[1],
      color: '#f59e0b',
      symbol: '🍱',
      size: 28,
      label: 'Pickup Point',
      sublabel: rescue.pickupAddress
    },
    {
      id: 'dest',
      lat: destCoords[0],
      lng: destCoords[1],
      color: '#10b981',
      symbol: '🏠',
      size: 28,
      label: rescue.destinationName || 'Assigned Shelter',
      sublabel: 'Dropoff Destination'
    }
  ];

  if (volGps) {
    routeMarkers.push({
      id: 'vol-live',
      lat: volGps.lat,
      lng: volGps.lng,
      color: '#0ea5e9',
      symbol: '🏍',
      size: 30,
      pulse: true,
      label: 'Your Live GPS',
      sublabel: `Updated ${new Date(volGps.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    });
  }

  const routePolylines = [
    {
      positions: roadRoute?.coordinates?.length >= 2 ? roadRoute.coordinates : [pickupCoords, destCoords],
      color: '#10b981',
      weight: 4,
      tooltip: `Rescue Route${roadRoute?.distanceKm ? ` (${roadRoute.distanceKm} km • ~${roadRoute.durationMins}m)` : ''}${rescue.reroutedVia ? ` • Via ${rescue.reroutedVia}` : ''}`
    }
  ];
  if (volGps) {
    routePolylines.unshift({
      positions: [[volGps.lat, volGps.lng], currentStepIndex < 3 ? pickupCoords : destCoords],
      color: '#38bdf8',
      weight: 3.5,
      dashed: true,
      tooltip: 'Live Courier Path'
    });
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--status-success-text)', textTransform: 'uppercase' }}>
            Active Rescue #{rescue.publicReference}
          </span>
          <h1 style={{ fontSize: '18px', fontWeight: 800, marginTop: '2px' }}>
            {rescue.foodDescription}
          </h1>
        </div>
        <StatusChip status={rescue.status} />
      </div>

      {/* Urgency Countdown Banner */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <CountdownTimer targetTime={rescue.safeConsumptionDeadline} />
        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--brand-500)' }}>
          {rescue.quantityMeals} Meals
        </span>
      </div>

      {/* Live Rescue Route Map & GPS Ping */}
      <div className="as-card" style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Navigation size={14} style={{ color: '#0ea5e9' }} />
              Live Rescue Route
            </span>
            {roadRoute?.distanceKm && (
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  color: '#059669'
                }}
              >
                {roadRoute.distanceKm} km • ~{roadRoute.durationMins}m
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setIsLiveTracking(prev => !prev)}
              className="btn btn-outline btn-sm"
              style={{
                fontSize: '10.5px',
                padding: '4px 8px',
                borderColor: isLiveTracking ? '#22c55e' : 'var(--border-default)',
                color: isLiveTracking ? '#16a34a' : 'var(--text-secondary)'
              }}
            >
              {isLiveTracking ? '● Auto-GPS ON' : 'Auto-GPS Paused'}
            </button>
            <button
              type="button"
              onClick={handleBroadcastLiveGps}
              className="btn btn-outline btn-sm"
              style={{ fontSize: '10.5px', padding: '4px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <Radio size={12} style={{ color: '#22c55e' }} />
              Ping GPS
            </button>
          </div>
        </div>
        {gpsPingStatus && (
          <span style={{ fontSize: '11px', color: 'var(--status-success-text)', fontWeight: 600 }}>
            ✓ {gpsPingStatus}
          </span>
        )}
        <LeafletMapCanvas height="180px" markers={routeMarkers} polylines={routePolylines} />
      </div>

      {/* Multi-Step Checkpoint Stepper */}
      <div className="stepper-container">
        {/* Step 1: Accepted & Travel to Pickup */}
        <div className={`step-card ${currentStepIndex === 1 ? 'active' : 'completed'}`}>
          <div className="step-icon-wrap">
            {currentStepIndex > 1 ? <CheckCircle2 size={18} /> : 1}
          </div>
          <div style={{ flex: 1 }}>
            <h4 style={{ fontSize: '14px', fontWeight: 700 }}>1. Travel to Pickup Location</h4>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              {rescue.pickupAddress}
            </p>
            {rescue.pickupLandmark && (
              <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Landmark: {rescue.pickupLandmark}
              </p>
            )}

            {/* Revealed donor phone & turn-by-turn navigation */}
            <div style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <a
                href={`tel:${rescue.donorPhone || '+919876543210'}`}
                className="btn btn-outline btn-sm"
                style={{ fontSize: '11px', padding: '4px 8px' }}
              >
                <Phone size={12} />
                <span>Call Donor ({rescue.donorPhone || 'Contact'})</span>
              </a>
              <a
                href={buildGoogleMapsNavUrl(rescue.pickupAddress, pickupCoords)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ fontSize: '11px', padding: '4px 8px' }}
              >
                <ExternalLink size={12} />
                <span>Navigate to Pickup</span>
              </a>
            </div>

            {currentStepIndex === 1 && (
              <div style={{ marginTop: '12px' }}>
                <Button
                  variant="primary"
                  block
                  icon={MapPin}
                  onClick={handleArrivedAtPickup}
                >
                  Mark: Arrived at Pickup Point
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Step 2: Arrived & Confirm Pickup */}
        <div className={`step-card ${currentStepIndex === 2 ? 'active' : currentStepIndex > 2 ? 'completed' : 'disabled'}`}>
          <div className="step-icon-wrap">
            {currentStepIndex > 2 ? <CheckCircle2 size={18} /> : 2}
          </div>
          <div style={{ flex: 1 }}>
            <h4 style={{ fontSize: '14px', fontWeight: 700 }}>2. Collect Food & Confirm Pickup</h4>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Inspect food condition, load securely into vehicle, and verify quantity ({rescue.quantityMeals} meals).
            </p>

            {currentStepIndex === 2 && (
              <div style={{ marginTop: '12px' }}>
                <Button
                  variant="primary"
                  block
                  icon={CheckCircle2}
                  onClick={() => setIsPickupConfirmOpen(true)}
                >
                  Confirm: Food Picked Up
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Step 3: Transit to Destination & Submit Proof */}
        <div className={`step-card ${currentStepIndex === 3 ? 'active' : currentStepIndex > 3 ? 'completed' : 'disabled'}`}>
          <div className="step-icon-wrap">
            {currentStepIndex > 3 ? <CheckCircle2 size={18} /> : 3}
          </div>
          <div style={{ flex: 1 }}>
            <h4 style={{ fontSize: '14px', fontWeight: 700 }}>3. Transport to Destination</h4>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              <strong>Dropoff Target:</strong> {rescue.destinationName || 'Pragati Shelter Kitchen (Ward 4)'}
            </p>

            <div style={{ marginTop: '8px' }}>
              <a
                href={buildGoogleMapsNavUrl(rescue.destinationName || 'Maharashtra, India', destCoords)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ fontSize: '11px', padding: '4px 8px' }}
              >
                <ExternalLink size={12} />
                <span>Navigate to Shelter / Hotspot</span>
              </a>
            </div>

            {(() => {
              const hotspots = destinations.filter(
                d => d.active !== false && (d.zoneCategory === 'HOTSPOT' || (d.type || '').toLowerCase().includes('need'))
              );
              if (hotspots.length === 0) return null;
              return (
                <div style={{ marginTop: '10px', padding: '8px 10px', borderRadius: '8px', backgroundColor: '#FFF7ED', border: '1px solid #FDBA74' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 800, color: '#9A3412', marginBottom: '6px' }}>
                    <Flame size={13} style={{ color: '#EA580C' }} />
                    <span>Admin-Marked Need Hotspots to Donate Food ({hotspots.length})</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {hotspots.slice(0, 4).map(hs => {
                      const hsId = hs.id || hs._id;
                      const hsCount = hs.estimatedPeopleCount || hs.capacityMeals || 50;
                      const isCurrent = rescue.destinationId === hsId || rescue.destinationName === hs.name;
                      return (
                        <div key={hsId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '11px', padding: '5px 7px', borderRadius: '6px', backgroundColor: '#FFFFFF', border: isCurrent ? '1.5px solid #EA580C' : '1px solid #FED7AA' }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <strong style={{ color: '#1C1917', display: 'block' }}>{hs.name} (~{hsCount} needy people)</strong>
                            <span style={{ color: '#57534E' }}>{hs.address}</span>
                          </div>
                          {!isCurrent ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                onUpdateStatus(rescue.id, rescue.status, {
                                  destinationId: hsId,
                                  destinationName: hs.name,
                                  statusNote: `Volunteer selected Admin Need Hotspot: ${hs.name} (${hs.address}, ~${hsCount} people).`
                                })
                              }
                              style={{ fontSize: '10px', padding: '3px 7px', whiteSpace: 'nowrap' }}
                            >
                              Deliver Here
                            </Button>
                          ) : (
                            <span style={{ fontSize: '10px', fontWeight: 800, color: '#EA580C', whiteSpace: 'nowrap' }}>✓ Selected</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {currentStepIndex === 3 && (
              <div style={{ marginTop: '12px' }}>
                <Button
                  variant="success"
                  block
                  size="lg"
                  icon={Camera}
                  onClick={() => setIsProofModalOpen(true)}
                >
                  Submit Distribution Proof & Photos
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Step 4: Admin Verification State */}
        {currentStepIndex === 4 && (
          <div
            className="as-card"
            style={{
              background: 'linear-gradient(145deg, #0f172a 0%, #1e293b 100%)',
              border: '1px solid rgba(245, 158, 11, 0.32)',
              borderLeft: '4px solid #f59e0b',
              borderRadius: '14px',
              textAlign: 'center',
              padding: '20px 18px',
              boxShadow: '0 10px 26px rgba(15, 23, 42, 0.25)'
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                margin: '0 auto 10px',
                borderRadius: '999px',
                backgroundColor: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.38)',
                color: '#fbbf24',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Clock size={24} />
            </div>
            <h4 style={{ fontSize: '15.5px', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.01em' }}>
              Heartfelt Thanks! Proof Submitted for Admin Review
            </h4>
            <p style={{ fontSize: '12.5px', lineHeight: 1.6, color: '#cbd5e1', marginTop: '6px' }}>
              Thank you for your kindness and selfless effort in delivering {rescue.quantityMeals} meals with care. Your distribution photos and headcount are now with our Admin team — this rescue will be officially marked complete once verified.
            </p>
            <div
              style={{
                marginTop: '12px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                borderRadius: '999px',
                backgroundColor: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(16, 185, 129, 0.32)',
                color: '#6ee7b7',
                fontSize: '11px',
                fontWeight: 700
              }}
            >
              <span>🙏 Your compassion nourished lives today • Awaiting Admin sign-off</span>
            </div>
          </div>
        )}
      </div>

      {/* Confirm Pickup Modal with Photo Capture */}
      <Modal
        isOpen={isPickupConfirmOpen}
        onClose={() => setIsPickupConfirmOpen(false)}
        title="Food Collection & Pickup Verification"
        subtitle={`Collect from ${rescue.donorName || 'Donor'} • ${rescue.quantityMeals} Meals`}
        maxWidth="540px"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsPickupConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" icon={CheckCircle2} onClick={handleConfirmPickup}>
              Confirm Pickup & Begin Transit
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Take or upload a photo of the food containers loaded into your vehicle at the pickup location:
          </p>

          <PhotoCaptureInput
            value={pickupPhoto}
            onChange={(photo) => setPickupPhoto(photo)}
            label="Pickup Food Photo Verification"
            subtitle="Take photo with camera or upload picture"
            checkpointText={`📍 Donor Premises Stamp: ${rescue.pickupAddress?.split(',')[0]} (${new Date().toLocaleTimeString()})`}
            samplePhotos={SAMPLE_FOOD_PHOTOS}
          />

          <div style={{ padding: '8px 12px', backgroundColor: 'var(--bg-surface-elevated)', borderRadius: 'var(--radius-md)', fontSize: '12px', color: 'var(--text-secondary)' }}>
            ✓ Verified packaging and container seals<br />
            ✓ Verified quantity ({rescue.quantityMeals} meals)<br />
            ✓ Ready for transit to {rescue.destinationName || 'Destination'}
          </div>
        </div>
      </Modal>

      {/* Submit Proof Modal */}
      <SubmitProofModal
        isOpen={isProofModalOpen}
        onClose={() => setIsProofModalOpen(false)}
        donation={rescue}
        onSubmitProof={handleProofSubmitted}
      />
    </div>
  );
};
