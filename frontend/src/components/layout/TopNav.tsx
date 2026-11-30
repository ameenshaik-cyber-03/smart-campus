import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Bell, CheckCheck, Menu, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ThemeToggle } from './ThemeToggle';
import api from '../../services/api';

interface NotificationItem {
  notif_id: string;
  title: string;
  body: string;
  notif_type: string;
  is_read: boolean;
  created_at: string;
}

interface TopNavProps {
  onMenuClick?: () => void;
}

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Overview & quick actions' },
  '/chat': { title: 'AI Study Assistant', subtitle: 'RAG-grounded doubt solving' },
  '/notes': { title: 'Notes & Summaries', subtitle: 'Structured study material' },
  '/quizzes': { title: 'Quizzes & Practice', subtitle: 'Adaptive self-testing' },
  '/attendance': { title: 'Attendance System', subtitle: 'QR check-in & audit trail' },
  '/courses': { title: 'Courses & Syllabus', subtitle: 'Enrolled subjects & PDFs' },
  '/admin': { title: 'Institution Admin', subtitle: 'Users, courses & audit logs' },
  '/settings': { title: 'Settings', subtitle: 'Profile, 2FA & appearance' },
};

export const TopNav: React.FC<TopNavProps> = ({ onMenuClick }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();

  const currentRoute = ROUTE_TITLES[location.pathname] || {
    title: 'Smart Campus',
    subtitle: 'Academic Portal',
  };

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data);
      setUnreadCount(res.data.filter((n: NotificationItem) => !n.is_read).length);
    } catch {
      // Ignore polling error
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const markAllRead = async () => {
    try {
      await api.post('/notifications/mark-all-read');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  return (
    <header className="h-16 flex items-center justify-between px-4 md:px-6 border-b border-campus-border glass-surface dark:border-dark-border sticky top-0 z-30">
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation"
            className="lg:hidden p-2 rounded-xl border border-campus-border bg-white text-campus-text hover:bg-campus-subtle dark:bg-dark-card dark:border-dark-border dark:text-dark-text"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-display font-semibold text-campus-text dark:text-dark-text tracking-tight">
              {currentRoute.title}
            </h2>
            <span className="hidden sm:inline-block text-campus-border dark:text-dark-border">/</span>
            <span className="hidden sm:inline-block text-xs text-campus-muted dark:text-dark-muted">
              {currentRoute.subtitle}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {location.pathname !== '/chat' && (
          <Link
            to="/chat"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-brand-200/80 bg-brand-50/70 text-xs font-medium text-brand-700 hover:bg-brand-100/70 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-300 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask AI</span>
          </Link>
        )}

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Notifications"
            className="relative p-2 rounded-xl border border-campus-border bg-white text-campus-muted hover:text-campus-text hover:bg-campus-subtle dark:border-dark-border dark:bg-dark-card dark:text-dark-muted dark:hover:text-dark-text transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </button>

          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 440, damping: 30 }}
                className="absolute right-0 mt-2 w-80 rounded-2xl border border-campus-border bg-campus-card shadow-elevated p-4 dark:border-dark-border dark:bg-dark-card z-50"
              >
                <div className="flex items-center justify-between pb-3 border-b border-campus-border dark:border-dark-border">
                  <span className="text-xs font-display font-semibold text-campus-text dark:text-dark-text">
                    Notifications ({unreadCount})
                  </span>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="flex items-center gap-1 text-[11px] text-brand-600 hover:text-brand-700 dark:text-brand-400 font-medium cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="mt-3 max-h-64 overflow-y-auto space-y-2">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-center py-4 text-campus-muted dark:text-dark-muted">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.notif_id}
                        className={`p-2.5 rounded-xl text-xs transition-colors ${
                          n.is_read
                            ? 'bg-campus-subtle/50 text-campus-muted dark:bg-dark-subtle/30 dark:text-dark-muted'
                            : 'bg-brand-50/70 border border-brand-100 text-campus-text dark:bg-brand-950/20 dark:border-brand-900/40 dark:text-dark-text'
                        }`}
                      >
                        <p className="font-semibold text-xs">{n.title}</p>
                        <p className="text-[11px] mt-0.5 opacity-90">{n.body}</p>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Theme Switcher */}
        <ThemeToggle />
      </div>
    </header>
  );
};
