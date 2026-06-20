'use client';

import React, { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { db } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { getStorageData, MOCK_CLASSES } from '@/lib/services/data';
import { Class } from '@/types';
import {
  AlertCircle, BadgeCheck, CheckCircle2, Image as ImageIcon, Mail, Save, Upload, User as UserIcon
} from 'lucide-react';

interface ClassSummary {
  id: string;
  name: string;
}

const allowedPictureTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const maxPictureSize = 2 * 1024 * 1024;

function ProfilePageContent() {
  const { user, updateUserProfile } = useApp();
  const [name, setName] = useState('');
  const [classId, setClassId] = useState('');
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [profilePicture, setProfilePicture] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    const timeout = window.setTimeout(() => {
      setName(user.name);
      setClassId(user.classId || '');
      setPreviewUrl(user.profilePictureUrl || null);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [user]);

  useEffect(() => {
    let cancelled = false;

    const loadClasses = async () => {
      if (db) {
        try {
          const snap = await getDocs(collection(db, 'classes'));
          const list = snap.docs
            .map((docSnap) => {
              const data = docSnap.data() as Partial<Class>;
              return {
                id: docSnap.id,
                name: data.name || docSnap.id,
                deleted: Boolean(data.deleted),
              };
            })
            .filter((c) => !c.deleted)
            .map((c): ClassSummary => ({ id: c.id, name: c.name }));
          if (!cancelled) setClasses(list);
          return;
        } catch (e) {
          console.warn('Error loading classes:', e);
        }
      }

      if (!cancelled) {
        setClasses(getStorageData<Class[]>('classes', MOCK_CLASSES).filter((c) => !c.deleted).map((c): ClassSummary => ({ id: c.id, name: c.name })));
      }
    };

    void loadClasses();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!user) return null;

  const selectedClass = classes.find((c) => c.id === classId);
  const roleLabel = user.role.replace('_', ' ');

  const handleFileChange = (file: File | undefined) => {
    setError(null);
    setSuccess(null);

    if (!file) return;

    if (!allowedPictureTypes.includes(file.type)) {
      setError('Please upload a JPG, PNG, WebP, or GIF image.');
      return;
    }

    if (file.size > maxPictureSize) {
      setError('Profile picture must be 2 MB or smaller.');
      return;
    }

    setProfilePicture(file);
    setPreviewUrl(URL.createObjectURL(file));
};

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }

    if (user.role === 'facilitator' && !classId) {
      setError('Please select a class.');
      return;
    }

    setSubmitting(true);

    try {
      const updatedUser = await updateUserProfile(
        user.uid,
        {
          name: trimmedName,
          ...(user.role === 'facilitator' ? { classId } : {}),
        },
        profilePicture || undefined,
      );
      setProfilePicture(null);
      setPreviewUrl(updatedUser.profilePictureUrl || null);
      setSuccess('Profile updated successfully.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 slide-in">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-800 pb-5 gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Profile Settings</h1>
            <p className="text-slate-400 text-xs">Edit your display details and upload a profile picture.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
          <div className="glass-panel rounded-3xl border border-slate-800 p-6 space-y-5 h-fit">
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <div className="w-28 h-28 rounded-full border-4 border-slate-800 bg-slate-900 overflow-hidden flex items-center justify-center shadow-xl">
                  {previewUrl ? (
                    <img src={previewUrl} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-4xl font-extrabold text-primary">{user.name.charAt(0)}</span>
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1 w-10 h-10 rounded-full bg-primary border-4 border-slate-950 flex items-center justify-center text-white">
                  <ImageIcon size={18} />
                </div>
              </div>
              <h2 className="mt-4 text-lg font-bold text-white">{user.name}</h2>
              <p className="text-xs text-slate-400">{roleLabel}</p>
            </div>

            <div className="space-y-3 pt-3">
              <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Email</p>
                <p className="text-sm text-slate-200 mt-1 break-all">{user.email}</p>
              </div>
              {user.role === 'facilitator' && (
                <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Assigned Class</p>
                  <p className="text-sm text-slate-200 mt-1">{selectedClass?.name || 'Not assigned'}</p>
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="glass-panel rounded-3xl border border-slate-800 p-6 space-y-6">
            {error && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-start space-x-2.5">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-start space-x-2.5">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label htmlFor="fullname" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Full Name
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                    <UserIcon size={16} />
                  </span>
                  <input
                    id="fullname"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="block w-full pl-10 pr-4 py-3 bg-slate-900/60 border border-slate-800 hover:border-slate-700 focus:border-primary/50 rounded-xl text-sm placeholder-slate-500 text-white focus:outline-none focus:ring-1 focus:ring-primary/50 transition-all"
                    placeholder="Enter your full name"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                    <Mail size={16} />
                  </span>
                  <input
                    id="email"
                    type="email"
                    value={user.email}
                    disabled
                    className="block w-full pl-10 pr-4 py-3 bg-slate-900/40 border border-slate-800 rounded-xl text-sm text-slate-400 cursor-not-allowed focus:outline-none"
                  />
                </div>
              </div>

              {user.role === 'facilitator' && (
                <div className="md:col-span-2">
                  <label htmlFor="classSelect" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Assigned Class
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                      <BadgeCheck size={16} />
                    </span>
                    <select
                      id="classSelect"
                      value={classId}
                      onChange={(e) => setClassId(e.target.value)}
                      className="block w-full pl-10 pr-4 py-3 bg-slate-900/60 border border-slate-800 hover:border-slate-700 focus:border-primary/50 rounded-xl text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
                    >
                      <option value="">-- Select Class --</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Profile Picture</p>
                <p className="text-xs text-slate-500 mt-1">Upload a JPG, PNG, WebP, or GIF image up to 2 MB.</p>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-center">
                <label htmlFor="avatar-file" className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer transition">
                  <Upload size={14} className="mr-2" />
                  Choose Picture
                  <input
                    id="avatar-file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => handleFileChange(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>

                {profilePicture && (
                  <span className="text-xs text-slate-400">
                    {profilePicture.name} · {(profilePicture.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center px-5 py-2.5 bg-primary hover:bg-primary-hover active:bg-secondary text-white font-semibold rounded-xl text-xs transition cursor-pointer disabled:opacity-50"
              >
                <Save size={14} className="mr-2" />
                {submitting ? 'Saving Profile...' : 'Save Profile'}
              </button>
              {profilePicture && (
                <button
                  type="button"
                  onClick={() => {
                    setProfilePicture(null);
                    setPreviewUrl(user.profilePictureUrl || null);
                    setError(null);
                  }}
                  className="inline-flex items-center justify-center px-5 py-2.5 border border-slate-800 hover:bg-slate-800 text-slate-300 font-semibold rounded-xl text-xs transition cursor-pointer"
                >
                  Cancel Picture
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function ProfilePage() {
  return (
    <React.Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-slate-950">
        <div className="text-primary text-xs font-semibold animate-pulse">LOADING PROFILE...</div>
      </div>
    }>
      <ProfilePageContent />
    </React.Suspense>
  );
}
