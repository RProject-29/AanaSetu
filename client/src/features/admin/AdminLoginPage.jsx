import React, { useState } from 'react';
import { Button } from '../../components/common/Button';
import { storageService } from '../../services/storageService';
import {
  ShieldCheck,
  User,
  Lock,
  AlertCircle,
  LogIn,
  Smartphone
} from 'lucide-react';

export const AdminLoginPage = ({ onLoginSuccess, onNavigateApp }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await storageService.loginAdmin(username, password);
      if (res.success) {
        if (onLoginSuccess) onLoginSuccess(res.admin);
      } else {
        setError(res.error || 'Invalid admin credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        background: 'radial-gradient(circle at top, #1e293b 0%, #0b1120 70%)'
      }}
    >
      <div
        className="as-card as-card-elevated"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '28px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
          border: '1px solid rgba(59, 130, 246, 0.3)'
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              backgroundColor: 'rgba(59, 130, 246, 0.15)',
              color: '#60a5fa',
              border: '1px solid rgba(59, 130, 246, 0.35)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '12px'
            }}
          >
            <ShieldCheck size={28} />
          </div>
          <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
            AnnaSetu Operations Portal
          </h1>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '6px' }}>
            Authorized dispatchers &amp; command administrators only.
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
              fontSize: '12.5px'
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px', color: '#e2e8f0' }}>
              Admin Username
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                style={{ paddingLeft: '36px' }}
              />
              <User
                size={15}
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px', color: '#e2e8f0' }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ paddingLeft: '36px' }}
              />
              <Lock
                size={15}
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
              />
            </div>
          </div>

          <div
            style={{
              padding: '8px 10px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'rgba(15, 23, 42, 0.7)',
              border: '1px solid var(--border-default)',
              fontSize: '11.5px',
              color: 'var(--text-tertiary)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <span>Dev credentials: <strong style={{ color: '#93c5fd' }}>admin</strong> / <strong style={{ color: '#93c5fd' }}>admin123</strong></span>
            <button
              type="button"
              onClick={() => {
                setUsername('admin');
                setPassword('admin123');
                setError('');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#60a5fa',
                fontWeight: 700,
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              Fill
            </button>
          </div>

          <Button type="submit" variant="primary" size="lg" block icon={LogIn} disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In to Operations'}
          </Button>
        </form>

        {onNavigateApp && (
          <Button variant="outline" size="sm" block icon={Smartphone} onClick={onNavigateApp}>
            Return to Community App
          </Button>
        )}
      </div>
    </div>
  );
};
