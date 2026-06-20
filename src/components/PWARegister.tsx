'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export default function PWARegister() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // 1. Register the Service Worker
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
          console.log('[PWA] Service Worker registered scope:', registration.scope);
        })
        .catch((error) => {
          console.error('[PWA] Service Worker registration failed:', error);
        });
    }

    // 2. Handle standard beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault();
      
      // Cast the event to the custom interface
      const installPromptEvent = e as BeforeInstallPromptEvent;
      
      // Store the event so we can trigger the prompt later
      setDeferredPrompt(installPromptEvent);

      // Check if user dismissed the prompt recently (within last 3 days)
      const lastDismissed = localStorage.getItem('pwa-prompt-dismissed');
      const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;

      if (!lastDismissed || parseInt(lastDismissed, 10) < threeDaysAgo) {
        setShowBanner(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // 3. Listen for successful app installation
    const handleAppInstalled = () => {
      console.log('[PWA] App successfully installed');
      setShowBanner(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    // Show the browser's install dialog
    await deferredPrompt.prompt();

    // Wait for the user to respond to the prompt
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`[PWA] Install choice outcome: ${outcome}`);

    // Clean up the prompt event
    setDeferredPrompt(null);
    setShowBanner(false);
  };

  const handleDismiss = () => {
    setShowBanner(false);
    // Remember dismissal for 3 days
    localStorage.setItem('pwa-prompt-dismissed', Date.now().toString());
  };

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full mx-auto sm:mx-0 p-1 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-500 shadow-[0_0_30px_rgba(6,182,212,0.25)] slide-in">
      <div className="bg-slate-900/95 backdrop-blur-md rounded-[14px] p-4 flex flex-col space-y-3 relative overflow-hidden">
        {/* Futuristic Grid Line Decor */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,_transparent_1px),_linear-gradient(90deg,_rgba(255,255,255,0.015)_1px,_transparent_1px)] bg-[size:16px_16px] pointer-events-none" />
        
        {/* Banner Header */}
        <div className="flex items-start justify-between relative z-10">
          <div className="flex space-x-3">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shrink-0">
              <Download size={20} className="animate-bounce" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white tracking-wide">
                Install DTI Attendance
              </h4>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Add to your home screen or desktop for offline attendance tracking & instant launch.
              </p>
            </div>
          </div>
          <button 
            onClick={handleDismiss}
            className="text-slate-500 hover:text-slate-300 transition-colors p-1 hover:bg-slate-800/50 rounded-lg cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2 relative z-10 pt-1">
          <button
            onClick={handleInstall}
            className="flex-1 py-2 px-3 bg-cyan-500 hover:bg-cyan-600 active:bg-cyan-700 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md shadow-cyan-500/10 flex items-center justify-center space-x-1.5 cursor-pointer"
          >
            Install Web App
          </button>
          <button
            onClick={handleDismiss}
            className="py-2 px-3 border border-slate-800 hover:border-slate-700 hover:bg-slate-850 text-slate-400 font-semibold rounded-xl text-xs transition-all cursor-pointer"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}
