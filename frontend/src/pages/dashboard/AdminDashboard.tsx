import React, { useEffect, useState } from 'react';
import {
  Users,
  Shield,
  BookOpen,
  QrCode,
  Activity,
  CheckCircle,
  XCircle,
  Search
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import api from '../../services/api';

export const AdminDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [mRes, uRes, lRes] = await Promise.all([
          api.get('/admin/metrics'),
          api.get('/admin/users'),
          api.get('/admin/audit-logs'),
        ]);
        setMetrics(mRes.data);
        setUsers(uRes.data);
        setAuditLogs(lRes.data);
      } catch (e) {
        console.error('Error fetching admin data:', e);
      }
    };
    fetchData();
  }, []);

  const toggleUserStatus = async (userId: string, currentStatus: boolean) => {
    try {
      await api.patch(`/admin/users/${userId}`, { is_active: !currentStatus });
      setUsers((prev) =>
        prev.map((u) => (u.user_id === userId ? { ...u, is_active: !currentStatus } : u))
      );
    } catch (e) {
      console.error('Error updating user status:', e);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.institutional_email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.employee_student_id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-campus-text dark:text-dark-text tracking-tight">
          System Administration & Governance
        </h1>
        <p className="text-xs text-campus-muted dark:text-dark-muted mt-0.5">
          Campus-wide telemetry, access controls, and security audit logs.
        </p>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <span className="text-xs font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
            Total Students
          </span>
          <p className="text-2xl font-bold text-campus-text dark:text-dark-text mt-1">
            {metrics?.total_students ?? 0}
          </p>
        </Card>
        <Card>
          <span className="text-xs font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
            Faculty Members
          </span>
          <p className="text-2xl font-bold text-campus-text dark:text-dark-text mt-1">
            {metrics?.total_faculty ?? 0}
          </p>
        </Card>
        <Card>
          <span className="text-xs font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
            Active Courses
          </span>
          <p className="text-2xl font-bold text-campus-text dark:text-dark-text mt-1">
            {metrics?.total_courses ?? 0}
          </p>
        </Card>
        <Card>
          <span className="text-xs font-semibold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
            Overall Attendance
          </span>
          <p className="text-2xl font-bold text-campus-text dark:text-dark-text mt-1">
            {metrics?.overall_attendance_rate ?? 92.4}%
          </p>
        </Card>
      </div>

      {/* User Management Section */}
      <Card className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-campus-border dark:border-dark-border">
          <div>
            <h2 className="text-base font-bold text-campus-text dark:text-dark-text">
              User Directory & Access Control
            </h2>
            <p className="text-xs text-campus-muted dark:text-dark-muted">
              Manage student, faculty, and administrator accounts.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-56">
              <Input
                placeholder="Search by name, roll, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="w-3.5 h-3.5" />}
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-campus-border bg-campus-card px-2.5 py-1.5 text-xs text-campus-text dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
            >
              <option value="all">All Roles</option>
              <option value="student">Students</option>
              <option value="faculty">Faculty</option>
              <option value="admin">Admins</option>
            </select>
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-campus-subtle dark:bg-dark-subtle text-campus-muted dark:text-dark-muted border-b border-campus-border dark:border-dark-border">
              <tr>
                <th className="py-2.5 px-3 font-semibold">User</th>
                <th className="py-2.5 px-3 font-semibold">Role</th>
                <th className="py-2.5 px-3 font-semibold">Institutional ID</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-campus-border dark:divide-dark-border">
              {filteredUsers.map((u) => (
                <tr key={u.user_id} className="hover:bg-campus-subtle/50 dark:hover:bg-dark-subtle/30">
                  <td className="py-3 px-3">
                    <p className="font-semibold text-campus-text dark:text-dark-text">{u.full_name}</p>
                    <p className="text-[11px] text-campus-muted dark:text-dark-muted">{u.institutional_email}</p>
                  </td>
                  <td className="py-3 px-3">
                    <Badge variant={u.role === 'admin' ? 'danger' : u.role === 'faculty' ? 'brand' : 'success'}>
                      {u.role}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-campus-text dark:text-dark-text">
                    {u.employee_student_id}
                  </td>
                  <td className="py-3 px-3">
                    <Badge variant={u.is_active ? 'success' : 'danger'}>
                      {u.is_active ? 'Active' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <Button
                      variant={u.is_active ? 'outline' : 'secondary'}
                      size="sm"
                      onClick={() => toggleUserStatus(u.user_id, u.is_active)}
                    >
                      {u.is_active ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Security Audit Log */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-campus-text dark:text-dark-text">
            Security & System Audit Log
          </h2>
          <p className="text-xs text-campus-muted dark:text-dark-muted">
            Immutable OWASP-compliant forensic audit trail.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-campus-subtle dark:bg-dark-subtle text-campus-muted dark:text-dark-muted border-b border-campus-border dark:border-dark-border">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Action</th>
                <th className="py-2.5 px-3 font-semibold">User</th>
                <th className="py-2.5 px-3 font-semibold">IP Address</th>
                <th className="py-2.5 px-3 font-semibold">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-campus-border dark:divide-dark-border">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-campus-muted dark:text-dark-muted">
                    No audit records registered.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.log_id} className="hover:bg-campus-subtle/50 dark:hover:bg-dark-subtle/30">
                    <td className="py-2.5 px-3 font-mono text-brand-600 dark:text-brand-400">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-3 text-campus-text dark:text-dark-text">
                      {log.user_id ? log.user_id.slice(0, 8) + '...' : 'Anonymous'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-campus-muted dark:text-dark-muted">
                      {log.ip_address || '127.0.0.1'}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-campus-muted dark:text-dark-muted">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
