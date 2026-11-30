import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  CheckCircle2,
  Clock,
  AlertTriangle,
  PlusCircle,
  Edit3,
  Users,
  Search,
  Check,
  XCircle,
  FileText
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { CopyButton } from '../../components/ui/CopyButton';
import { useAuthStore } from '../../stores/authStore';
import api from '../../services/api';

export const AttendancePage: React.FC = () => {
  const { user } = useAuthStore();
  const isFaculty = user?.role === 'faculty' || user?.role === 'admin';

  // Student State
  const [sessionCodeInput, setSessionCodeInput] = useState('');
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [checkInSuccess, setCheckInSuccess] = useState<string | null>(null);
  const [checkInError, setCheckInError] = useState<string | null>(null);
  const [studentReport, setStudentReport] = useState<any>(null);

  // Faculty State
  const [courses, setCourses] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [sessionDetails, setSessionDetails] = useState<any>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Create Session Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createCourseId, setCreateCourseId] = useState('');
  const [windowMinutes, setWindowMinutes] = useState(30);
  const [isCreatingSession, setIsCreatingSession] = useState(false);

  // Manual Correction Modal
  const [correctingRecord, setCorrectingRecord] = useState<any | null>(null);
  const [newStatus, setNewStatus] = useState('present');
  const [correctionReason, setCorrectionReason] = useState('');
  const [isCorrecting, setIsCorrecting] = useState(false);

  // Load initial data
  useEffect(() => {
    if (!isFaculty) {
      fetchStudentReport();
    } else {
      fetchFacultyData();
    }
  }, [isFaculty]);

  const fetchStudentReport = async () => {
    try {
      const res = await api.get('/attendance/reports/student');
      setStudentReport(res.data);
    } catch (e) {
      console.error('Error fetching student report:', e);
    }
  };

  const fetchFacultyData = async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        api.get('/courses'),
        api.get('/attendance/sessions'),
      ]);
      setCourses(cRes.data);
      setSessions(sRes.data);
      if (cRes.data.length > 0 && !createCourseId) {
        setCreateCourseId(cRes.data[0].course_id);
      }
      if (sRes.data.length > 0) {
        setSelectedSessionId(sRes.data[0].session_id);
      }
    } catch (e) {
      console.error('Error fetching faculty data:', e);
    }
  };

  // Load session roster when selectedSessionId changes
  useEffect(() => {
    if (!selectedSessionId || !isFaculty) return;
    const fetchSession = async () => {
      try {
        const res = await api.get(`/attendance/sessions/${selectedSessionId}`);
        setSessionDetails(res.data);

        // Generate QR code for session code
        const code = res.data.session.session_code;
        const qr = await QRCode.toDataURL(`SMARTCAMPUS:ATTENDANCE:${code}`, {
          width: 240,
          margin: 2,
          color: { dark: '#202124', light: '#FFFFFF' },
        });
        setQrDataUrl(qr);
      } catch (e) {
        console.error('Error loading session details:', e);
      }
    };
    fetchSession();
  }, [selectedSessionId, isFaculty]);

  // Student Check-In Handler
  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckInError(null);
    setCheckInSuccess(null);

    const code = sessionCodeInput.trim().toUpperCase();
    if (!code) return;

    setCheckInLoading(true);
    try {
      const res = await api.post('/attendance/check-in', {
        session_code: code,
        capture_method: 'code',
      });
      setCheckInSuccess(`Successfully checked in! Status: ${res.data.status.toUpperCase()}`);
      setSessionCodeInput('');
      fetchStudentReport();
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Check-in failed. Please verify the session code.';
      setCheckInError(msg);
    } finally {
      setCheckInLoading(false);
    }
  };

  // Faculty Create Session Handler
  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createCourseId || isCreatingSession) return;

    setIsCreatingSession(true);
    const now = new Date();
    const end = new Date(now.getTime() + windowMinutes * 60000);

    try {
      const res = await api.post('/attendance/sessions', {
        course_id: createCourseId,
        session_date: now.toISOString(),
        window_start: now.toISOString(),
        window_end: end.toISOString(),
      });
      setSessions((prev) => [res.data, ...prev]);
      setSelectedSessionId(res.data.session_id);
      setIsCreateOpen(false);
    } catch (e) {
      console.error('Error creating session:', e);
    } finally {
      setIsCreatingSession(false);
    }
  };

  // Faculty Manual Correction Handler
  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctingRecord || !correctionReason.trim() || isCorrecting) return;

    setIsCorrecting(true);
    try {
      const res = await api.patch(`/attendance/records/${correctingRecord.record_id}/correct`, {
        new_status: newStatus,
        reason: correctionReason.trim(),
      });

      // Update local roster
      setSessionDetails((prev: any) => ({
        ...prev,
        roster: prev.roster.map((r: any) =>
          r.record_id === correctingRecord.record_id
            ? { ...r, status: res.data.status, is_verified: true }
            : r
        ),
      }));

      setCorrectingRecord(null);
      setCorrectionReason('');
    } catch (e) {
      console.error('Error correcting attendance:', e);
    } finally {
      setIsCorrecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-campus-text dark:text-dark-text tracking-tight">
            Autonomous Attendance System
          </h1>
          <p className="text-xs text-campus-muted dark:text-dark-muted mt-0.5">
            Cryptographic time-limited session codes, enrollment boundaries, and verifiable audit records.
          </p>
        </div>

        {isFaculty && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            leftIcon={<PlusCircle className="w-4 h-4" />}
          >
            Create Attendance Session
          </Button>
        )}
      </div>

      {/* STUDENT INTERFACE */}
      {!isFaculty && (
        <div className="space-y-6">
          {/* Check-In Card */}
          <Card className="max-w-xl mx-auto border-brand-200 bg-gradient-to-b from-campus-card to-brand-50/20 dark:border-brand-900/40 dark:from-dark-card dark:to-brand-950/20 text-center p-8 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-500 text-white flex items-center justify-center mx-auto shadow-card">
              <QrCode className="w-7 h-7" />
            </div>

            <div>
              <h2 className="text-lg font-bold text-campus-text dark:text-dark-text">
                Session Code Check-In
              </h2>
              <p className="text-xs text-campus-muted dark:text-dark-muted mt-1">
                Enter the 6-character session code projected on the classroom board by your instructor.
              </p>
            </div>

            {checkInSuccess && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{checkInSuccess}</span>
              </div>
            )}

            {checkInError && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{checkInError}</span>
              </div>
            )}

            <form onSubmit={handleCheckIn} className="space-y-3 pt-2">
              <input
                type="text"
                maxLength={6}
                placeholder="e.g. GEN789"
                value={sessionCodeInput}
                onChange={(e) => setSessionCodeInput(e.target.value.toUpperCase())}
                className="w-full text-center font-mono tracking-widest text-2xl font-extrabold uppercase rounded-xl border border-campus-border bg-campus-card py-3 focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
                required
              />

              <Button
                type="submit"
                variant="primary"
                className="w-full py-2.5 text-sm"
                isLoading={checkInLoading}
                disabled={checkInLoading || !sessionCodeInput.trim()}
              >
                Mark Attendance
              </Button>
            </form>
          </Card>

          {/* Student Course Summary Cards */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
              Course Attendance Breakdown
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {studentReport?.courses?.map((c: any) => {
                const isLow = c.attendance_rate < 75;
                return (
                  <Card key={c.course_id} className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <Badge variant="brand">{c.course_code}</Badge>
                        <h4 className="text-sm font-bold text-campus-text dark:text-dark-text mt-1">
                          {c.course_name}
                        </h4>
                      </div>
                      <Badge variant={isLow ? 'danger' : 'success'}>
                        {isLow ? 'Warning: < 75%' : 'Good Standing'}
                      </Badge>
                    </div>

                    <div className="flex items-baseline justify-between pt-2">
                      <span className="text-2xl font-bold text-campus-text dark:text-dark-text">
                        {c.attendance_rate}%
                      </span>
                      <span className="text-xs text-campus-muted dark:text-dark-muted">
                        {c.attended_classes} of {c.total_classes} sessions attended
                      </span>
                    </div>

                    <div className="w-full bg-campus-subtle dark:bg-dark-subtle rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-2 rounded-full ${isLow ? 'bg-rose-500' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.min(c.attendance_rate, 100)}%` }}
                      />
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* FACULTY INTERFACE */}
      {isFaculty && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Active Session Card with QR & Code */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-campus-text/80 dark:text-dark-text/80">
                Select Class Session
              </label>
              <select
                value={selectedSessionId || ''}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="w-full rounded-lg border border-campus-border bg-campus-card px-3 py-2 text-xs font-medium text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
              >
                {sessions.map((s) => (
                  <option key={s.session_id} value={s.session_id}>
                    Code: {s.session_code} — {new Date(s.session_date).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </div>

            {sessionDetails ? (
              <Card className="text-center p-6 space-y-4 border-brand-200 dark:border-brand-900/40">
                <div>
                  <Badge variant="brand" className="mb-1">
                    {sessionDetails.session.course_code || 'CS401'}
                  </Badge>
                  <h3 className="text-sm font-bold text-campus-text dark:text-dark-text">
                    {sessionDetails.session.course_name}
                  </h3>
                  <p className="text-[11px] text-campus-muted dark:text-dark-muted">
                    Session Window: {new Date(sessionDetails.session.window_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(sessionDetails.session.window_end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>

                {/* QR Code Container */}
                <div className="p-3 bg-white rounded-2xl border border-campus-border shadow-xs inline-block mx-auto">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="Attendance QR Code" className="w-48 h-48 mx-auto" />
                  ) : (
                    <div className="w-48 h-48 flex items-center justify-center text-xs text-campus-muted">
                      Generating QR...
                    </div>
                  )}
                </div>

                {/* Big Session Code Display */}
                <div className="rounded-xl bg-campus-subtle p-3.5 dark:bg-dark-subtle border border-campus-border/60 dark:border-dark-border flex flex-col items-center gap-2">
                  <span className="text-[10px] uppercase font-bold text-campus-muted tracking-wider block">
                    Student Session Code
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-3xl font-black text-brand-600 dark:text-brand-400 tracking-wider">
                      {sessionDetails.session.session_code}
                    </span>
                    <CopyButton
                      text={sessionDetails.session.session_code}
                      toastMessage="Session code copied!"
                    />
                  </div>
                </div>

                {/* Stats Pills */}
                <div className="grid grid-cols-4 gap-1.5 text-center pt-2">
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold block">Present</span>
                    <span className="text-base font-bold text-emerald-700 dark:text-emerald-300">{sessionDetails.stats.present}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/30">
                    <span className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold block">Absent</span>
                    <span className="text-base font-bold text-rose-700 dark:text-rose-300">{sessionDetails.stats.absent}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30">
                    <span className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold block">Late</span>
                    <span className="text-base font-bold text-amber-700 dark:text-amber-300">{sessionDetails.stats.late}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-campus-subtle dark:bg-dark-subtle">
                    <span className="text-[10px] text-campus-muted font-semibold block">Total</span>
                    <span className="text-base font-bold text-campus-text dark:text-dark-text">{sessionDetails.stats.total_enrolled}</span>
                  </div>
                </div>
              </Card>
            ) : (
              <Card className="text-center py-12 text-xs text-campus-muted dark:text-dark-muted">
                No active session selected. Click "Create Attendance Session" to launch one.
              </Card>
            )}
          </div>

          {/* Right Column: Live Session Roster Table */}
          <div className="lg:col-span-2">
            <Card className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-campus-border dark:border-dark-border">
                <div>
                  <h3 className="text-sm font-bold text-campus-text dark:text-dark-text">
                    Live Session Attendance Roster
                  </h3>
                  <p className="text-xs text-campus-muted dark:text-dark-muted">
                    Automated check-ins update immediately with capture telemetry.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-campus-subtle dark:bg-dark-subtle text-campus-muted dark:text-dark-muted border-b border-campus-border dark:border-dark-border">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Student</th>
                      <th className="py-2.5 px-3 font-semibold">Roll No</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-3 font-semibold">Check-In Time</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-campus-border dark:divide-dark-border">
                    {!sessionDetails?.roster || sessionDetails.roster.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-campus-muted dark:text-dark-muted">
                          No enrolled students registered in this session roster.
                        </td>
                      </tr>
                    ) : (
                      sessionDetails.roster.map((record: any) => (
                        <tr key={record.record_id} className="hover:bg-campus-subtle/50 dark:hover:bg-dark-subtle/30">
                          <td className="py-3 px-3 font-semibold text-campus-text dark:text-dark-text">
                            {record.student_name}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-campus-muted dark:text-dark-muted">
                            {record.student_roll}
                          </td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                record.status === 'present'
                                  ? 'success'
                                  : record.status === 'absent'
                                  ? 'danger'
                                  : 'warning'
                              }
                            >
                              {record.status}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-[11px] text-campus-muted dark:text-dark-muted">
                            {record.check_in_time
                              ? new Date(record.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                              : '—'}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setCorrectingRecord(record);
                                setNewStatus(record.status);
                                setCorrectionReason('');
                              }}
                              leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                            >
                              Override
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Modal: Create Attendance Session */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create New Attendance Session"
        maxWidth="md"
      >
        <form onSubmit={handleCreateSession} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-campus-text/80 dark:text-dark-text/80">
              Select Course
            </label>
            <select
              value={createCourseId}
              onChange={(e) => setCreateCourseId(e.target.value)}
              className="w-full rounded-lg border border-campus-border bg-campus-card px-3 py-2 text-xs font-medium text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
              required
            >
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Attendance Time Window (Minutes)"
            type="number"
            min={5}
            max={120}
            value={windowMinutes}
            onChange={(e) => setWindowMinutes(parseInt(e.target.value) || 30)}
            helperText="The session code and QR will expire automatically after this window."
            required
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-campus-border dark:border-dark-border">
            <Button variant="secondary" size="sm" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isCreatingSession}
              leftIcon={<PlusCircle className="w-4 h-4" />}
            >
              Generate Session & QR
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Manual Faculty Correction with Audit Reason */}
      {correctingRecord && (
        <Modal
          isOpen={true}
          onClose={() => setCorrectingRecord(null)}
          title={`Manual Attendance Correction: ${correctingRecord.student_name}`}
          maxWidth="md"
        >
          <form onSubmit={handleCorrectionSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-campus-subtle text-xs space-y-1 dark:bg-dark-subtle">
              <p>
                <strong>Student:</strong> {correctingRecord.student_name} ({correctingRecord.student_roll})
              </p>
              <p>
                <strong>Current Recorded Status:</strong>{' '}
                <span className="font-semibold uppercase">{correctingRecord.status}</span>
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-campus-text/80 dark:text-dark-text/80">
                New Attendance Status
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full rounded-lg border border-campus-border bg-campus-card px-3 py-2 text-xs font-medium text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="late">Late</option>
                <option value="excused">Excused (Medical / Official Duty)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-campus-text/80 dark:text-dark-text/80">
                Mandatory Reason for Correction *
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Student presented signed hospital discharge slip, approved by HOD."
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                className="w-full rounded-xl border border-campus-border bg-campus-card p-3 text-xs text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
                required
              />
              <p className="text-[11px] text-campus-muted dark:text-dark-muted">
                Mandatory institutional audit trail: this reason is permanently logged.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-campus-border dark:border-dark-border">
              <Button variant="secondary" size="sm" onClick={() => setCorrectingRecord(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isCorrecting}
                disabled={!correctionReason.trim() || isCorrecting}
              >
                Save Correction Audit Log
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
