import { create } from 'zustand';
import api from '../services/api';

export interface User {
  user_id: string;
  full_name: string;
  institutional_email: string;
  employee_student_id: string;
  department_id?: string;
  role: 'student' | 'faculty' | 'admin';
  is_active: boolean;
  is_email_verified: boolean;
  theme_preference: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  setAuth: (user: User, accessToken: string, refreshToken: string) => void;
  updateUser: (user: Partial<User>) => void;
  logout: () => Promise<void>;
  initializeAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: localStorage.getItem('smart_campus_access_token'),
  refreshToken: localStorage.getItem('smart_campus_refresh_token'),
  isLoading: true,

  setAuth: (user, accessToken, refreshToken) => {
    localStorage.setItem('smart_campus_access_token', accessToken);
    localStorage.setItem('smart_campus_refresh_token', refreshToken);
    localStorage.setItem('smart_campus_user', JSON.stringify(user));
    set({ user, accessToken, refreshToken, isLoading: false });
  },

  updateUser: (partial) => {
    const current = get().user;
    if (current) {
      const updated = { ...current, ...partial };
      localStorage.setItem('smart_campus_user', JSON.stringify(updated));
      set({ user: updated });
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Ignore network error on logout
    } finally {
      localStorage.removeItem('smart_campus_access_token');
      localStorage.removeItem('smart_campus_refresh_token');
      localStorage.removeItem('smart_campus_user');
      set({ user: null, accessToken: null, refreshToken: null, isLoading: false });
    }
  },

  initializeAuth: async () => {
    const token = localStorage.getItem('smart_campus_access_token');
    const cachedUser = localStorage.getItem('smart_campus_user');

    if (!token) {
      set({ user: null, accessToken: null, refreshToken: null, isLoading: false });
      return;
    }

    if (cachedUser) {
      try {
        set({ user: JSON.parse(cachedUser), accessToken: token, isLoading: false });
      } catch (e) {
        // Corrupted cache
      }
    }

    try {
      const res = await api.get('/users/me');
      set({ user: res.data, accessToken: token, isLoading: false });
      localStorage.setItem('smart_campus_user', JSON.stringify(res.data));
    } catch (err) {
      // If fetching fails, token might be invalid
      localStorage.removeItem('smart_campus_access_token');
      localStorage.removeItem('smart_campus_user');
      set({ user: null, accessToken: null, refreshToken: null, isLoading: false });
    }
  },
}));
