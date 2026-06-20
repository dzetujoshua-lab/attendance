'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { User, Notification, AttendanceSession, Menu } from '@/types';
import { subscribeToAuth, signIn, signOut, registerUser, updateUserProfile } from '@/lib/services/auth';
import { getNotifications, markNotificationRead, getAttendanceSessions } from '@/lib/services/attendance';
import { getMenus } from '@/lib/services/menu';

interface AppContextProps {
  user: User | null;
  notifications: Notification[];
  attendanceSessions: AttendanceSession[];
  menus: Menu[];
  isLoading: boolean;
  login: (email: string, password?: string) => Promise<User>;
  register: (name: string, email: string, password: string, role: User['role'], classId?: string) => Promise<User>;
  updateUserProfile: (uid: string, updates: { name: string; classId?: string }, profilePicture?: File | null) => Promise<User>;
  logout: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshAttendance: () => Promise<void>;
  refreshMenus: () => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
}

const AppContext = createContext<AppContextProps | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [attendanceSessions, setAttendanceSessions] = useState<AttendanceSession[]>([]);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadNotifications = useCallback(async (currUser: User) => {
    try {
      const allNotifs = await getNotifications();
      const filtered = allNotifs.filter(n => (n.targetRoles || []).includes(currUser.role));
      setNotifications(filtered);
    } catch (e) {
      console.error('Error loading notifications:', e);
    }
  }, []);

  const loadAttendance = useCallback(async () => {
    try {
      const sessions = await getAttendanceSessions();
      setAttendanceSessions(sessions);
    } catch (e) {
      console.error('Error loading attendance sessions:', e);
    }
  }, []);

  const loadMenus = useCallback(async () => {
    try {
      const list = await getMenus();
      setMenus(list);
    } catch (e) {
      console.error('Error loading menus:', e);
    }
  }, []);

  // Initialize Auth listener and load initial database queries
  useEffect(() => {
    const unsubscribe = subscribeToAuth(async (currUser) => {
      setUser(currUser);
      setIsLoading(false);
      if (currUser) {
        // Load data from live Firestore collections once authenticated
        await Promise.all([
          loadNotifications(currUser),
          loadAttendance(),
          loadMenus()
        ]);
      } else {
        setNotifications([]);
        setAttendanceSessions([]);
        setMenus([]);
      }
    });

    return () => unsubscribe();
  }, [loadNotifications, loadAttendance, loadMenus]);

  const handleLogin = useCallback(async (email: string, password?: string): Promise<User> => {
    setIsLoading(true);
    try {
      const loggedUser = await signIn(email, password);
      setUser(loggedUser);
      await Promise.all([
        loadNotifications(loggedUser),
        loadAttendance(),
        loadMenus()
      ]);
      return loggedUser;
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  }, [loadNotifications, loadAttendance, loadMenus]);

  const handleLogout = useCallback(async () => {
    setIsLoading(true);
    try {
      await signOut();
      setUser(null);
      setNotifications([]);
      setAttendanceSessions([]);
      setMenus([]);
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleRegister = useCallback(async (name: string, email: string, password: string, role: User['role'], classId?: string): Promise<User> => {
    setIsLoading(true);
    try {
      const newUser = await registerUser(name, email, password, role, classId);
      setUser(newUser);
      await Promise.all([
        loadNotifications(newUser),
        loadAttendance(),
        loadMenus()
      ]);
      return newUser;
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  }, [loadNotifications, loadAttendance, loadMenus]);

  const handleUpdateProfile = useCallback(async (
    uid: string,
    updates: { name: string; classId?: string },
    profilePicture?: File | null,
  ): Promise<User> => {
    const updatedUser = await updateUserProfile(uid, updates, profilePicture);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const markAsRead = useCallback(async (notificationId: string) => {
    if (!user) return;

    setNotifications(prev =>
      prev.map(n =>
        n.id === notificationId
          ? { ...n, readBy: n.readBy.includes(user.uid) ? n.readBy : [...n.readBy, user.uid] }
          : n
      )
    );

    try {
      await markNotificationRead(notificationId, user.uid);
    } catch (e) {
      console.warn('Unable to persist notification read status:', e);
    }
  }, [user]);

  const refreshNotifications = useCallback(() => {
    return user ? loadNotifications(user) : Promise.resolve();
  }, [user, loadNotifications]);

  const contextValue = useMemo(() => ({
    user,
    notifications,
    attendanceSessions,
    menus,
    isLoading,
    login: handleLogin,
    register: handleRegister,
    updateUserProfile: handleUpdateProfile,
    logout: handleLogout,
    refreshNotifications,
    refreshAttendance: loadAttendance,
    refreshMenus: loadMenus,
    markAsRead
  }), [
    user,
    notifications,
    attendanceSessions,
    menus,
    isLoading,
    handleLogin,
    handleRegister,
    handleUpdateProfile,
    handleLogout,
    refreshNotifications,
    loadAttendance,
    loadMenus,
    markAsRead
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
