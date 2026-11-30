import React from 'react';
import { useAuthStore } from '../../stores/authStore';
import { StudentDashboard } from './StudentDashboard';
import { FacultyDashboard } from './FacultyDashboard';
import { AdminDashboard } from './AdminDashboard';

export const Dashboard: React.FC = () => {
  const { user } = useAuthStore();

  if (user?.role === 'admin') {
    return <AdminDashboard />;
  }

  if (user?.role === 'faculty') {
    return <FacultyDashboard />;
  }

  return <StudentDashboard />;
};
