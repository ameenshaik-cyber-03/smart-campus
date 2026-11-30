import React, { useState, useEffect } from 'react';
import {
  User,
  Shield,
  Palette,
  Key,
  Smartphone,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  Trash2
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { useAuthStore } from '../../stores/authStore';
import { useThemeStore } from '../../stores/themeStore';
import api from '../../services/api';

export const SettingsPage: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const { theme, setTheme } = useThemeStore();

  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'appearance'>('profile');

  // Change Password State
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passLoading, setPassLoading] = useState(false);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);
  const [passError, setPassError] = useState<string | null>(null);

  // Active Sessions State
  const [sessions, setSessions] = useState<any[]>([]);

  // 2FA State
  const [twoFaStatus, setTwoFaStatus] = useState<any>(null);
  const [twoFaSetupData, setTwoFaSetupData] = useState<any>(null);
  const [is2FaModalOpen, setIs2FaModalOpen] = useState(false);
  const [totpVerificationCode, setTotpVerificationCode] = useState('');
  const [isEnabling2Fa, setIsEnabling2Fa] = useState(false);

  useEffect(() => {
    fetchSessions();
    fetch2FaStatus();
  }, []);

  const fetchSessions = async () => {
    try {
      const res = await api.get('/users/me/sessions');
      setSessions(res.data);
    } catch (e) {
      console.error('Error fetching sessions:', e);
    }
  };

  const fetch2FaStatus = async () => {
    try {
      const res = await api.get('/auth/2fa/status');
      setTwoFaStatus(res.data);
    } catch (e) {
      console.error('Error fetching 2FA status:', e);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);

    if (newPassword !== confirmPassword) {
      setPassError('New passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPassError('New password must be at least 8 characters long.');
      return;
    }

    setPassLoading(true);
    try {
      await api.post('/users/me/change-password', {
        current_password: oldPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setPassSuccess('Password changed successfully. All other active sessions have been revoked.');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      fetchSessions();
    } catch (err: any) {
      setPassError(err.response?.data?.detail || 'Failed to change password.');
    } finally {
      setPassLoading(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await api.delete(`/users/me/sessions/${sessionId}`);
      setSessions((prev) => prev.filter((s) => s.session_id !== sessionId));
    } catch (e) {
      console.error('Error revoking session:', e);
    }
  };

  const handleStart2FaSetup = async () => {
    try {
      const res = await api.post('/auth/2fa/setup');
      setTwoFaSetupData(res.data);
      setIs2FaModalOpen(true);
    } catch (e) {
      console.error('Error setting up 2FA:', e);
    }
  };

  const handleVerify2FaSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsEnabling2Fa(true);
    try {
      await api.post('/auth/2fa/enable', {
        totp_code: totpVerificationCode.trim(),
      });
      setIs2FaModalOpen(false);
      setTotpVerificationCode('');
      fetch2FaStatus();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Invalid verification code.');
    } finally {
      setIsEnabling2Fa(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-campus-text dark:text-dark-text tracking-tight">
          Account Settings & Security
        </h1>
        <p className="text-xs text-campus-muted dark:text-dark-muted mt-0.5">
          Manage your credentials, two-factor authentication, appearance, and active sessions.
        </p>
      </div>

      {/* Tabs */}
      <SegmentedTabs<'profile' | 'security' | 'appearance'>
        layoutId="settings-nav-tabs"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'profile', label: 'Profile', icon: <User className="w-3.5 h-3.5" /> },
          { value: 'security', label: 'Security & 2FA', icon: <Shield className="w-3.5 h-3.5" /> },
          { value: 'appearance', label: 'Appearance', icon: <Palette className="w-3.5 h-3.5" /> },
        ]}
      />

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <Card className="space-y-4">
          <h2 className="text-sm font-bold text-campus-text dark:text-dark-text pb-2 border-b border-campus-border dark:border-dark-border">
            Institutional Identity
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-campus-muted dark:text-dark-muted block">Full Name</span>
              <p className="font-semibold text-campus-text dark:text-dark-text mt-0.5">{user?.full_name}</p>
            </div>
            <div>
              <span className="text-campus-muted dark:text-dark-muted block">Institutional Email</span>
              <p className="font-semibold text-campus-text dark:text-dark-text mt-0.5">{user?.institutional_email}</p>
            </div>
            <div>
              <span className="text-campus-muted dark:text-dark-muted block">Student / Employee ID</span>
              <p className="font-semibold font-mono text-campus-text dark:text-dark-text mt-0.5">{user?.employee_student_id}</p>
            </div>
            <div>
              <span className="text-campus-muted dark:text-dark-muted block">Role</span>
              <Badge variant="brand" className="mt-1">
                {user?.role}
              </Badge>
            </div>
          </div>
        </Card>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Change Password Card */}
          <Card className="space-y-4">
            <h2 className="text-sm font-bold text-campus-text dark:text-dark-text pb-2 border-b border-campus-border dark:border-dark-border">
              Change Account Password
            </h2>

            {passSuccess && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{passSuccess}</span>
              </div>
            )}

            {passError && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{passError}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3 max-w-md">
              <Input
                label="Current Password"
                type="password"
                placeholder="••••••••••••"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                required
              />
              <Input
                label="New Password"
                type="password"
                placeholder="••••••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                placeholder="••••••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />

              <Button type="submit" variant="primary" size="sm" isLoading={passLoading} className="mt-2">
                Update Password & Revoke Other Sessions
              </Button>
            </form>
          </Card>

          {/* Two-Factor Authentication Card */}
          <Card className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-sm font-bold text-campus-text dark:text-dark-text">
                  Two-Factor Authentication (TOTP)
                </h2>
                <p className="text-xs text-campus-muted dark:text-dark-muted mt-0.5">
                  Secure your account using Google Authenticator, Authy, or 1Password.
                </p>
              </div>
              <Badge variant={twoFaStatus?.is_enabled ? 'success' : 'neutral'}>
                {twoFaStatus?.is_enabled ? '2FA Active' : 'Not Configured'}
              </Badge>
            </div>

            {!twoFaStatus?.is_enabled ? (
              <Button variant="secondary" size="sm" onClick={handleStart2FaSetup} leftIcon={<Smartphone className="w-3.5 h-3.5" />}>
                Configure Authenticator App
              </Button>
            ) : (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                ✓ Account protected by Two-Factor Authentication.
              </p>
            )}
          </Card>

          {/* Active Sessions */}
          <Card className="space-y-4">
            <h2 className="text-sm font-bold text-campus-text dark:text-dark-text pb-2 border-b border-campus-border dark:border-dark-border">
              Active Authorized Sessions ({sessions.length})
            </h2>

            <div className="space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.session_id}
                  className="flex items-center justify-between p-3 rounded-xl border border-campus-border bg-campus-subtle/50 text-xs dark:border-dark-border dark:bg-dark-subtle/30"
                >
                  <div className="flex items-center gap-3">
                    <Laptop className="w-4 h-4 text-brand-500" />
                    <div>
                      <p className="font-medium text-campus-text dark:text-dark-text">
                        {s.user_agent ? s.user_agent.slice(0, 45) + '...' : 'Browser Session'}
                      </p>
                      <p className="text-[10px] text-campus-muted dark:text-dark-muted">
                        IP: {s.ip_address || '127.0.0.1'} · Created: {new Date(s.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <Button variant="ghost" size="sm" onClick={() => handleRevokeSession(s.session_id)} className="text-rose-500 hover:text-rose-700">
                    Revoke
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Appearance Tab */}
      {activeTab === 'appearance' && (
        <Card className="space-y-4">
          <h2 className="text-sm font-bold text-campus-text dark:text-dark-text pb-2 border-b border-campus-border dark:border-dark-border">
            Interface Theme & Aesthetic Mode
          </h2>
          <p className="text-xs text-campus-muted dark:text-dark-muted">
            Choose your preferred color theme. Smart Campus defaults to a minimal white and light grey palette.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-2">
            <button
              onClick={() => setTheme('light')}
              className={`p-4 rounded-2xl border text-center transition-all ${
                theme === 'light'
                  ? 'border-brand-500 bg-brand-50/50 shadow-xs ring-2 ring-brand-400 dark:bg-brand-950/40'
                  : 'border-campus-border hover:border-brand-300 dark:border-dark-border'
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-white border border-campus-border mx-auto mb-2 shadow-xs" />
              <span className="text-xs font-bold text-campus-text dark:text-dark-text">Light Theme</span>
              <p className="text-[10px] text-campus-muted mt-0.5">Minimal White & Light Grey</p>
            </button>

            <button
              onClick={() => setTheme('dark')}
              className={`p-4 rounded-2xl border text-center transition-all ${
                theme === 'dark'
                  ? 'border-brand-500 bg-brand-50/50 shadow-xs ring-2 ring-brand-400 dark:bg-brand-950/40'
                  : 'border-campus-border hover:border-brand-300 dark:border-dark-border'
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-slate-900 border border-slate-700 mx-auto mb-2 shadow-xs" />
              <span className="text-xs font-bold text-campus-text dark:text-dark-text">Dark Theme</span>
              <p className="text-[10px] text-campus-muted mt-0.5">High-Contrast Slate</p>
            </button>

            <button
              onClick={() => setTheme('system')}
              className={`p-4 rounded-2xl border text-center transition-all ${
                theme === 'system'
                  ? 'border-brand-500 bg-brand-50/50 shadow-xs ring-2 ring-brand-400 dark:bg-brand-950/40'
                  : 'border-campus-border hover:border-brand-300 dark:border-dark-border'
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-r from-white to-slate-900 border border-campus-border mx-auto mb-2 shadow-xs" />
              <span className="text-xs font-bold text-campus-text dark:text-dark-text">System Default</span>
              <p className="text-[10px] text-campus-muted mt-0.5">Follow Operating System</p>
            </button>
          </div>
        </Card>
      )}

      {/* 2FA Setup Modal */}
      {is2FaModalOpen && twoFaSetupData && (
        <Modal
          isOpen={true}
          onClose={() => setIs2FaModalOpen(false)}
          title="Enable Two-Factor Authentication"
          maxWidth="md"
        >
          <form onSubmit={handleVerify2FaSetup} className="space-y-4">
            <p className="text-xs text-campus-muted dark:text-dark-muted">
              Scan this secret key or enter the manual key into your authenticator application.
            </p>

            <div className="p-3 bg-white rounded-xl border border-campus-border text-center">
              <span className="font-mono text-xs font-bold tracking-wider text-campus-text select-all">
                {twoFaSetupData.secret}
              </span>
            </div>

            <Input
              label="Enter 6-digit code to verify"
              type="text"
              maxLength={6}
              placeholder="123456"
              value={totpVerificationCode}
              onChange={(e) => setTotpVerificationCode(e.target.value)}
              required
              autoFocus
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-campus-border dark:border-dark-border">
              <Button variant="secondary" size="sm" onClick={() => setIs2FaModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isEnabling2Fa}>
                Verify & Activate 2FA
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
