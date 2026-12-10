import React, { useState } from 'react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { storageService } from '../../services/storageService';
import {
  LogIn,
  User,
  Lock,
  AlertCircle,
  CheckCircle2,
  Bike,
  UserCheck
} from 'lucide-react';

export const VolunteerLoginModal = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onNavigateRegister
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await storageService.loginVolunteer(username, password);
      if (res.success) {
        if (onLoginSuccess) onLoginSuccess(res.volunteer);
        onClose();
      } else {
        setError(res.error || 'Invalid credentials');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoFill = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Volunteer Sign In">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ textAlign: 'center', padding: '8px 0' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              backgroundColor: 'var(--brand-50)',
              color: 'var(--brand-600)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '8px'
            }}
          >
            <Bike size={24} />
          </div>
          <h3 style={{ fontSize: '17px', fontWeight: 800 }}>Welcome Back, Rescuer</h3>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
            Enter your volunteer credentials to manage rescues and edit your profile.
          </p>
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--status-danger-bg)',
              border: '1px solid var(--status-danger-border)',
              color: 'var(--status-danger-text)',
              fontSize: '12px'
            }}
          >
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>
              Username or Registered Email
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. aarav or priya"
                style={{ paddingLeft: '36px' }}
              />
              <User
                size={16}
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                style={{ paddingLeft: '36px' }}
              />
              <Lock
                size={16}
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" block loading={loading} icon={LogIn}>
            Sign In to Profile
          </Button>
        </form>

        {/* Switch to Register */}
        <div style={{ textAlign: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Are you a new volunteer?{' '}
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onNavigateRegister) onNavigateRegister();
              }}
              style={{ color: 'var(--brand-600)', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
            >
              Register Here
            </button>
          </p>
        </div>
      </div>
    </Modal>
  );
};
