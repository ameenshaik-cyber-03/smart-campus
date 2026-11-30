import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  MessageSquare,
  HelpCircle,
  FileText,
  ArrowRight,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { useAuthStore } from '../../stores/authStore';
import api from '../../services/api';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [courses, setCourses] = useState<any[]>([]);
  const [attendanceReport, setAttendanceReport] = useState<any>(null);
  const [recentQuizzes, setRecentQuizzes] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [cRes, aRes, qRes] = await Promise.all([
          api.get('/courses'),
          api.get('/attendance/reports/student'),
          api.get('/quiz'),
        ]);
        setCourses(cRes.data);
        setAttendanceReport(aRes.data);
        setRecentQuizzes(qRes.data.slice(0, 3));
      } catch (e) {
        console.error('Error fetching student dashboard data:', e);
      }
    };
    fetchData();
  }, []);

  const overallRate = attendanceReport?.overall_attendance_rate ?? 100;
  const isCritical = overallRate < 75;

  return (
    <div className="space-y-7">
      {/* Welcome Banner with subtle dot-pattern */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-2xl border border-campus-border bg-white bg-dot-pattern p-6 md:p-7 shadow-tactile dark:border-dark-border dark:bg-dark-card"
      >
        <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-brand-500/10 blur-2xl" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-display font-bold text-campus-text dark:text-dark-text tracking-tight">
                Welcome back, {user?.full_name}
              </h1>
              <Badge variant="brand" className="font-mono">
                {user?.employee_student_id}
              </Badge>
            </div>
            <p className="text-xs text-campus-muted dark:text-dark-muted mt-1.5">
              Fall 2026 Academic Term · Computer Science & Engineering
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/attendance">
              <Button variant="primary" size="sm" leftIcon={<QrCode className="w-4 h-4" />}>
                Check-in Session
              </Button>
            </Link>
            <Link to="/chat">
              <Button variant="secondary" size="sm" leftIcon={<Sparkles className="w-4 h-4 text-brand-500" />}>
                Ask Study Assistant
              </Button>
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Attendance Summary */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
                Overall Attendance
              </span>
              <Badge variant={isCritical ? 'danger' : 'success'} pulse={!isCritical}>
                {isCritical ? 'Warning: < 75%' : 'Good Standing'}
              </Badge>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-display font-extrabold text-campus-text dark:text-dark-text tracking-tight">
                <AnimatedNumber value={overallRate} suffix="%" decimals={overallRate % 1 !== 0 ? 1 : 0} />
              </span>
              <span className="text-xs font-mono text-campus-muted dark:text-dark-muted">
                ({attendanceReport?.total_attended || 0}/{attendanceReport?.total_classes || 0} sessions)
              </span>
            </div>
            <div className="w-full bg-campus-subtle dark:bg-dark-subtle rounded-full h-2 mt-3.5 overflow-hidden border border-campus-border/50 dark:border-dark-border/50">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(overallRate, 100)}%` }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className={`h-full rounded-full ${isCritical ? 'bg-rose-500' : 'bg-emerald-500'}`}
              />
            </div>
          </div>
          <Link
            to="/attendance"
            className="mt-4 flex items-center justify-between text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 pt-3 border-t border-campus-border dark:border-dark-border"
          >
            <span>View attendance records</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>

        {/* Quick Quiz Target */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
                Practice Quizzes
              </span>
              <Badge variant="brand">AI-Generated</Badge>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-display font-extrabold text-campus-text dark:text-dark-text">
                <AnimatedNumber value={recentQuizzes.length} />
              </span>
              <span className="text-xs text-campus-muted dark:text-dark-muted">Available</span>
            </div>
            <p className="text-xs text-campus-muted dark:text-dark-muted mt-2 leading-relaxed">
              Reinforce course topics with instant explanations and timed self-checks.
            </p>
          </div>
          <Link
            to="/quizzes"
            className="mt-4 flex items-center justify-between text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 pt-3 border-t border-campus-border dark:border-dark-border"
          >
            <span>Browse available quizzes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>

        {/* Study Notes */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
                Study Notes & Summaries
              </span>
              <Badge variant="neutral">Syllabus Grounded</Badge>
            </div>
            <p className="text-2xl font-display font-extrabold text-campus-text dark:text-dark-text">
              Revision Ready
            </p>
            <p className="text-xs text-campus-muted dark:text-dark-muted mt-2 leading-relaxed">
              Generate structured summaries, key definitions, and flashcards from lecture PDFs.
            </p>
          </div>
          <Link
            to="/notes"
            className="mt-4 flex items-center justify-between text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 pt-3 border-t border-campus-border dark:border-dark-border"
          >
            <span>Open notes generator</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>
      </div>

      {/* Quick Workflow Guide Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          {
            step: '01',
            title: 'Ask Doubts with RAG',
            desc: 'Switch between Simple & Detailed answers backed by course PDFs.',
            to: '/chat',
            icon: MessageSquare,
          },
          {
            step: '02',
            title: 'Create Notes & Quizzes',
            desc: 'Turn any syllabus topic into revision sheets or practice MCQs.',
            to: '/notes',
            icon: HelpCircle,
          },
          {
            step: '03',
            title: 'Verify Attendance',
            desc: 'Enter your 6-char session code (e.g. GEN789) for instant check-in.',
            to: '/attendance',
            icon: QrCode,
          },
        ].map((item) => (
          <Link
            key={item.step}
            to={item.to}
            className="group flex items-start gap-3 rounded-2xl border border-campus-border bg-white/70 p-4 hover:bg-white hover:border-brand-300 hover:shadow-card dark:border-dark-border dark:bg-dark-card/60 dark:hover:bg-dark-card transition-all"
          >
            <span className="font-mono text-[11px] font-bold px-2 py-1 rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400">
              {item.step}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-xs font-display font-bold text-campus-text dark:text-dark-text group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                  {item.title}
                </p>
                <item.icon className="w-3.5 h-3.5 text-campus-muted group-hover:text-brand-500 transition-colors" />
              </div>
              <p className="text-[11px] text-campus-muted dark:text-dark-muted mt-0.5 leading-relaxed">
                {item.desc}
              </p>
            </div>
          </Link>
        ))}
      </div>

      {/* Enrolled Courses */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brand-500" />
            <h2 className="text-xs font-display font-bold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
              Enrolled Courses
            </h2>
          </div>
          <Link
            to="/courses"
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            View All →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {courses.map((course, idx) => {
            const courseStats = attendanceReport?.courses?.find(
              (c: any) => c.course_id === course.course_id
            );
            return (
              <motion.div
                key={course.course_id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
              >
                <Card hoverable className="flex flex-col justify-between h-full">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Badge variant="brand" className="mb-2 font-mono">
                          {course.code}
                        </Badge>
                        <h3 className="text-sm font-display font-bold text-campus-text dark:text-dark-text">
                          {course.name}
                        </h3>
                      </div>
                      {courseStats && (
                        <span className="text-xs font-mono font-bold text-campus-text dark:text-dark-text bg-campus-subtle dark:bg-dark-subtle px-2.5 py-1 rounded-lg border border-campus-border dark:border-dark-border">
                          {courseStats.attendance_rate}% Att.
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-campus-muted dark:text-dark-muted line-clamp-2 mt-2 leading-relaxed">
                      {course.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 mt-4 pt-3 border-t border-campus-border dark:border-dark-border">
                    <Link to={`/chat?course=${course.course_id}`} className="flex-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
                      >
                        Ask AI
                      </Button>
                    </Link>
                    <Link to={`/notes?course=${course.course_id}`} className="flex-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        leftIcon={<FileText className="w-3.5 h-3.5" />}
                      >
                        Notes
                      </Button>
                    </Link>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
