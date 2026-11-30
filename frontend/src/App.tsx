import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './stores/authStore';
import { useThemeStore } from './stores/themeStore';

// Layouts & Auth
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

// Auth Pages
import { Login } from './pages/auth/Login';
import { Register } from './pages/auth/Register';
import { ForgotPassword } from './pages/auth/ForgotPassword';

// App Pages
import { Dashboard } from './pages/dashboard/Dashboard';
import { ChatPage } from './pages/chat/ChatPage';
import { NotesPage } from './pages/notes/NotesPage';
import { QuizPage } from './pages/quizzes/QuizPage';
import { AttendancePage } from './pages/attendance/AttendancePage';
import { CoursesPage } from './pages/courses/CoursesPage';
import { AdminDashboard } from './pages/dashboard/AdminDashboard';
import { SettingsPage } from './pages/settings/SettingsPage';

// Error Pages
import { NotFound } from './pages/errors/NotFound';
import { Forbidden } from './pages/errors/Forbidden';

const queryClient = new QueryClient();

export const App: React.FC = () => {
  const { initializeAuth } = useAuthStore();
  const { initTheme } = useThemeStore();

  useEffect(() => {
    initTheme();
    initializeAuth();
  }, [initializeAuth, initTheme]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* Protected Application Routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/quizzes" element={<QuizPage />} />
              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/courses" element={<CoursesPage />} />
              <Route path="/settings" element={<SettingsPage />} />

              {/* Admin-only route */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin" element={<AdminDashboard />} />
              </Route>
            </Route>
          </Route>

          {/* Error Routes */}
          <Route path="/403" element={<Forbidden />} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
