import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import api from '../../services/api';

export const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await api.post('/auth/forgot-password', { institutional_email: email.trim().toLowerCase() });
    } catch (e) {
      // Intentionally do not reveal whether user exists
    } finally {
      setIsLoading(false);
      setIsSubmitted(true);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-campus-subtle dark:bg-dark-bg">
      <div className="w-full max-w-md space-y-6">
        <div className="rounded-2xl border border-campus-border bg-campus-card p-7 shadow-card dark:border-dark-border dark:bg-dark-card">
          <div className="text-center space-y-2 mb-6">
            <h2 className="text-xl font-bold text-campus-text dark:text-dark-text">
              Password Reset
            </h2>
            <p className="text-xs text-campus-muted dark:text-dark-muted">
              Enter your institutional email address and we'll send you recovery instructions.
            </p>
          </div>

          {!isSubmitted ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Institutional Email"
                type="email"
                placeholder="user@smartcampus.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail className="w-4 h-4" />}
                required
              />

              <Button type="submit" className="w-full" isLoading={isLoading}>
                Send Recovery Link
              </Button>
            </form>
          ) : (
            <div className="text-center space-y-3 py-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-semibold text-campus-text dark:text-dark-text">
                Instructions Dispatched
              </p>
              <p className="text-xs text-campus-muted dark:text-dark-muted">
                If an account exists for {email}, a secure password reset link has been dispatched.
              </p>
            </div>
          )}

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
