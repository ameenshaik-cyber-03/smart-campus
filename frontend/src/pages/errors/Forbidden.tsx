import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldX, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const Forbidden: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-campus-subtle dark:bg-dark-bg text-center">
      <div className="max-w-md space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto dark:bg-rose-950/40 dark:text-rose-400">
          <ShieldX className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h1 className="text-4xl font-extrabold text-campus-text dark:text-dark-text tracking-tight">403</h1>
          <h2 className="text-lg font-semibold text-campus-text dark:text-dark-text">Access Restricted</h2>
          <p className="text-xs text-campus-muted dark:text-dark-muted">
            You do not possess the required institutional role or enrollment permissions to access this view.
          </p>
        </div>
        <Link to="/dashboard">
          <Button variant="secondary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            Back to Safety
          </Button>
        </Link>
      </div>
    </div>
  );
};
