import React, { useEffect } from 'react';
import { X, HeartHandshake, Bike, Compass, ChevronRight } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

export const RoleWelcomeModal = ({
  isOpen,
  onCloseGuest,
  onSelectDonor,
  onSelectRescuer,
  onSelectGuest
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseGuest?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCloseGuest]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onCloseGuest}
      style={{ zIndex: 110, padding: '16px', alignItems: 'center' }}
    >
      <div
        className="modal-box animate-fade-in"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '335px',
          borderRadius: '20px',
          border: '1px solid var(--border-default)',
          backgroundColor: '#FFFFFF',
          boxShadow: '0 20px 48px rgba(44, 33, 20, 0.22)'
        }}
      >
        {/* Compact Header with Cross (X) Button */}
        <div
          style={{
            padding: '13px 14px 10px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '8px',
            background: 'linear-gradient(135deg, #FFFDF9 0%, #FAF3E6 100%)'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <BrandLogo size={24} showText={true} />
            <div>
              <h2 style={{ fontSize: '15.5px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                First time on AnnaSetu?
              </h2>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '2px 0 0', lineHeight: 1.3 }}>
                Register below or tap <strong>×</strong> to explore as Guest.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseGuest}
            aria-label="Close popup and explore as guest"
            title="Close and explore as guest"
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--border-default)',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
              boxShadow: '0 1px 4px rgba(44, 33, 20, 0.08)'
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Compact Optional Choices */}
        <div style={{ padding: '12px 14px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* Option 1: Register as Annadata */}
          <button
            type="button"
            onClick={onSelectDonor}
            className="role-choice-card role-choice-donor"
            style={{ padding: '9px 11px' }}
          >
            <div className="role-choice-icon" style={{ width: '36px', height: '36px', backgroundColor: '#FEF3C7', color: '#B45309' }}>
              <HeartHandshake size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-primary)' }}>
                Register as Annadata (Donor)
              </div>
              <p style={{ fontSize: '10.5px', color: 'var(--text-secondary)', margin: '1px 0 0', lineHeight: 1.25 }}>
                Share & donate surplus meals
              </p>
            </div>
            <ChevronRight size={16} style={{ color: '#B45309', flexShrink: 0 }} />
          </button>

          {/* Option 2: Register as Annasevak */}
          <button
            type="button"
            onClick={onSelectRescuer}
            className="role-choice-card role-choice-rescuer"
            style={{ padding: '9px 11px' }}
          >
            <div className="role-choice-icon" style={{ width: '36px', height: '36px', backgroundColor: '#E8F8EE', color: '#059669' }}>
              <Bike size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-primary)' }}>
                Register as Annasevak (Rescuer)
              </div>
              <p style={{ fontSize: '10.5px', color: 'var(--text-secondary)', margin: '1px 0 0', lineHeight: 1.25 }}>
                Volunteer to pick up & deliver food
              </p>
            </div>
            <ChevronRight size={16} style={{ color: '#059669', flexShrink: 0 }} />
          </button>

          {/* Option 3: Explore as Guest */}
          <button
            type="button"
            onClick={onSelectGuest || onCloseGuest}
            className="role-choice-card role-choice-guest"
            style={{ padding: '9px 11px' }}
          >
            <div className="role-choice-icon" style={{ width: '36px', height: '36px', backgroundColor: '#EFF6FF', color: '#1D4ED8' }}>
              <Compass size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-primary)' }}>
                Explore as Guest
              </div>
              <p style={{ fontSize: '10.5px', color: 'var(--text-secondary)', margin: '1px 0 0', lineHeight: 1.25 }}>
                Browse the home page freely first
              </p>
            </div>
            <ChevronRight size={16} style={{ color: '#1D4ED8', flexShrink: 0 }} />
          </button>
        </div>
      </div>
    </div>
  );
};
