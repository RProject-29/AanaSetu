import React, { useState } from 'react';
import { Button } from '../../components/common/Button';
import { VOLUNTEER_STATUS } from '../../constants/roles';
import { Clock, ShieldAlert, CheckCircle2, RefreshCw, LogOut, HeartHandshake } from 'lucide-react';

export const VolunteerPendingPage = ({
  volunteer,
  onRefreshStatus,
  onLogout,
  onSwitchToDonor
}) => {
  const [isChecking, setIsChecking] = useState(false);

  const status = volunteer?.status || VOLUNTEER_STATUS.PENDING;
  const isRejected = status === VOLUNTEER_STATUS.REJECTED;
  const isSuspended = status === VOLUNTEER_STATUS.SUSPENDED;
  const isBlocked = isRejected || isSuspended;

  const handleCheckStatus = async () => {
    if (!onRefreshStatus) return;
    setIsChecking(true);
    try {
      await onRefreshStatus();
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: 'var(--space-6) var(--space-2)', textAlign: 'center' }}>
      {/* Icon */}
      <div
        style={{
          width: '72px',
          height: '72px',
          borderRadius: '50%',
          backgroundColor: isBlocked ? 'var(--status-danger-bg)' : 'var(--status-urgent-bg)',
          border: `2px solid ${isBlocked ? 'var(--status-danger-border)' : 'var(--status-urgent-border)'}`,
          color: isBlocked ? 'var(--status-danger-text)' : 'var(--status-urgent-text)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto var(--space-4)'
        }}
      >
        {isBlocked ? <ShieldAlert size={36} /> : <Clock size={36} />}
      </div>

      <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '6px' }}>
        {isRejected
          ? 'Application Not Approved'
          : isSuspended
          ? 'Volunteer Account Suspended'
          : 'Application Under Admin Review'}
      </h1>

      <span
        style={{
          display: 'inline-block',
          padding: '4px 12px',
          borderRadius: 'var(--radius-full)',
          backgroundColor: isBlocked ? 'rgba(239, 68, 68, 0.16)' : 'rgba(245, 158, 11, 0.2)',
          color: isBlocked ? '#f87171' : '#fbbf24',
          border: `1px solid ${isBlocked ? 'rgba(239, 68, 68, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`,
          fontSize: '12px',
          fontWeight: 700,
          marginBottom: '16px'
        }}
      >
        {isRejected
          ? 'STATUS: REJECTED BY ADMIN'
          : isSuspended
          ? 'STATUS: SUSPENDED BY ADMIN'
          : 'STATUS: PENDING ADMIN VERIFICATION'}
      </span>

      <p style={{ fontSize: '14px', color: 'var(--text-secondary)', maxWidth: '340px', margin: '0 auto var(--space-5)' }}>
        {isBlocked ? (
          <>
            Hello <strong>{volunteer?.name || 'Volunteer'}</strong>, only an AnnaSetu administrator can reactivate your volunteer privileges.
            {volunteer?.verificationNotes && (
              <span style={{ display: 'block', marginTop: '8px', fontSize: '12.5px', color: '#fca5a5' }}>
                Admin Note: &ldquo;{volunteer.verificationNotes}&rdquo;
              </span>
            )}
          </>
        ) : (
          <>
            Thank you, <strong>{volunteer?.name || 'Volunteer'}</strong>! Your KYC details and route preferences have been sent to the AnnaSetu Admin Panel. You will receive an instant notification here once an Admin verifies your account.
          </>
        )}
      </p>

      {/* Verification Stepper Flow Indicator */}
      {!isBlocked && (
        <div className="as-card" style={{ textAlign: 'left', marginBottom: 'var(--space-5)' }}>
          <h4 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px', color: 'var(--text-primary)' }}>
            Admin Verification Progress:
          </h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CheckCircle2 size={16} style={{ color: 'var(--status-success-solid)' }} />
              <span style={{ fontSize: '13px', color: 'var(--text-primary)' }}>1. Profile &amp; ID Document Submitted to Admin</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: '2px solid var(--status-urgent-solid)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--status-urgent-solid)' }} />
              </div>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--status-urgent-text)' }}>
                2. Awaiting Admin KYC Approval (Required)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', opacity: 0.5 }}>
              <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: '2px solid var(--text-tertiary)' }} />
              <span style={{ fontSize: '13px', color: 'var(--text-tertiary)' }}>3. Receive Rescue Notifications &amp; Accept Offers</span>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {onRefreshStatus && (
          <Button
            variant="primary"
            block
            icon={RefreshCw}
            loading={isChecking}
            onClick={handleCheckStatus}
          >
            Check Admin Approval Status
          </Button>
        )}

        {onSwitchToDonor && (
          <Button
            variant="outline"
            block
            icon={HeartHandshake}
            onClick={onSwitchToDonor}
          >
            Explore as Food Donor / Guest Meanwhile
          </Button>
        )}

        {onLogout && (
          <Button
            variant="outline"
            block
            icon={LogOut}
            onClick={onLogout}
            style={{ color: 'var(--status-danger-text)' }}
          >
            Sign Out of Volunteer Account
          </Button>
        )}
      </div>
    </div>
  );
};
