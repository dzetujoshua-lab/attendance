'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { useRouter, usePathname } from 'next/navigation';
import type { Notification, User } from '@/types';
import {
  ArrowLeft, Bell, LogOut, Menu as MenuIcon, MessageCircle, X,
  Shield, ChefHat, Users, BookOpen, ClipboardList, Calendar, CheckSquare, User as UserIcon
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

const ProfileAvatar: React.FC<{ user: User; className?: string }> = ({ user, className = '' }) => {
  if (user.profilePictureUrl) {
    return <img src={user.profilePictureUrl} alt={user.name} width={40} height={40} loading="lazy" className={`rounded-full object-cover ${className}`} />;
  }

  return (
    <div className={`rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-semibold shadow-inner ${className}`}>
      {user.name.charAt(0)}
    </div>
  );
};

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const { user, notifications, logout, markAsRead } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);

  useEffect(() => {
    if (!user) {
      router.push('/');
    }
  }, [user, router]);

  if (!user) {
    return null;
  }

  // Count unread notifications
  const unreadCount = notifications.filter(n => !n.readBy.includes(user.uid)).length;

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const handleNotificationSelect = (notification: Notification) => {
    setSelectedNotification(notification);
    if (user && !notification.readBy.includes(user.uid)) {
      markAsRead(notification.id);
    }
  };

  // Define sidebar links based on role
  const getSidebarLinks = () => {
    switch (user.role) {
      case 'admin':
        return [
          { label: 'Admin Panel', href: '/admin', icon: Shield },
          { label: 'Review Attendance', href: '/admin?tab=review', icon: CheckSquare },
          { label: 'Dispatch Sheets', href: '/admin?tab=dispatch', icon: ClipboardList },
          { label: 'Students & Classes', href: '/admin?tab=students', icon: Users },
          { label: 'Classes Created', href: '/admin?tab=classes', icon: BookOpen },
          { label: 'Weekly Menu', href: '/admin?tab=menu', icon: Calendar },
        ];
      case 'facilitator':
        return [
          { label: 'Facilitator Panel', href: '/facilitator', icon: BookOpen },
          { label: 'Weekly Menu', href: '/facilitator?tab=menu', icon: Calendar },
        ];
      case 'kitchen_manager':
        return [
          { label: 'Kitchen Aggregates', href: '/kitchen', icon: ChefHat },
          { label: 'Manage Menu', href: '/kitchen?tab=menu', icon: Calendar },
        ];
      case 'security_officer':
        return [
          { label: 'Campus Monitor', href: '/security', icon: Shield },
          { label: 'Weekly Menu', href: '/security?tab=menu', icon: Calendar },
        ];
      default:
        return [];
    }
  };

  const links = getSidebarLinks();

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 glass-panel border-r border-slate-800">
        {/* Brand header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800/80">
          <div className="flex items-center space-x-2">
            <div className="h-11 w-11 flex items-center justify-center p-1">
              <Image
                src="/images/dti-logo.png"
                alt="Department of Trade and Industry logo"
                width={225}
                height={225}
                className="h-full w-full object-contain drop-shadow-2xl"
              />
            </div>
          </div>
        </div>

        {/* User profile card */}
        <div className="px-6 py-5 border-b border-slate-800/50 bg-slate-900/20">
              <div className="flex items-center space-x-3">
                <ProfileAvatar user={user} className="w-10 h-10" />
                <div className="flex-1 min-w-0">
               <p className="text-sm font-semibold truncate text-slate-200">{user.name}</p>
               <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary border border-primary/20 uppercase tracking-wider mt-0.5">
                 {user.role.replace('_', ' ')}
               </span>
             </div>
          </div>
        </div>

        {/* Sidebar Nav */}
        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          {links.map((link) => {
            const Icon = link.icon;
            return (
<Link
               key={link.label}
               href={link.href}
               className="flex items-center px-4 py-3 text-sm font-medium rounded-xl text-slate-300 hover:bg-slate-800/40 hover:text-primary transition-all duration-200 group"
             >
               <Icon size={18} className="mr-3 text-slate-400 group-hover:text-primary transition-colors" />
               {link.label}
             </Link>
            );
          })}
          <Link
            href="/profile"
            className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 group ${
              pathname === '/profile'
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-primary'
            }`}
          >
            <UserIcon size={18} className="mr-3 text-slate-400 group-hover:text-primary transition-colors" />
            Edit Profile
          </Link>
        </nav>

        {/* Footer actions */}
        <div className="p-4 border-t border-slate-800/60">
          <button
            onClick={handleLogout}
            className="flex items-center justify-center w-full px-4 py-2.5 text-sm font-medium text-rose-400 hover:text-rose-300 bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/15 hover:border-rose-500/35 rounded-xl transition-all duration-200"
          >
            <LogOut size={16} className="mr-2" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative flex flex-col w-72 max-w-xs bg-slate-900 border-r border-slate-800 p-5 h-full z-10">
            <div className="flex items-center justify-between mb-8">
              <div className="h-11 w-11 flex items-center justify-center p-1">
                <Image
                  src="/images/dti-logo.png"
                  alt="Department of Trade and Industry logo"
                  width={225}
                  height={225}
                  className="h-full w-full object-contain drop-shadow-2xl"
                />
              </div>
              <button 
                onClick={() => setMobileMenuOpen(false)} 
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400"
              >
                <X size={20} />
              </button>
            </div>
            
            <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="flex items-center space-x-3 mb-6 p-3 bg-slate-950/40 rounded-xl border border-slate-800 hover:bg-slate-800/30">
              <ProfileAvatar user={user} className="w-10 h-10" />
              <div>
                <p className="text-sm font-semibold text-slate-200">{user.name}</p>
                <span className="text-[10px] text-primary uppercase tracking-widest">{user.role.replace('_', ' ')}</span>
              </div>
            </Link>

            <nav className="flex-1 space-y-1">
              {links.map((link) => {
                const Icon = link.icon;
                return (
<Link
                   key={link.label}
                   href={link.href}
                   onClick={() => setMobileMenuOpen(false)}
                   className="flex items-center px-4 py-3 text-sm font-medium rounded-xl text-slate-300 hover:bg-slate-800 hover:text-primary"
                 >
                   <Icon size={18} className="mr-3" />
                   {link.label}
                 </Link>
                );
              })}
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                  pathname === '/profile'
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-primary'
                }`}
              >
                <UserIcon size={18} className="mr-3" />
                Edit Profile
              </Link>
            </nav>

            <button
              onClick={handleLogout}
              className="flex items-center justify-center w-full px-4 py-2.5 mt-auto text-sm font-medium text-rose-400 bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/10 rounded-xl"
            >
              <LogOut size={16} className="mr-2" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="flex items-center justify-between px-6 py-4 glass-panel border-b border-slate-800/80 h-16 shrink-0 z-40">
          <div className="flex items-center">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg bg-slate-800/50 text-slate-300 hover:text-primary mr-4"
            >
              <MenuIcon size={20} />
            </button>
            <div className="hidden md:flex items-center space-x-2 text-xs bg-slate-900/50 border border-slate-800/85 px-3 py-1.5 rounded-full text-slate-400">
              <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></span>
              <span>Live Database Connected</span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            {/* Notification Center */}
            <div className="relative">
              <button
                onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                className="relative p-2 rounded-xl bg-slate-900/60 border border-slate-850 hover:border-primary/30 text-slate-300 hover:text-primary transition-all duration-200"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-slate-950 animate-bounce">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown */}
              {notifDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => {
                    setNotifDropdownOpen(false);
                    setSelectedNotification(null);
                  }} />
                  <div className="absolute right-0 mt-3 w-96 glass-panel border border-slate-800 rounded-2xl shadow-xl overflow-hidden z-50 slide-in">
                    <div className="px-4 py-3.5 border-b border-slate-800/80 bg-slate-900/30 flex items-center justify-between gap-3">
                      {selectedNotification ? (
<button
            type="button"
            onClick={() => setSelectedNotification(null)}
            className="inline-flex items-center text-xs font-semibold text-primary hover:text-primary/80"
          >
            <ArrowLeft size={14} className="mr-1.5" />
            Notifications
          </button>
                      ) : (
                        <span className="font-semibold text-sm">Notifications</span>
                      )}
                      {selectedNotification ? null : unreadCount > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-medium">
                          {unreadCount} unread
                        </span>
                      )}
                    </div>

                    {selectedNotification ? (
                      <NotificationChat
                        notification={selectedNotification}
                        isRead={notifications.some(n => n.id === selectedNotification.id && n.readBy.includes(user.uid)) || selectedNotification.readBy.includes(user.uid)}
                        onClose={() => setSelectedNotification(null)}
                      />
                    ) : (
                      <NotificationList
                        notifications={notifications}
                        user={user}
                        onSelect={handleNotificationSelect}
                      />
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Quick Profile Pill */}
            <Link href="/profile" className="flex items-center space-x-2.5 pl-2 pr-2 py-1 border-l border-slate-800/80 hover:bg-slate-800/30 rounded-xl">
              <ProfileAvatar user={user} className="w-8 h-8" />
              <span className="hidden sm:inline-block text-xs font-medium text-slate-300">{user.name.split(' ')[0]}</span>
            </Link>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto bg-slate-950 p-4 md:p-6">
          <div className="max-w-7xl mx-auto space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

interface NotificationListProps {
  notifications: Notification[];
  user: User;
  onSelect: (notification: Notification) => void;
}

const NotificationList: React.FC<NotificationListProps> = ({ notifications, user, onSelect }) => {
  return (
    <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/50">
      {notifications.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          No notifications yet.
        </div>
      ) : (
        notifications.map((notif) => {
          const isRead = notif.readBy.includes(user.uid);
          return (
            <button
              key={notif.id}
              type="button"
              onClick={() => onSelect(notif)}
              className={`w-full text-left p-4 hover:bg-slate-800/30 transition-all duration-150 relative focus:outline-none focus:bg-slate-800/40 ${!isRead ? 'bg-cyan-500/[0.02]' : ''}`}
            >
              <div className="flex justify-between items-start gap-3">
                <span className={`text-xs font-semibold ${!isRead ? 'text-cyan-400' : 'text-slate-200'}`}>
                  {notif.title}
                </span>
                {!isRead && (
                  <span className="text-[10px] text-cyan-300 font-semibold whitespace-nowrap">
                    Open chat
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed pr-2">
                {notif.message}
              </p>
              <span className="text-[9px] text-slate-500 block mt-2">
                {new Date(notif.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
              </span>
            </button>
          );
        })
      )}
    </div>
  );
};

interface NotificationChatProps {
  notification: Notification;
  isRead: boolean;
  onClose: () => void;
}

const NotificationChat: React.FC<NotificationChatProps> = ({ notification, isRead, onClose }) => {
  const sentAt = new Date(notification.createdAt).toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
  const roles = notification.targetRoles || [];
  const audience = roles.length > 0
    ? roles.map(role => role.replace('_', ' ')).join(', ')
    : 'All roles';

  return (
    <div className="max-h-[70vh] bg-slate-950/20">
      <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-900/40 flex items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-slate-800/60 text-slate-400 hover:text-cyan-400 hover:bg-slate-800"
        >
          <ArrowLeft size={16} />
        </button>
        <div className="w-9 h-9 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold text-xs shrink-0">
          V
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-100 truncate">{notification.title}</p>
          <span className="text-[10px] text-slate-500">{sentAt}</span>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold text-xs shrink-0">
            D
          </div>
          <div className="max-w-[82%] space-y-2">
            <div className="bg-slate-800/80 border border-slate-700/70 rounded-2xl rounded-tl-sm px-4 py-3">
              <p className="text-sm text-slate-100 leading-relaxed">
                {notification.message}
              </p>
            </div>
            <span className="text-[10px] text-slate-500">
              DTI notification
            </span>
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 space-y-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">
            Message details
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3">
              <p className="text-[10px] text-slate-500 mb-1">Status</p>
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-[10px] font-semibold ${isRead ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                {isRead ? 'Opened' : 'Unopened'}
              </span>
            </div>
            <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3">
              <p className="text-[10px] text-slate-500 mb-1">Audience</p>
              <p className="text-xs text-slate-200 leading-snug">{audience}</p>
            </div>
            <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3 col-span-2">
              <p className="text-[10px] text-slate-500 mb-1">Sent</p>
              <p className="text-xs text-slate-200 leading-snug">{sentAt}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800/80 p-3 bg-slate-900/40">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <MessageCircle size={14} className="text-cyan-400" />
          <span>{isRead ? 'Opened in chat' : 'Click notifications to open chat view'}</span>
        </div>
      </div>
    </div>
  );
};
