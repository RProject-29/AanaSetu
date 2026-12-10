import React, { useState, useEffect } from 'react';
import { StatusChip } from '../../components/common/StatusChip';
import { CountdownTimer } from '../../components/common/CountdownTimer';
import { DONATION_STATUS } from '../../constants/donationStatus';
import { storageService } from '../../services/storageService';
import { Utensils, Calendar, MapPin, Bike, Building, CheckCircle2 } from 'lucide-react';

export const DonorHistoryPage = ({ donations = [], onSelectDonation }) => {
  const [filter, setFilter] = useState('ALL'); // ALL | ACTIVE | COMPLETED

  useEffect(() => {
    storageService.syncWithBackend();
  }, []);

  const filtered = donations.filter(d => {
    if (filter === 'ACTIVE') {
      return d.status !== DONATION_STATUS.COMPLETED &&
             d.status !== DONATION_STATUS.CANCELLED &&
             d.status !== DONATION_STATUS.EXPIRED;
    }
    if (filter === 'COMPLETED') {
      return d.status === DONATION_STATUS.COMPLETED;
    }
    return true;
  });

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div>
        <h1 style={{ fontSize: '20px', fontWeight: 800 }}>Donation History</h1>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          All your database-saved food reports, live volunteer pickups, and verified shelter delivery proofs.
        </p>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '8px', backgroundColor: 'var(--bg-surface)', padding: '4px', borderRadius: 'var(--radius-md)' }}>
        {[
          { id: 'ALL', label: `All (${donations.length})` },
          { id: 'ACTIVE', label: 'Active' },
          { id: 'COMPLETED', label: `Delivered (${donations.filter(d => d.status === DONATION_STATUS.COMPLETED).length})` }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: filter === tab.id ? 'var(--brand-500)' : 'transparent',
              color: filter === tab.id ? '#0b1120' : 'var(--text-secondary)',
              transition: 'all var(--transition-fast)'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Donation List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filtered.length === 0 ? (
          <div className="as-card" style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
            <p style={{ color: 'var(--text-tertiary)', fontSize: '14px' }}>
              No donations match this filter.
            </p>
          </div>
        ) : (
          filtered.map(item => {
            const thumb = (Array.isArray(item.foodPhotos) && item.foodPhotos[0]) || item.foodPhoto;
            const photoCount = Array.isArray(item.foodPhotos) && item.foodPhotos.length > 0 ? item.foodPhotos.length : (item.foodPhoto ? 1 : 0);
            return (
              <div
                key={item.id}
                className="as-card as-card-interactive"
                onClick={() => onSelectDonation(item)}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div style={{ display: 'flex', gap: '10px', minWidth: 0, flex: 1 }}>
                    {thumb && (
                      <img
                        src={thumb}
                        alt=""
                        style={{ width: '54px', height: '54px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border-default)' }}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', fontFamily: 'var(--font-family-mono)' }}>
                        REF #{item.publicReference} {photoCount > 0 ? `• 📷 ${photoCount}` : ''}
                      </span>
                      <h3 style={{ fontSize: '15px', fontWeight: 700, marginTop: '2px', color: 'var(--text-primary)' }}>
                        {item.foodDescription}
                      </h3>
                    </div>
                  </div>
                  <StatusChip status={item.status} />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-primary)', fontWeight: 600 }}>
                    <Utensils size={13} style={{ color: 'var(--brand-500)' }} />
                    {item.quantityMeals} Meals
                  </span>
                  <span>•</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <MapPin size={13} style={{ color: 'var(--text-tertiary)' }} />
                    {item.pickupAddress}
                  </span>
                </div>

                {(item.assignedVolunteerName || item.destinationName) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '11.5px', color: 'var(--text-secondary)', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)' }}>
                    {item.assignedVolunteerName && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#0369a1', fontWeight: 600 }}>
                        <Bike size={12} />
                        Picked up by: {item.assignedVolunteerName}
                      </span>
                    )}
                    {item.destinationName && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#059669', fontWeight: 600 }}>
                        <Building size={12} />
                        Delivered to: {item.destinationName}
                      </span>
                    )}
                    {item.proofDetails?.distributionPhoto && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#059669', fontWeight: 700 }}>
                        <CheckCircle2 size={12} />
                        Photo Proof Verified
                      </span>
                    )}
                  </div>
                )}

                {item.status !== DONATION_STATUS.COMPLETED && item.safeConsumptionDeadline && (
                  <div style={{ marginTop: '2px' }}>
                    <CountdownTimer targetTime={item.safeConsumptionDeadline} compact />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
