import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  QrCode,
  FileCheck,
  AlertCircle,
  PlusCircle,
  Clock,
  ArrowRight
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useAuthStore } from '../../stores/authStore';
import api from '../../services/api';

export const FacultyDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [courses, setCourses] = useState<any[]>([]);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [pendingNotes, setPendingNotes] = useState<any[]>([]);
  const [pendingQuizzes, setPendingQuizzes] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [cRes, sRes, nRes, qRes] = await Promise.all([
          api.get('/courses'),
          api.get('/attendance/sessions?is_active=true'),
          api.get('/notes?status=draft'),
          api.get('/quiz?status=draft'),
        ]);
        setCourses(cRes.data);
        setActiveSessions(sRes.data);
        setPendingNotes(nRes.data);
        setPendingQuizzes(qRes.data);
      } catch (e) {
        console.error('Error fetching faculty dashboard data:', e);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl border border-campus-border bg-gradient-to-r from-campus-card to-campus-subtle p-6 dark:border-dark-border dark:from-dark-card dark:to-dark-subtle shadow-subtle">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-campus-text dark:text-dark-text tracking-tight">
                Faculty Portal · {user?.full_name}
              </h1>
              <Badge variant="brand">Faculty</Badge>
            </div>
            <p className="text-xs text-campus-muted dark:text-dark-muted mt-1">
              Autonomous attendance control, syllabus management, and generative course review.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link to="/attendance">
              <Button variant="primary" size="sm" leftIcon={<PlusCircle className="w-4 h-4" />}>
                Launch Attendance Session
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
              Active Sessions
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-campus-text dark:text-dark-text">
                {activeSessions.length}
              </span>
              <span className="text-xs text-emerald-600 font-medium dark:text-emerald-400">
                Live Check-In Active
              </span>
            </div>
          </div>
          <Link
            to="/attendance"
            className="mt-4 flex items-center justify-between text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 pt-3 border-t border-campus-border dark:border-dark-border"
          >
            <span>Monitor live session roster</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
              Assigned Courses
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-campus-text dark:text-dark-text">
                {courses.length}
              </span>
              <span className="text-xs text-campus-muted dark:text-dark-muted">
                Courses in charge
              </span>
            </div>
          </div>
          <Link
            to="/courses"
            className="mt-4 flex items-center justify-between text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 pt-3 border-t border-campus-border dark:border-dark-border"
          >
            <span>Manage course documents</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
              Drafts Awaiting Publish
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-campus-text dark:text-dark-text">
                {pendingNotes.length + pendingQuizzes.length}
              </span>
              <span className="text-xs text-amber-600 font-medium dark:text-amber-400">
                Pending Faculty Approval
              </span>
            </div>
          </div>
          <Link
            to="/quizzes"
            className="mt-4 flex items-center justify-between text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 pt-3 border-t border-campus-border dark:border-dark-border"
          >
            <span>Review & approve resources</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>
      </div>

      {/* Active Session Highlight if any */}
      {activeSessions.length > 0 && (
        <Card className="border-brand-200 bg-brand-50/40 dark:border-brand-900/40 dark:bg-brand-950/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-brand-500 text-white flex items-center justify-center font-bold text-lg">
                <QrCode className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="brand">Active Session</Badge>
                  <span className="text-xs font-bold font-mono tracking-wider text-campus-text dark:text-dark-text">
                    CODE: {activeSessions[0].session_code}
                  </span>
                </div>
                <p className="text-xs text-campus-muted dark:text-dark-muted mt-1">
                  Time-limited attendance check-in window is open now.
                </p>
              </div>
            </div>
            <Link to={`/attendance?session=${activeSessions[0].session_id}`}>
              <Button variant="primary" size="sm">
                Open Fullscreen QR & Live Roster
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Assigned Courses list */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
          Your Courses
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {courses.map((course) => (
            <Card key={course.course_id} hoverable className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <Badge variant="brand" className="mb-1">
                    {course.code}
                  </Badge>
                  <h3 className="text-sm font-bold text-campus-text dark:text-dark-text">
                    {course.name}
                  </h3>
                </div>
              </div>
              <p className="text-xs text-campus-muted dark:text-dark-muted line-clamp-2">
                {course.description}
              </p>
              <div className="flex items-center gap-2 pt-2 border-t border-campus-border dark:border-dark-border">
                <Link to={`/attendance?course=${course.course_id}`} className="flex-1">
                  <Button variant="secondary" size="sm" className="w-full" leftIcon={<QrCode className="w-3.5 h-3.5" />}>
                    Attendance
                  </Button>
                </Link>
                <Link to={`/courses`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full" leftIcon={<FileCheck className="w-3.5 h-3.5" />}>
                    Syllabus
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
