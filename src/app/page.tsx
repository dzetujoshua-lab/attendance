'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { useApp } from '@/context/AppContext';
import { useRouter } from 'next/navigation';
import { 
  Mail, Lock, ArrowRight, AlertCircle
} from 'lucide-react';
import { isFirebaseConfigured } from '@/lib/services/data';

export default function LoginPage() {
  const { user, login, isLoading } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hasConfig] = useState(isFirebaseConfigured());

  const redirectUser = useCallback((role: string) => {
    switch (role) {
      case 'admin':
        router.push('/admin');
        break;
      case 'facilitator':
        router.push('/facilitator');
        break;
      case 'kitchen_manager':
        router.push('/kitchen');
        break;
      case 'security_officer':
        router.push('/security');
        break;
    }
  }, [router]);

  useEffect(() => {
    if (user) {
      redirectUser(user.role);
    }
  }, [user, redirectUser]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedUser = await login(email, password);
      redirectUser(loggedUser.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-amber-400 font-medium tracking-wider text-sm">LOADING PLATFORM...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden bg-slate-950">
      <Image
        src="/images/dti-infrastructure.jpg"
        alt=""
        fill
        priority
        className="object-cover"
      />
      <div className="absolute inset-0 bg-slate-950/75 pointer-events-none" />
      <div className="absolute top-0 left-0 w-full h-full opacity-20 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,_transparent_1px),_linear-gradient(90deg,_rgba(255,255,255,0.03)_1px,_transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-amber-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-rose-900/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-md w-full space-y-8 relative z-10">
        <div>
          {/* Logo */}
          <div className="mx-auto h-20 w-20 flex items-center justify-center p-1">
            <Image
              src="/images/dti-logo.png"
              alt="Department of Trade and Industry logo"
              width={225}
              height={225}
              className="h-full w-full object-contain drop-shadow-2xl"
            />
          </div>
          
          <h1 className="mt-6 text-center text-3xl font-extrabold tracking-tight text-white">
            DTI Attendance Platform
          </h1>
          <p className="mt-2 text-center text-sm text-slate-400">
            Attendance & Meal Coordination Hub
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

        {/* Configuration instructions if missing */}
        {!hasConfig && (
          <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/20 text-slate-300 text-xs space-y-2">
            <div className="flex items-center text-rose-400 font-bold">
              <AlertCircle size={16} className="mr-2" />
              Firebase credentials missing
            </div>
            <p className="leading-relaxed text-slate-450">
              Please create a file named <code className="text-amber-400">.env.local</code> in the project root directory and define your Firebase credentials:
            </p>
            <pre className="bg-slate-900/60 p-2.5 rounded-lg text-[10px] text-slate-400 overflow-x-auto">
{`NEXT_PUBLIC_FIREBASE_API_KEY=xxx
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=xxx
NEXT_PUBLIC_FIREBASE_PROJECT_ID=xxx`}
            </pre>
          </div>
        )}

        {/* Login Form */}
        <div className="glass-panel rounded-3xl p-8 border border-stone-800">
          <form className="space-y-6" onSubmit={handleLogin}>
            {error && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-start space-x-2.5">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-stone-500">
                    <Mail size={16} />
                  </span>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter school email"
                    className="block w-full pl-10 pr-4 py-3 bg-stone-900/60 border border-stone-800 hover:border-stone-700 focus:border-amber-500/50 rounded-xl text-sm placeholder-stone-500 text-white focus:outline-none focus:ring-1 focus:ring-amber-500/50 transition-all"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">
                  Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-stone-500">
                    <Lock size={16} />
                  </span>
                  <input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="block w-full pl-10 pr-4 py-3 bg-stone-900/60 border border-stone-800 hover:border-stone-700 focus:border-amber-500/50 rounded-xl text-sm placeholder-stone-500 text-white focus:outline-none focus:ring-1 focus:ring-amber-500/50 transition-all"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !hasConfig}
              className="w-full flex items-center justify-center px-4 py-3 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-semibold rounded-xl text-sm transition-all shadow-md shadow-amber-500/10 cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Authenticating...' : 'Sign In'}
              <ArrowRight size={16} className="ml-2" />
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-stone-500">
          Don&apos;t have an account?{' '}
          <button
            onClick={() => router.push('/signup')}
            className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
          >
            Create Account
          </button>
        </p>

        <p className="text-center text-xs text-stone-500">
          DTI Attendance Coordinator &copy; 2026. All rights reserved.
        </p>
      </div>
    </div>
  );
}
