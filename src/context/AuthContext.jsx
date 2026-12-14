import { createContext, useContext, useState } from 'react';
import { DEMO_USERS } from '../data/initialData';
import {
  clearStoredUser,
  getStoredUser,
  initializeStorage,
  setStoredUser,
} from '../services/storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Initialize application sample data and restore any active session from localStorage
  const [user, setUser] = useState(() => {
    initializeStorage();
    return getStoredUser();
  });

  function login(email, password) {
    const normalizedEmail = email.trim().toLowerCase();

    const matchedUser = DEMO_USERS.find(
      (account) =>
        account.email.toLowerCase() === normalizedEmail &&
        account.password === password
    );

    if (!matchedUser) {
      return {
        success: false,
        message: 'Invalid email or password. Please use one of the demo accounts.',
      };
    }

    // Store a sanitized user profile without the password
    const sessionUser = {
      id: matchedUser.id,
      name: matchedUser.name,
      email: matchedUser.email,
      role: matchedUser.role,
      department: matchedUser.department,
      year: matchedUser.year || null,
      title: matchedUser.title || null,
    };

    setStoredUser(sessionUser);
    setUser(sessionUser);

    return { success: true, user: sessionUser };
  }

  function logout() {
    clearStoredUser();
    setUser(null);
  }

  const value = {
    user,
    isAuthenticated: Boolean(user),
    login,
    logout,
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
