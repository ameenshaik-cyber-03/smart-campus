import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const NotFound: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-campus-subtle dark:bg-dark-bg text-center">
      <div className="max-w-md space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto dark:bg-brand-950/40 dark:text-brand-400">
          <Compass className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h1 className="text-4xl font-extrabold text-campus-text dark:text-dark-text tracking-tight">404</h1>
          <h2 className="text-lg font-semibold text-campus-text dark:text-dark-text">Page Not Found</h2>
          <p className="text-xs text-campus-muted dark:text-dark-muted">
            The resource or syllabus page you requested does not exist or has been relocated.
          </p>
        </div>
        <Link to="/dashboard">
          <Button variant="primary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            Return to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
};
