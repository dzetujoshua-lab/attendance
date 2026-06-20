'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useSearchParams, useRouter } from 'next/navigation';
import { saveMenu } from '@/lib/services/menu';
import { Menu, MenuItem } from '@/types';
import { 
  ChefHat, Calendar, ClipboardCheck, Users, 
  Save, Sparkles, Send, CheckCircle2, FileEdit 
} from 'lucide-react';
import confetti from 'canvas-confetti';

function KitchenDashboardContent() {
  const { attendanceSessions, menus, refreshMenus } = useApp();
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab = searchParams.get('tab') || 'aggregates';

  // State for menu editor
  const [menuId, setMenuId] = useState('week-2026-W25');
  const [weekStartingDate, setWeekStartingDate] = useState('2026-06-22');
  const [days, setDays] = useState<Menu['days']>({
    Monday: [
      { mealType: 'Breakfast', description: '' },
      { mealType: 'Lunch', description: '' },
      { mealType: 'Snacks', description: '' },
    ],
    Tuesday: [
      { mealType: 'Breakfast', description: '' },
      { mealType: 'Lunch', description: '' },
      { mealType: 'Snacks', description: '' },
    ],
    Wednesday: [
      { mealType: 'Breakfast', description: '' },
      { mealType: 'Lunch', description: '' },
      { mealType: 'Snacks', description: '' },
    ],
    Thursday: [
      { mealType: 'Breakfast', description: '' },
      { mealType: 'Lunch', description: '' },
      { mealType: 'Snacks', description: '' },
    ],
    Friday: [
      { mealType: 'Breakfast', description: '' },
      { mealType: 'Lunch', description: '' },
      { mealType: 'Snacks', description: '' },
    ],
  });

  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Load existing menu to edit if it exists
  useEffect(() => {
    const existing = menus.find(m => m.id === menuId);
    if (existing) {
      setWeekStartingDate(existing.weekStartingDate);
      setDays(JSON.parse(JSON.stringify(existing.days)));
    }
  }, [menus, menuId]);

  const changeTab = (tabName: string) => {
    router.push(`/kitchen?tab=${tabName}`);
  };

  const handleMealChange = (
    day: keyof Menu['days'], 
    mealIndex: number, 
    description: string
  ) => {
    setDays(prev => {
      const copy = { ...prev };
      copy[day][mealIndex] = {
        ...copy[day][mealIndex],
        description
      };
      return copy;
    });
  };

  const handleSaveMenu = async (publish: boolean) => {
    setSaveSuccess(null);
    const newMenu: Menu = {
      id: menuId,
      weekStartingDate,
      published: publish,
      publishedAt: publish ? new Date().toISOString() : undefined,
      days
    };

    try {
      await saveMenu(newMenu);
      await refreshMenus();
      setSaveSuccess(publish ? 'Menu successfully published to all dashboards!' : 'Menu saved as draft.');
      
      if (publish) {
        confetti({
          particleCount: 100,
          spread: 80,
          colors: ['#06b6d4', '#10b981', '#ffffff']
        });
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Get current date string for checking attendance
  const todayDate = new Date().toISOString().split('T')[0];

  // Filter approved attendance sheets for today
  const approvedSessionsToday = attendanceSessions.filter(
    s => s.status === 'approved' && s.date === todayDate
  );

  // Calculate Aggregates
  const totalPresentToday = approvedSessionsToday.reduce((sum, s) => sum + s.totalPresent, 0);
  const totalLateToday = approvedSessionsToday.reduce((sum, s) => sum + s.totalLate, 0);
  const totalCountedStudents = approvedSessionsToday.reduce((sum, s) => sum + s.records.length, 0);

  return (
    <DashboardLayout>
      <div className="space-y-6 slide-in">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-800 pb-5 gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Kitchen Manager</h1>
            <p className="text-slate-400 text-xs">Verify meal sizing demands based on daily attendance and coordinate the weekly menu.</p>
          </div>

          {/* Quick tab controls */}
          <div className="flex bg-slate-900/80 p-1 rounded-xl border border-slate-800 overflow-x-auto shrink-0 max-w-full">
            <button
              onClick={() => changeTab('aggregates')}
              className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'aggregates' 
                  ? 'bg-cyan-500 text-white' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ChefHat size={14} className="mr-1.5" />
              Meal Aggregates
              {approvedSessionsToday.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                  {approvedSessionsToday.length} Active
                </span>
              )}
            </button>
            <button
              onClick={() => changeTab('menu')}
              className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'menu' 
                  ? 'bg-cyan-500 text-white' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Calendar size={14} className="mr-1.5" />
              Manage Menu
            </button>
          </div>
        </div>

        {/* Tab 1: MEAL AGGREGATES */}
        {activeTab === 'aggregates' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Aggregated Headcount Card */}
              <div className="glass-panel p-6 rounded-3xl border border-cyan-500/20 relative overflow-hidden bg-gradient-to-br from-cyan-950/15 via-slate-900/40 to-slate-950/80 shadow-cyan-500/5 shadow-lg">
                <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-xl pointer-events-none" />
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest">Calculated Meal Demands</span>
                    <h3 className="text-4xl font-extrabold text-white mt-2">{totalPresentToday + totalLateToday}</h3>
                    <p className="text-xs text-slate-400 mt-2">Active students present on campus today ({todayDate})</p>
                  </div>
                  <div className="p-3 bg-cyan-500/10 text-cyan-400 rounded-2xl border border-cyan-500/10">
                    <Users size={24} />
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-center space-x-2 text-[10px] text-slate-500">
                  <span>Counted from {approvedSessionsToday.length} approved classes</span>
                </div>
              </div>

              {/* Attendance Sheets counts */}
              <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-2">
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Attendance Status</span>
                <div className="flex justify-between items-center pt-2">
                  <span className="text-xs text-slate-400">Total Checked Students</span>
                  <span className="text-sm font-bold text-slate-200">{totalCountedStudents}</span>
                </div>
                <div className="flex justify-between items-center border-t border-slate-800/50 pt-2">
                  <span className="text-xs text-slate-400">Marked Late (Meal Required)</span>
                  <span className="text-sm font-bold text-amber-400">{totalLateToday}</span>
                </div>
                <div className="flex justify-between items-center border-t border-slate-800/50 pt-2">
                  <span className="text-xs text-slate-400">Marked Absent (No Meal)</span>
                  <span className="text-sm font-bold text-rose-400">{totalCountedStudents - totalPresentToday - totalLateToday}</span>
                </div>
              </div>

              {/* Kitchen Tip Card */}
              <div className="glass-panel p-6 rounded-3xl border border-slate-800 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Kitchen Operations Tip</span>
                  <p className="text-xs text-slate-400 leading-relaxed mt-2.5">
                    This headcount is derived in real-time from sheets approved by the Administrator. Prep ingredients accordingly to minimize food waste.
                  </p>
                </div>
                <span className="text-[10px] text-emerald-400 flex items-center mt-4">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse mr-2" />
                  Aggregates synchronized
                </span>
              </div>
            </div>

            {/* Attendance Sources list */}
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
              <h3 className="text-base font-bold text-slate-200">Active Sheets Breakdown</h3>
              
              {approvedSessionsToday.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 border border-slate-850 rounded-xl">
                  No approved attendance sheets found for today ({todayDate}).
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {approvedSessionsToday.map(session => (
                    <div key={session.id} className="p-4 bg-slate-900/40 border border-slate-850 rounded-xl flex justify-between items-center">
                      <div>
                        <span className="font-semibold text-xs text-slate-200">{session.className}</span>
                        <p className="text-[10px] text-slate-500 mt-0.5">Approved at {session.approvedAt ? new Date(session.approvedAt).toLocaleTimeString() : 'N/A'}</p>
                      </div>
                      
                      <span className="text-xs font-bold text-emerald-400 bg-emerald-500/5 px-2.5 py-1 rounded-lg border border-emerald-500/10">
                        Present: {session.totalPresent + session.totalLate} / {session.records.length}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: MANAGE MENU */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4 gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-200 flex items-center">
                    <FileEdit size={18} className="mr-2 text-cyan-400" />
                    Weekly Menu Planner
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">Design the weekly cafeteria menu and publish it to students, facilitators, and security.</p>
                </div>
                
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-slate-400 whitespace-nowrap">Week Starting:</span>
                  <input
                    type="date"
                    value={weekStartingDate}
                    onChange={(e) => setWeekStartingDate(e.target.value)}
                    className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                  />
                </div>
              </div>

              {saveSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center space-x-2">
                  <CheckCircle2 size={16} />
                  <span>{saveSuccess}</span>
                </div>
              )}

              {/* Menu Grid Editor */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {(Object.keys(days) as Array<keyof typeof days>).map((day) => (
                  <div key={day} className="p-4 bg-slate-900/20 border border-slate-800/80 rounded-xl space-y-4">
                    <span className="font-bold text-xs text-cyan-400 border-b border-slate-800 pb-1.5 block">{day}</span>
                    
                    {days[day].map((item, idx) => (
                      <div key={idx} className="space-y-1">
                        <label className="block text-[9px] font-bold text-indigo-400 uppercase tracking-wider">{item.mealType}</label>
                        <textarea
                          rows={3}
                          value={item.description}
                          onChange={(e) => handleMealChange(day, idx, e.target.value)}
                          placeholder={`Enter ${item.mealType.toLowerCase()}...`}
                          className="w-full px-2 py-1.5 bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-cyan-500/50 rounded-lg text-xs text-slate-200 placeholder-slate-600 focus:outline-none transition"
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex justify-end space-x-2 border-t border-slate-800 pt-5">
                <button
                  type="button"
                  onClick={() => handleSaveMenu(false)}
                  className="flex items-center px-4 py-2.5 border border-slate-800 hover:bg-slate-900 text-slate-400 font-semibold rounded-xl text-xs transition cursor-pointer"
                >
                  <Save size={14} className="mr-1.5" />
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveMenu(true)}
                  className="flex items-center px-5 py-2.5 bg-cyan-500 hover:bg-cyan-600 text-white font-semibold rounded-xl text-xs transition shadow-md shadow-cyan-500/10 cursor-pointer"
                >
                  <Send size={14} className="mr-1.5" />
                  Publish Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function KitchenDashboard() {
  return (
    <React.Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-slate-950">
        <div className="text-cyan-400 text-xs font-semibold animate-pulse">LOADING KITCHEN PANEL...</div>
      </div>
    }>
      <KitchenDashboardContent />
    </React.Suspense>
  );
}
