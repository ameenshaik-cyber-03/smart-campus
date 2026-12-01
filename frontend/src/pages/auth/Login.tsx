import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  GraduationCap,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldAlert,
  Sparkles,
  MessageSquare,
  FileText,
  QrCode,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { useAuthStore } from '../../stores/authStore';
import api from '../../services/api';

type DemoRole = 'student' | 'faculty' | 'admin';

const DEMO_ACCOUNTS: Record<DemoRole, { email: string; pass: string; label: string }> = {
  student: { email: 'student@smartcampus.edu', pass: 'Student@12345', label: 'Student' },
  faculty: { email: 'prof.sharma@smartcampus.edu', pass: 'Faculty@12345', label: 'Faculty' },
  admin: { email: 'admin@smartcampus.edu', pass: 'Admin@12345', label: 'Admin' },
};

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedDemo, setSelectedDemo] = useState<DemoRole>('student');

  // 2FA state
  const [requires2FA, setRequires2FA] = useState(false);
  const [tempUserId, setTempUserId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (requires2FA && tempUserId) {
        const res = await api.post('/auth/2fa/verify-login', {
          user_id: tempUserId,
          totp_code: totpCode.trim(),
        });
        const { user, access_token, refresh_token } = res.data;
        setAuth(user, access_token, refresh_token);
        navigate('/dashboard');
        return;
      }

      const res = await api.post('/auth/login', {
        institutional_email: email.trim().toLowerCase(),
        password,
      });

      if (res.data.requires_2fa) {
        setRequires2FA(true);
        setTempUserId(res.data.user_id);
      } else {
        const { user, access_token, refresh_token } = res.data;
        setAuth(user, access_token, refresh_token);
        navigate('/dashboard');
      }
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      const msg =
        typeof detail === 'string' && detail
          ? detail
          : !err.response
            ? 'Cannot reach the server. Check VITE_API_BASE_URL and CORS settings.'
            : `Login request failed (${err.response.status}). Check API configuration.`;
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoSelect = (role: DemoRole) => {
    setSelectedDemo(role);
    setEmail(DEMO_ACCOUNTS[role].email);
    setPassword(DEMO_ACCOUNTS[role].pass);
    setError(null);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-campus-subtle dark:bg-dark-bg selection:bg-brand-500 selection:text-white">
      {/* Left Editorial Showcase (Desktop) */}
      <div className="hidden lg:flex lg:col-span-7 relative flex-col justify-between p-12 overflow-hidden border-r border-campus-border bg-white bg-dot-pattern dark:bg-dark-sidebar dark:border-dark-border">
        {/* Soft radial accent */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl" />

        {/* Brand Mark */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-glow-brand">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-bold text-base text-campus-text dark:text-dark-text">
                Smart Campus
              </span>
              <p className="text-[11px] text-campus-muted dark:text-dark-muted">
                Generative AI & Autonomous Systems
              </p>
            </div>
          </div>
          <Badge variant="brand" pulse>
            v2.0 Academic Suite
          </Badge>
        </div>

        {/* Hero & Bento Feature Preview */}
        <div className="relative z-10 max-w-xl space-y-8 my-auto">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-3"
          >
            <h1 className="text-4xl font-display font-extrabold tracking-tight text-campus-text dark:text-dark-text leading-[1.15]">
              One calm workspace to{' '}
              <span className="text-brand-500">learn, create,</span> and track attendance.
            </h1>
            <p className="text-sm text-campus-muted dark:text-dark-muted leading-relaxed">
              Built for students, faculty, and administrators—combining syllabus-grounded RAG
              doubt solving, AI notes & quizzes, and deterministic QR attendance with full auditability.
            </p>
          </motion.div>

          {/* 3-Module Tactile Bento Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="rounded-2xl border border-campus-border bg-white/90 p-4 shadow-tactile dark:bg-dark-card dark:border-dark-border"
            >
              <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-3 dark:bg-brand-950/50 dark:text-brand-400">
                <MessageSquare className="w-4 h-4" />
              </div>
              <p className="text-xs font-display font-bold text-campus-text dark:text-dark-text">
                AI Study Assistant
              </p>
              <p className="text-[11px] text-campus-muted dark:text-dark-muted mt-1 leading-relaxed">
                Simple & Detailed modes with verified PDF citations.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18 }}
              className="rounded-2xl border border-campus-border bg-white/90 p-4 shadow-tactile dark:bg-dark-card dark:border-dark-border"
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 dark:bg-emerald-950/50 dark:text-emerald-400">
                <FileText className="w-4 h-4" />
              </div>
              <p className="text-xs font-display font-bold text-campus-text dark:text-dark-text">
                Notes & Quizzes
              </p>
              <p className="text-[11px] text-campus-muted dark:text-dark-muted mt-1 leading-relaxed">
                Auto-generated summaries, MCQs & faculty publishing.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.26 }}
              className="rounded-2xl border border-campus-border bg-white/90 p-4 shadow-tactile dark:bg-dark-card dark:border-dark-border"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3 dark:bg-amber-950/50 dark:text-amber-400">
                <QrCode className="w-4 h-4" />
              </div>
              <p className="text-xs font-display font-bold text-campus-text dark:text-dark-text">
                QR Attendance
              </p>
              <p className="text-[11px] text-campus-muted dark:text-dark-muted mt-1 leading-relaxed">
                4-step validation, live roster & audit trail.
              </p>
            </motion.div>
          </div>
        </div>

        {/* Footer Trust Bar */}
        <div className="relative z-10 flex items-center gap-6 text-xs text-campus-muted dark:text-dark-muted">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Argon2id + 2FA TOTP
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-brand-500" />
            Rate-Limited Auth
          </span>
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Syllabus-Grounded RAG
          </span>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-md space-y-6"
        >
          {/* Mobile Brand Header */}
          <div className="lg:hidden text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-glow-brand">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-display font-bold tracking-tight text-campus-text dark:text-dark-text">
              Smart Campus
            </h1>
            <p className="text-xs text-campus-muted dark:text-dark-muted">
              Learn · Create · Track
            </p>
          </div>

          <div className="rounded-2xl border border-campus-border bg-campus-card p-7 shadow-tactile dark:border-dark-border dark:bg-dark-card">
            <div className="mb-6">
              <h2 className="text-xl font-display font-bold text-campus-text dark:text-dark-text">
                {requires2FA ? 'Two-Factor Verification' : 'Welcome back'}
              </h2>
              <p className="text-xs text-campus-muted dark:text-dark-muted mt-1">
                {requires2FA
                  ? 'Enter the 6-digit code from your authenticator app.'
                  : 'Sign in with your institutional account or pick a demo role below.'}
              </p>
            </div>

            {error && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!requires2FA ? (
                <>
                  <Input
                    label="Institutional Email"
                    type="email"
                    placeholder="user@smartcampus.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    leftIcon={<Mail className="w-4 h-4" />}
                    required
                  />

                  <Input
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="w-4 h-4" />}
                    rightIcon={
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label="Toggle password visibility"
                        className="text-campus-muted hover:text-campus-text dark:text-dark-muted dark:hover:text-dark-text transition-colors cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    }
                    required
                  />

                  <div className="flex items-center justify-between text-xs pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-campus-muted dark:text-dark-muted">
                      <input
                        type="checkbox"
                        className="rounded border-campus-border text-brand-500 focus:ring-brand-400"
                      />
                      <span>Remember me</span>
                    </label>
                    <Link
                      to="/forgot-password"
                      className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
                    >
                      Forgot password?
                    </Link>
                  </div>
                </>
              ) : (
                <Input
                  label="6-Digit Verification Code"
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  required
                  autoFocus
                />
              )}

              <Button
                type="submit"
                className="w-full mt-2"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {requires2FA ? 'Verify 2FA Code' : 'Sign In'}
              </Button>
            </form>

            {/* Quick Demo Role Switcher */}
            {!requires2FA && (
              <div className="mt-6 pt-5 border-t border-campus-border dark:border-dark-border space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-campus-muted dark:text-dark-muted uppercase tracking-wider">
                    1-Click Demo Autofill
                  </span>
                  <span className="text-[11px] font-mono text-brand-600 dark:text-brand-400">
                    {DEMO_ACCOUNTS[selectedDemo].email}
                  </span>
                </div>
                <SegmentedTabs<DemoRole>
                  layoutId="login-demo-role"
                  value={selectedDemo}
                  onChange={handleDemoSelect}
                  size="sm"
                  className="w-full grid grid-cols-3"
                  options={[
                    { value: 'student', label: 'Student' },
                    { value: 'faculty', label: 'Faculty' },
                    { value: 'admin', label: 'Admin' },
                  ]}
                />
              </div>
            )}
          </div>

          <p className="text-center text-xs text-campus-muted dark:text-dark-muted">
            New to Smart Campus?{' '}
            <Link
              to="/register"
              className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
            >
              Create an account
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
};
