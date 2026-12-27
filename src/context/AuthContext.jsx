import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import apiClient, { unwrapResponse } from '../services/api';
import {
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from '../services/storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const token = getStoredToken();
    return token ? getStoredUser() : null;
  });
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearStoredSession();
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const response = await apiClient.get('/auth/me');
      const data = unwrapResponse(response);
      const profile = data?.user || null;
      if (profile) {
        setStoredSession(token, profile);
        setUser(profile);
      } else {
        clearStoredSession();
        setUser(null);
      }
      return profile;
    } catch {
      clearStoredSession();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (getStoredToken()) {
      refreshProfile();
    }

    const handleUnauthorized = () => {
      clearStoredSession();
      setUser(null);
      setLoading(false);
    };

    window.addEventListener('eventify:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('eventify:unauthorized', handleUnauthorized);
    };
  }, [refreshProfile]);

  async function login(email, password) {
    try {
      const response = await apiClient.post('/auth/login', {
        email: String(email || '').trim().toLowerCase(),
        password,
      });
      const data = unwrapResponse(response);
      const token = data?.token;
      const sessionUser = data?.user;

      if (!token || !sessionUser) {
        return {
          success: false,
          message: 'Unexpected response from authentication server.',
        };
      }

      setStoredSession(token, sessionUser);
      setUser(sessionUser);
      return { success: true, user: sessionUser };
    } catch (err) {
      return {
        success: false,
        message:
          err.message ||
          'Invalid email or password. Please check your credentials.',
      };
    }
  }

  async function register(payload) {
    try {
      const response = await apiClient.post('/auth/register', payload);
      const data = unwrapResponse(response);
      const token = data?.token;
      const sessionUser = data?.user;

      if (!token || !sessionUser) {
        return {
          success: false,
          message: 'Unexpected response from registration server.',
        };
      }

      setStoredSession(token, sessionUser);
      setUser(sessionUser);
      return { success: true, user: sessionUser };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Unable to create account.',
        errors: err.errors || null,
      };
    }
  }

  async function updateProfile(payload) {
    try {
      const response = await apiClient.patch('/auth/profile', payload);
      const data = unwrapResponse(response);
      const updatedUser = data?.user;
      if (updatedUser) {
        const token = getStoredToken();
        setStoredSession(token, updatedUser);
        setUser(updatedUser);
      }
      return { success: true, user: updatedUser };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Unable to update profile.',
        errors: err.errors || null,
      };
    }
  }

  async function changePassword(payload) {
    try {
      const response = await apiClient.post('/auth/change-password', payload);
      const data = unwrapResponse(response);
      return {
        success: true,
        message: 'Password updated successfully.',
        data,
      };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Unable to update password.',
        errors: err.errors || null,
      };
    }
  }

  async function requestPasswordReset(email) {
    try {
      const response = await apiClient.post('/auth/forgot-password', { email });
      const data = unwrapResponse(response);
      return {
        success: true,
        message:
          data?.message ||
          'If an account matches that email, password reset instructions have been issued.',
        resetTokenPreview: data?.resetTokenPreview || '',
        emailSent: Boolean(data?.emailSent),
      };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Unable to request password reset.',
      };
    }
  }

  async function resetPassword(payload) {
    try {
      await apiClient.post('/auth/reset-password', payload);
      return {
        success: true,
        message: 'Password reset successfully. Please sign in with your new password.',
      };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Unable to reset password.',
        errors: err.errors || null,
      };
    }
  }

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
    refreshProfile,
    updateProfile,
    changePassword,
    requestPasswordReset,
    resetPassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
