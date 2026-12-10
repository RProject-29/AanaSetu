import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { CountdownTimer } from '../../components/common/CountdownTimer';
import { DONATION_STATUS } from '../../constants/donationStatus';
import { AreaDispatchMap } from './AreaDispatchMap';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Building,
  Bike,
  MapPin,
  Clock,
  Utensils,
  UserCheck,
  Navigation,
  ShieldCheck,
  Phone
} from 'lucide-react';

export const DonationReviewModal = ({
  isOpen,
  onClose,
  donation,
  destinations = [],
  volunteers = [],
  onApproveAndAssign,
  onReject
}) => {
  const [selectedDestinationId, setSelectedDestinationId] = useState(destinations[0]?.id || 'dest-01');
  const [selectedVolunteerId, setSelectedVolunteerId] = useState(
    volunteers.find(v => v.status === 'VERIFIED_ACTIVE')?.id || 'vol-01'
  );
  const [safetyChecks, setSafetyChecks] = useState({
    freshnessChecked: true,
    hygieneChecked: true,
    donorVerified: true
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync state whenever donation or lists change
  useEffect(() => {
    if (donation) {
      if (donation.destinationId) {
        setSelectedDestinationId(donation.destinationId);
      } else if (destinations.length > 0) {
        setSelectedDestinationId(destinations[0].id);
      }

      if (donation.assignedVolunteerId) {
        setSelectedVolunteerId(donation.assignedVolunteerId);
      } else {
        const verifiedOnline = volunteers.find(v => v.status === 'VERIFIED_ACTIVE' && v.isAvailable);
        const verifiedAny = volunteers.find(v => v.status === 'VERIFIED_ACTIVE');
        if (verifiedOnline) {
          setSelectedVolunteerId(verifiedOnline.id);
        } else if (verifiedAny) {
          setSelectedVolunteerId(verifiedAny.id);
        }
      }
    }
  }, [donation, destinations, volunteers]);

  const destination = destinations.find(d => d.id === selectedDestinationId) || destinations[0];
  const volunteer = volunteers.find(v => v.id === selectedVolunteerId) || volunteers[0];

  // Check if selected volunteer's route/service area matches the donation's pickup address
  const isCorridorMatch = useMemo(() => {
    if (!volunteer || !donation?.pickupAddress) return false;
    const addr = donation.pickupAddress.toLowerCase();
    const route = (volunteer.preferableRoute || '').toLowerCase();
    const areas = Array.isArray(volunteer.serviceAreas)
      ? volunteer.serviceAreas.join(' ').toLowerCase()
      : (volunteer.serviceAreas || '').toLowerCase();
    const combined = `${route} ${areas}`;
    const tokens = addr.split(/[\s,]+/).filter(t => t.length >= 4);
    return tokens.some(tok => combined.includes(tok));
  }, [volunteer, donation]);

  // ALL HOOKS CALLED — NOW SAFE FOR EARLY RETURN
  if (!isOpen || !donation) return null;

  const meals = Number(donation.quantityMeals) || 0;
  const isTransportAppropriate = meals > 150
    ? (volunteer?.transportType?.includes('Car') || volunteer?.transportType?.includes('Van') || volunteer?.transportType?.includes('Four-Wheeler'))
    : true;

  const handleDispatch = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      onApproveAndAssign(donation.id, {
        destinationId: destination?.id || selectedDestinationId,
        destinationName: destination?.name || 'Pragati Shelter Kitchen',
        assignedVolunteerId: volunteer?.id || selectedVolunteerId,
        assignedVolunteerName: volunteer?.name || 'Aarav Patel',
        assignmentResponseBy: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15 mins countdown
        statusNote: `Admin approved report. Assigned dropoff to ${destination?.name || 'Shelter'} and dispatched offer to volunteer ${volunteer?.name || 'Volunteer'} (Corridor Match: ${isCorridorMatch ? 'Yes (Zero Detour)' : 'Standard'}).`
      });
      setIsSubmitting(false);
      onClose();
    }, 400);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Admin Review & Intelligent Dispatch"
      subtitle={`Donation #${donation.publicReference} • ${donation.quantityMeals} Meals • ${donation.eventType}`}
      maxWidth="720px"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Top Summary Card */}
        <div className="as-card as-card-elevated" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', padding: '12px' }}>
          {(() => {
            const gallery = Array.isArray(donation.foodPhotos) && donation.foodPhotos.length > 0
              ? donation.foodPhotos
              : (donation.foodPhoto ? [donation.foodPhoto] : []);
            if (gallery.length === 0) return null;
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 }}>
                <div style={{ display: 'grid', gridTemplateColumns: gallery.length === 1 ? '120px' : 'repeat(2, 68px)', gap: '5px' }}>
                  {gallery.slice(0, 4).map((photoSrc, pIdx) => (
                    <a key={pIdx} href={photoSrc} target="_blank" rel="noreferrer" title={`Open Food Photo #${pIdx + 1}`}>
                      <img
                        src={photoSrc}
                        alt={`Food item ${pIdx + 1}`}
                        style={{
                          width: '100%',
                          height: gallery.length === 1 ? '100px' : '56px',
                          borderRadius: 'var(--radius-sm)',
                          objectFit: 'cover',
                          border: '1px solid var(--border-default)'
                        }}
                      />
                    </a>
                  ))}
                </div>
                <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', fontWeight: 700, textAlign: 'center' }}>
                  📷 {gallery.length} Food Photo{gallery.length > 1 ? 's' : ''}
                </span>
              </div>
            );
          })()}
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '6px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary)' }}>{donation.foodDescription}</h3>
              <CountdownTimer targetTime={donation.safeConsumptionDeadline} compact />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '12px', marginTop: '4px' }}>
              <span style={{ fontWeight: 800, color: 'var(--brand-600)' }}>
                {donation.quantityMeals} Meals
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>
                Donor: <strong>{donation.donorName}</strong> {donation.donorOrg ? `(${donation.donorOrg})` : ''}
              </span>
              {donation.donorPhone && (
                <span style={{ color: 'var(--text-secondary)' }}>
                  📞 {donation.donorPhone}
                </span>
              )}
            </div>

            <p style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '4px', lineHeight: 1.35 }}>
              📍 <strong>Pickup Address:</strong> {donation.pickupAddress} {donation.pickupLandmark ? `(Landmark: ${donation.pickupLandmark})` : ''}
            </p>
          </div>
        </div>

        {/* Full End-to-End Delivery & Photo Proof Audit Dossier (shown whenever pickup/delivery/proof exists) */}
        {(donation.pickupPhoto || donation.proofDetails?.distributionPhoto || donation.status === DONATION_STATUS.COMPLETED || donation.status === DONATION_STATUS.PICKED_UP || donation.status === DONATION_STATUS.PROOF_SUBMITTED) && (
          <div
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#F8FAFC',
              border: '1px solid #CBD5E1',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 800, color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Complete Rescue &amp; Photo Proof Record (Stored in Database)
              </span>
              {donation.completedAt && (
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#059669' }}>
                  ✓ Delivered: {new Date(donation.completedAt).toLocaleString()}
                </span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '8px', fontSize: '11.5px', color: '#334155' }}>
              <div>
                <strong style={{ display: 'block', color: '#0F172A' }}>Who Donated:</strong>
                <span>{donation.donorName}{donation.donorOrg ? ` • ${donation.donorOrg}` : ''}</span>
                {donation.donorPhone && <div style={{ color: '#64748B' }}>📞 {donation.donorPhone}</div>}
              </div>
              <div>
                <strong style={{ display: 'block', color: '#0F172A' }}>Who Picked Up:</strong>
                <span>{donation.assignedVolunteerName || 'Pending volunteer'}</span>
                {(() => {
                  const volObj = volunteers.find(v => v.id === donation.assignedVolunteerId || v.name === donation.assignedVolunteerName);
                  return volObj?.phone ? <div style={{ color: '#64748B' }}>📞 {volObj.phone}</div> : null;
                })()}
                {donation.pickedUpAt && <div style={{ color: '#0284c7' }}>Picked: {new Date(donation.pickedUpAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
              </div>
              <div>
                <strong style={{ display: 'block', color: '#0F172A' }}>Where Delivered:</strong>
                <span>{donation.destinationName || 'Assigned Community Shelter'}</span>
                {donation.proofDetails?.peopleServed && (
                  <div style={{ color: '#059669', fontWeight: 700 }}>👥 {donation.proofDetails.peopleServed} people served ({donation.proofDetails.actualMealsDistributed || donation.quantityMeals} meals)</div>
                )}
              </div>
            </div>

            {(donation.pickupPhoto || donation.proofDetails?.distributionPhoto) && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
                {donation.pickupPhoto && (
                  <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid #38BDF8', backgroundColor: '#FFFFFF' }}>
                    <a href={donation.pickupPhoto} target="_blank" rel="noreferrer">
                      <img src={donation.pickupPhoto} alt="Pickup proof" style={{ width: '100%', height: '105px', objectFit: 'cover' }} />
                    </a>
                    <div style={{ padding: '4px 8px', fontSize: '10.5px', fontWeight: 700, color: '#0369A1' }}>
                      📷 Pickup Proof Photo
                    </div>
                  </div>
                )}
                {donation.proofDetails?.distributionPhoto && (
                  <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid #10B981', backgroundColor: '#FFFFFF' }}>
                    <a href={donation.proofDetails.distributionPhoto} target="_blank" rel="noreferrer">
                      <img src={donation.proofDetails.distributionPhoto} alt="Delivery distribution proof" style={{ width: '100%', height: '105px', objectFit: 'cover' }} />
                    </a>
                    <div style={{ padding: '4px 8px', fontSize: '10.5px', fontWeight: 700, color: '#047857' }}>
                      📷 Final Delivery Proof Photo
                    </div>
                  </div>
                )}
              </div>
            )}

            {donation.proofDetails?.notes && (
              <div style={{ fontSize: '11.5px', color: '#475569', backgroundColor: '#FFFFFF', padding: '7px 9px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                <strong>Delivery Note:</strong> &ldquo;{donation.proofDetails.notes}&rdquo;
              </div>
            )}
          </div>
        )}

        {/* Food Safety & Freshness Verification Checkbox Bar */}
        <div
          style={{
            padding: '10px 12px',
            backgroundColor: '#F0FDF4',
            border: '1px solid #BBF7D0',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#166534' }}>
            <ShieldCheck size={14} style={{ color: '#16A34A' }} />
            <span>Admin Quality & Food Safety Checklist:</span>
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '11px', color: '#14532D' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={safetyChecks.freshnessChecked}
                onChange={(e) => setSafetyChecks({ ...safetyChecks, freshnessChecked: e.target.checked })}
                style={{ width: '14px', height: '14px', accentColor: '#16A34A' }}
              />
              <span>Freshness & Deadline Verified</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={safetyChecks.hygieneChecked}
                onChange={(e) => setSafetyChecks({ ...safetyChecks, hygieneChecked: e.target.checked })}
                style={{ width: '14px', height: '14px', accentColor: '#16A34A' }}
              />
              <span>Clean Trays / Sealed Packaging Checked</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={safetyChecks.donorVerified}
                onChange={(e) => setSafetyChecks({ ...safetyChecks, donorVerified: e.target.checked })}
                style={{ width: '14px', height: '14px', accentColor: '#16A34A' }}
              />
              <span>Donor Phone Authenticated</span>
            </label>
          </div>
        </div>

        {/* Operational Plan: Destination & Volunteer Match */}
        <div className="responsive-2col">
          {/* Destination Selector */}
          <div>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>
              1. Match Shelter Destination (Capacity Allocation) *
            </label>
            <select
              value={selectedDestinationId}
              onChange={(e) => setSelectedDestinationId(e.target.value)}
              style={{ fontSize: '12px', padding: '7px 8px' }}
            >
              {destinations.map(d => (
                <option key={d.id} value={d.id}>
                  {d.zoneCategory === 'HOTSPOT'
                    ? `🔥 Hotspot${d.city ? ` (${d.city})` : ''}: ${d.name} (~${d.estimatedPeopleCount || d.capacityMeals || 50} people)`
                    : `🏠 ${d.name} (${d.capacityMeals} meals capacity)`}
                </option>
              ))}
            </select>
            {destination && (
              <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '4px', lineHeight: 1.3 }}>
                <span style={{ color: 'var(--status-success-solid)', fontWeight: 600 }}>✓ Verified Shelter: </span>
                {destination.address} • Contact: {destination.contactPerson} ({destination.contactPhone})
              </div>
            )}
          </div>

          {/* Volunteer Matcher with Corridor & Traffic Intelligence */}
          <div>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>
              2. Assign Volunteer (Corridor & Traffic Optimization) *
            </label>
            <select
              value={selectedVolunteerId}
              onChange={(e) => setSelectedVolunteerId(e.target.value)}
              style={{ fontSize: '12px', padding: '7px 8px' }}
            >
              {[...volunteers]
                .filter(v => v.status === 'VERIFIED_ACTIVE')
                .sort((a, b) => (b.isAvailable ? 1 : 0) - (a.isAvailable ? 1 : 0))
                .map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.transportType} • {v.isAvailable ? '🟢 Online & Ready' : '⚪ Offline'})
                  </option>
                ))}
            </select>
            {volunteer && (
              <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Corridor: <strong>{volunteer.preferableRoute || 'Commute Route'}</strong>
                </div>

                {/* Corridor & Traffic Match Badge */}
                {isCorridorMatch ? (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '2px 7px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: '#ECFDF5',
                      border: '1px solid #A7F3D0',
                      color: '#065F46',
                      fontSize: '10.5px',
                      fontWeight: 700
                    }}
                  >
                    <Navigation size={11} />
                    <span>✓ Recommended: Commute Corridor Matches Pickup (Zero Extra Detour Traffic)</span>
                  </div>
                ) : (
                  <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                    Radius: {volunteer.maximumDistanceKm} km • Rescues: {volunteer.completedRescues}
                  </div>
                )}

                {/* Vehicle Check */}
                {!isTransportAppropriate && (
                  <div style={{ fontSize: '10.5px', color: '#B45309', fontWeight: 600 }}>
                    ⚠️ Large batch ({meals} meals) — A 4-wheeler or cargo vehicle is advised.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Live Area Dispatch Map: Real-time Volunteer Proximity & Tracking */}
        <AreaDispatchMap
          donation={donation}
          destination={destination}
          volunteers={volunteers}
          selectedVolunteerId={selectedVolunteerId}
          onSelectVolunteer={(id) => setSelectedVolunteerId(id)}
        />

        {/* Dispatch Protocol Banner */}
        <div
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-md)',
            padding: '9px 12px',
            fontSize: '11.5px',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <Clock size={15} style={{ color: 'var(--brand-500)', flexShrink: 0 }} />
          <span>
            Dispatching this offer will immediately notify <strong>{volunteer?.name}</strong> with donor contact details and route checkpoints. The volunteer has 15 minutes to accept before automated fallback reassignment.
          </span>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '6px' }}>
          {donation.status === DONATION_STATUS.SUBMITTED || donation.status === DONATION_STATUS.UNDER_REVIEW ? (
            <Button
              variant="outline"
              icon={XCircle}
              onClick={() => onReject(donation.id)}
              style={{ color: 'var(--status-danger-solid)', borderColor: 'var(--status-danger-border)', fontSize: '11.5px', padding: '6px 12px' }}
            >
              Reject Report
            </Button>
          ) : (
            <div style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>
              Current Status: <strong style={{ color: 'var(--text-primary)' }}>{donation.status}</strong>
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button variant="outline" size="sm" onClick={onClose} style={{ fontSize: '11.5px' }}>
              {donation.status === DONATION_STATUS.SUBMITTED || donation.status === DONATION_STATUS.UNDER_REVIEW ? 'Cancel' : 'Close'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={UserCheck}
              loading={isSubmitting}
              onClick={handleDispatch}
              style={{ fontWeight: 800, fontSize: '12px' }}
            >
              {donation.status === DONATION_STATUS.SUBMITTED || donation.status === DONATION_STATUS.UNDER_REVIEW ? 'Approve & Dispatch Assignment Offer' : 'Update & Re-assign Courier'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
