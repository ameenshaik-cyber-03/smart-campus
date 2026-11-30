import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  MessageSquare,
  FileText,
  HelpCircle,
  QrCode,
  BookOpen,
  Settings,
  Shield,
  LogOut,
  LayoutDashboard,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuthStore } from '../../stores/authStore';
import { Badge } from '../ui/Badge';

interface SidebarProps {
  onNavigate?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onNavigate }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navGroups = [
    {
      label: 'Overview',
      items: [
        {
          to: '/dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard,
          roles: ['student', 'faculty', 'admin'],
        },
        {
          to: '/courses',
          label: 'Courses & Syllabus',
          icon: BookOpen,
          roles: ['student', 'faculty', 'admin'],
        },
      ],
    },
    {
      label: 'Core Modules',
      items: [
        {
          to: '/chat',
          label: 'AI Study Assistant',
          icon: MessageSquare,
          roles: ['student', 'faculty', 'admin'],
        },
        {
          to: '/notes',
          label: 'Notes & Summaries',
          icon: FileText,
          roles: ['student', 'faculty', 'admin'],
        },
        {
          to: '/quizzes',
          label: 'Quizzes & Practice',
          icon: HelpCircle,
          roles: ['student', 'faculty', 'admin'],
        },
        {
          to: '/attendance',
          label: 'Attendance System',
          icon: QrCode,
          roles: ['student', 'faculty', 'admin'],
        },
      ],
    },
    {
      label: 'System',
      items: [
        {
          to: '/admin',
          label: 'Institution Admin',
          icon: Shield,
          roles: ['admin'],
        },
        {
          to: '/settings',
          label: 'Settings',
          icon: Settings,
          roles: ['student', 'faculty', 'admin'],
        },
      ],
    },
  ];

  return (
    <aside className="w-64 flex flex-col justify-between border-r border-campus-border bg-campus-sidebar dark:border-dark-border dark:bg-dark-sidebar min-h-screen shrink-0">
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-5 h-16 border-b border-campus-border dark:border-dark-border">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-glow-brand">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-display font-bold text-campus-text dark:text-dark-text tracking-tight leading-none">
              Smart Campus
            </h1>
            <p className="text-[11px] font-medium text-campus-muted dark:text-dark-muted mt-1 flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5 text-brand-500" />
              Learn · Create · Track
            </p>
          </div>
        </div>

        {/* Navigation groups */}
        <nav className="p-3 space-y-5">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) =>
              user ? item.roles.includes(user.role) : false
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label}>
                <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-campus-muted/80 dark:text-dark-muted/70">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const isActive =
                      location.pathname === item.to ||
                      (item.to !== '/dashboard' && location.pathname.startsWith(item.to));

                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={onNavigate}
                        className={`relative flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                          isActive
                            ? 'text-brand-700 dark:text-brand-300 font-semibold'
                            : 'text-campus-text/75 hover:text-campus-text hover:bg-campus-subtle/80 dark:text-dark-text/75 dark:hover:text-dark-text dark:hover:bg-dark-card/60'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="sidebar-active-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-xl bg-white shadow-subtle border border-campus-border/80 dark:bg-dark-card dark:border-dark-border"
                          />
                        )}
                        <item.icon
                          className={`relative z-10 w-4 h-4 shrink-0 ${
                            isActive ? 'text-brand-600 dark:text-brand-400' : ''
                          }`}
                        />
                        <span className="relative z-10 truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      {/* User profile footer */}
      {user && (
        <div className="p-3.5 border-t border-campus-border dark:border-dark-border space-y-2.5">
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/80 border border-campus-border/70 shadow-subtle dark:bg-dark-card/80 dark:border-dark-border">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-50 text-brand-700 font-display font-bold text-xs uppercase border border-brand-200/70 dark:bg-brand-900/50 dark:text-brand-300 dark:border-brand-800 shrink-0">
              {user.full_name.charAt(0)}
            </div>
            <div className="overflow-hidden flex-1">
              <p className="text-xs font-semibold text-campus-text truncate dark:text-dark-text">
                {user.full_name}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Badge
                  variant={
                    user.role === 'admin'
                      ? 'danger'
                      : user.role === 'faculty'
                      ? 'brand'
                      : 'success'
                  }
                >
                  {user.role}
                </Badge>
                <span className="text-[10px] font-mono text-campus-muted dark:text-dark-muted truncate">
                  {user.employee_student_id}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200/70 dark:text-rose-400 dark:hover:bg-rose-950/30 dark:hover:border-rose-900/40 transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </aside>
  );
};
