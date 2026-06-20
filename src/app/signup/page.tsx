'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { useRouter } from 'next/navigation';
import {
  Shield, Mail, Lock, UserPlus, ArrowRight, AlertCircle, Sparkles
} from 'lucide-react';
import { isFirebaseConfigured, getAllUsers, MOCK_CLASSES } from '@/lib/services/data';
import { User } from '@/types';

export default function SignupPage() {
  const { register, isLoading } = useApp();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<User['role']>('facilitator');
  const [classId, setClassId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hasConfig, setHasConfig] = useState(true);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    setHasConfig(isFirebaseConfigured());
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('school_app_classes');
      if (stored) {
        try {
          setClasses(JSON.parse(stored));
        } catch {
          setClasses(MOCK_CLASSES.map(c => ({ id: c.id, name: c.name })));
        }
      } else {
        setClasses(MOCK_CLASSES.map(c => ({ id: c.id, name: c.name })));
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (role === 'facilitator' && !classId) {
      setError('Please select a class for the facilitator.');
      return;
    }

    setSubmitting(true);
    try {
      await register(name, email, password, role, role === 'facilitator' ? classId : undefined);
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950 py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full opacity-35 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,_transparent_1px),_linear-gradient(90deg,_rgba(255,255,255,0.03)_1px,_transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-md w-full space-y-8 relative z-10">
        <div>
          <div className="mx-auto h-12 w-12 rounded-2xl bg-gradient-to-tr from-indigo-500 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            <UserPlus size={24} />
          </div>
          <h1 className="mt-6 text-center text-3xl font-extrabold tracking-tight text-white">
            Create Account
          </h1>
          <p className="mt-2 text-center text-sm text-slate-400">
            School Attendance & Meal Portal
          </p>
          <div className="mt-4 flex justify-center">
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
              hasConfig
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${hasConfig ? 'bg-emerald-500' : 'bg-rose-500'} animate-pulse`}></span>
              {hasConfig ? 'Connected to Firebase' : 'Missing Firebase Config'}
            </span>
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-8 border border-slate-800">
          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-start space-x-2.5">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="fullname" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Full Name</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                  <Shield size={16} />
                </span>
                <input
                  id="fullname"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="block w-full pl-10 pr-4 py-3 bg-slate-900/60 border border-slate-850 hover:border-slate-800 focus:border-cyan-500/50 rounded-xl text-sm placeholder-slate-500 text-white focus:outline-none focus:ring-1 focus:ring-cyan-500/50 transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Email Address</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                  <Mail size={16} />
                </span>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter school email"
                  className="block w-full pl-10 pr-4 py-3 bg-slate-900/60 border border-slate-850 hover:border-slate-800 focus:border-cyan-500/50 rounded-xl text-sm placeholder-slate-500 text-white focus:outline-none focus:ring-1 focus:ring-cyan-500/50 transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Password</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                  <Lock size={16} />
                </span>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a password (min. 6 characters)"
                  className="block w-full pl-10 pr-4 py-3 bg-slate-900/60 border border-slate-850 hover:border-slate-800 focus:border-cyan-500/50 rounded-xl text-sm placeholder-slate-500 text-white focus:outline-none focus:ring-1 focus:ring-cyan-500/50 transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Confirm Password</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                  <Lock size={16} />
                </span>
                <input
                  id="confirmPassword"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="block w-full pl-10 pr-4 py-3 bg-slate-900/60 border border-slate-850 hover:border-slate-800 focus:border-cyan-500/50 rounded-xl text-sm placeholder-slate-500 text-white focus:outline-none focus:ring-1 focus:ring-cyan-500/50 transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="role" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Role</label>
              <select
                id="role"
                value={role}
                onChange={(e) => setRole(e.target.value as User['role'])}
                className="block w-full px-3 py-3 bg-slate-900 border border-slate-850 focus:border-cyan-500/50 rounded-xl text-xs text-white focus:outline-none"
              >
                <option value="admin">Admin</option>
                <option value="facilitator">Facilitator</option>
                <option value="kitchen_manager">Kitchen Manager</option>
                <option value="security_officer">Security Officer</option>
              </select>
            </div>

            {role === 'facilitator' && (
              <div>
                <label htmlFor="classId" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Assign Class</label>
                <select
                  id="classId"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="block w-full px-3 py-3 bg-slate-900 border border-slate-850 focus:border-cyan-500/50 rounded-xl text-xs text-white focus:outline-none"
                >
                  <option value="">-- Select Class --</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !hasConfig}
              className="w-full flex items-center justify-center px-4 py-3 bg-indigo-500 hover:bg-indigo-600 active:bg-indigo-700 text-white font-semibold rounded-xl text-sm transition-all shadow-md shadow-indigo-500/10 cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Creating Account...' : 'Create Account'}
              <ArrowRight size={16} className="ml-2" />
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-500">
          Already have an account?{' '}
          <button
            onClick={() => router.push('/')}
            className="text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
          >
            Sign In
          </button>
        </p>

        <p className="text-center text-xs text-slate-500">
          DTI Attendance Coordinator &copy; 2026. All rights reserved.
        </p>
      </div>
    </div>
  );
}
