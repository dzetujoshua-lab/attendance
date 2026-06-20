'use client';

import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useSearchParams, useRouter } from 'next/navigation';
import { submitAttendance } from '@/lib/services/attendance';
import { AttendanceSession, AttendanceRecord } from '@/types';
import { 
  BookOpen, Calendar, CheckSquare, ClipboardCheck, 
  Clock, AlertCircle, Send, CheckCircle2, ChevronRight, X 
} from 'lucide-react';

function FacilitatorDashboardContent() {
  const { user, attendanceSessions, menus, refreshAttendance } = useApp();
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab = searchParams.get('tab') || 'sheets';

  const [activeSession, setActiveSession] = useState<AttendanceSession | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (!user) return null;

  const changeTab = (tabName: string) => {
    router.push(`/facilitator?tab=${tabName}`);
  };

  const mySessions = attendanceSessions.filter(s => s.facilitatorId === user.uid || s.status === 'published');
  const pendingSessions = mySessions.filter(s => s.status === 'assigned' || s.status === 'published');
  const finishedSessions = mySessions.filter(s => s.status !== 'assigned' && s.status !== 'published');

  const openAttendanceForm = (session: AttendanceSession) => {
    setActiveSession(session);
    setRecords(session.records.map(r => ({ ...r })));
    setSubmitError(null);
  };

  const closeAttendanceForm = () => {
    setActiveSession(null);
    setRecords([]);
  };

  const handleStatusChange = (studentId: string, status: 'present' | 'absent' | 'late') => {
    setRecords(prev =>
      prev.map(r => (r.studentId === studentId ? { ...r, status } : r))
    );
  };

  const handleMealPreferenceChange = (studentId: string, mealPreference: 'pepper_free' | 'alternative') => {
    setRecords(prev =>
      prev.map(r => (r.studentId === studentId ? { ...r, mealPreference } : r))
    );
  };

  const handleRemarkChange = (studentId: string, remarks: string) => {
    setRecords(prev =>
      prev.map(r => (r.studentId === studentId ? { ...r, remarks } : r))
    );
  };

  const handleAllStatusChange = (status: 'present' | 'absent' | 'late') => {
    setRecords(prev => prev.map(r => ({ ...r, status })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      await submitAttendance(activeSession.id, records);
      await refreshAttendance();
      closeAttendanceForm();
    } catch (err: any) {
      setSubmitError(err.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeMenu = menus.find(m => m.published);

  return (
    <DashboardLayout>
      <div className="space-y-6 slide-in">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-stone-800 pb-5 gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Facilitator Dashboard</h1>
            <p className="text-stone-400 text-xs">Fill out daily class attendance and submit logs back to administration.</p>
          </div>

          {/* Quick tab controls */}
          <div className="flex bg-stone-900/80 p-1 rounded-xl border border-stone-800 overflow-x-auto shrink-0 max-w-full">
<button
               onClick={() => changeTab('sheets')}
               className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                 activeTab === 'sheets' 
                   ? 'bg-primary text-white' 
                   : 'text-stone-400 hover:text-stone-200'
               }`}
             >
               <ClipboardCheck size={14} className="mr-1.5" />
               Attendance Sheets
               {pendingSessions.length > 0 && (
                 <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold border border-primary/30">
                   {pendingSessions.length}
                 </span>
               )}
             </button>
             <button
               onClick={() => changeTab('menu')}
               className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                 activeTab === 'menu' 
                   ? 'bg-primary text-white' 
                   : 'text-stone-400 hover:text-stone-200'
               }`}
             >
               <Calendar size={14} className="mr-1.5" />
               Weekly Menu
             </button>
          </div>
        </div>

        {/* Tab 1: ATTENDANCE SHEETS */}
        {activeTab === 'sheets' && (
          <div className="space-y-8">
            {/* Active / Assigned Sessions */}
            <div className="space-y-4">
<h2 className="text-lg font-bold text-stone-200 flex items-center">
                      <Clock size={18} className="mr-2 text-primary animate-pulse" />
                      Available sheets ({pendingSessions.length})
                    </h2>

              {pendingSessions.length === 0 ? (
                <div className="glass-panel p-10 text-center rounded-2xl border border-stone-800">
                  <CheckCircle2 size={36} className="mx-auto text-stone-500 mb-2.5" />
                  <p className="text-sm font-semibold text-stone-400">All caught up!</p>
                  <p className="text-xs text-stone-500 mt-1">No attendance sheets currently available.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pendingSessions.map(session => (
<div key={session.id} className="glass-panel rounded-2xl border border-stone-800 p-5 flex justify-between items-center hover:border-primary/40 transition duration-200"
                       >
                      <div>
<span className={`text-[10px] font-bold uppercase tracking-widest ${
                           session.status === 'published' ? 'text-secondary' : 'text-primary'
                         }`}>
                           {session.status === 'published' ? 'Published' : 'Assigned'}
                         </span>
                         <h3 className="font-bold text-stone-200 text-base mt-1">{session.className}</h3>
                         <p className="text-xs text-stone-500 mt-0.5">Date: {session.date}</p>
                         {session.status === 'published' && (
                           <p className="text-[10px] text-secondary mt-1">Available for any facilitator</p>
                         )}
                      </div>
                      
<button
                          onClick={() => openAttendanceForm(session)}
                          className="flex items-center px-3.5 py-2 bg-primary hover:bg-primary-hover active:bg-secondary text-white font-semibold rounded-xl text-xs transition cursor-pointer"
                        >
                          Take Attendance
                          <ChevronRight size={14} className="ml-1" />
                        </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Attendance Session Take Form Modal */}
            {activeSession && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div className="fixed inset-0 bg-stone-950/80 backdrop-blur-md" onClick={closeAttendanceForm} />
                <div className="relative glass-panel rounded-3xl border border-stone-800 max-w-3xl w-full max-h-[85vh] flex flex-col z-10 shadow-2xl overflow-hidden slide-in">
                   
                  {/* Header */}
                  <div className="px-6 py-4 border-b border-stone-800 flex items-center justify-between bg-stone-900/30">
                    <div>
                      <h3 className="font-bold text-base text-stone-200">Take Attendance: {activeSession.className}</h3>
                      <p className="text-[10px] text-stone-500 mt-0.5">Date: {activeSession.date} | Class Size: {records.length}</p>
                    </div>
                    <button 
                      onClick={closeAttendanceForm} 
                      className="p-1.5 rounded-lg hover:bg-stone-800 text-stone-400"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {/* Bulk toggle */}
                  <div className="px-6 py-3 border-b border-stone-800 bg-stone-950/20 flex items-center justify-between text-xs">
                    <span className="text-stone-400 font-semibold uppercase tracking-wider text-[10px]">Quick Bulk Mark:</span>
                    <div className="flex space-x-1.5">
<button
                          type="button"
                          onClick={() => handleAllStatusChange('present')}
                          className="px-2.5 py-1 rounded bg-success/10 hover:bg-success/20 text-success border border-success/15 font-semibold text-[10px]"
                        >
                          All Present
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAllStatusChange('absent')}
                          className="px-2.5 py-1 rounded bg-secondary/10 hover:bg-secondary/20 text-secondary border border-secondary/15 font-semibold text-[10px]"
                        >
                          All Absent
                        </button>
                    </div>
                  </div>

                  {/* Form fields */}
                  <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 divide-y divide-stone-850">
                    {submitError && (
                      <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
                        <AlertCircle size={16} />
                        <span>{submitError}</span>
                      </div>
                    )}

                    {records.map((record, index) => (
                      <div key={record.studentId} className={`flex flex-col gap-3 py-4 ${index === 0 ? 'pt-0' : ''}`}>
                        <span className="font-semibold text-sm text-stone-200 shrink-0">{record.studentName}</span>
                        
                        <div className="flex flex-wrap gap-3 items-center">
                          {/* Radio pill options */}
                          <div className="flex bg-stone-900 rounded-lg p-0.5 border border-stone-800">
                            <button
                            type="button"
                            onClick={() => handleStatusChange(record.studentId, 'present')}
                            className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase transition ${
                              record.status === 'present'
                                ? 'bg-success text-white shadow-md'
                                : 'text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            Present
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(record.studentId, 'absent')}
                            className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase transition ${
                              record.status === 'absent'
                                ? 'bg-secondary text-white shadow-md'
                                : 'text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            Absent
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(record.studentId, 'late')}
                            className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase transition ${
                              record.status === 'late'
                                ? 'bg-primary text-white shadow-md'
                                : 'text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            Late
                          </button>
                          </div>

                          {/* Meal Preference */}
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider">Meal:</span>
                            <button
                            type="button"
                            onClick={() => handleMealPreferenceChange(record.studentId, 'pepper_free')}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase transition ${
                              record.mealPreference === 'pepper_free'
                                ? 'bg-primary text-white shadow-md'
                                : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            Pepper Free
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMealPreferenceChange(record.studentId, 'alternative')}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase transition ${
                              record.mealPreference === 'alternative'
                                ? 'bg-secondary text-white shadow-md'
                                : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            Alternative
                          </button>
                          </div>

                          {/* Remarks */}
<input
                            type="text"
                            placeholder="Add remark..."
                            value={record.remarks || ''}
                            onChange={(e) => handleRemarkChange(record.studentId, e.target.value)}
                            className="px-2.5 py-1.5 bg-stone-900 border border-stone-800 focus:border-primary/50 rounded-lg text-xs text-white max-w-[130px]"
                          />
                        </div>
                      </div>
                    ))}
                  </form>

                  {/* Actions Footer */}
                  <div className="px-6 py-4 border-t border-stone-800 bg-stone-900/30 flex justify-end space-x-2">
                    <button
                      type="button"
                      onClick={closeAttendanceForm}
                      className="px-4 py-2 border border-stone-800 hover:bg-stone-800 text-stone-400 font-semibold rounded-xl text-xs transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="flex items-center px-5 py-2 bg-primary hover:bg-primary-hover text-white font-semibold rounded-xl text-xs transition cursor-pointer disabled:opacity-50"
                    >
                      <Send size={14} className="mr-1.5" />
                      {submitting ? 'Submitting...' : 'Submit to Admin'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Historical logs */}
            <div className="space-y-4">
<h2 className="text-lg font-bold text-stone-200 flex items-center">
                  <CheckSquare size={18} className="mr-2 text-primary" />
                  Submitted sheets
                </h2>
              {finishedSessions.length === 0 ? (
                <div className="text-center p-8 text-xs text-stone-500 border border-dashed border-stone-750 rounded-xl">
                  No submitted sheets found.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {finishedSessions.map(session => (
                    <div key={session.id} className="glass-panel p-5 rounded-2xl border border-stone-800 space-y-3">
                      <div className="flex justify-between items-start border-b border-stone-800/80 pb-2">
                        <div>
                          <h3 className="font-bold text-stone-250 text-sm">{session.className}</h3>
                          <span className="text-[10px] text-stone-500">Date: {session.date}</span>
                        </div>
<span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                           session.status === 'approved' 
                             ? 'bg-success/10 text-success border border-success/20' 
                             : 'bg-secondary/10 text-secondary border border-secondary/20'
                         }`}>
                           {session.status}
                         </span>
                      </div>
                      
                      <div className="flex justify-between text-xs text-stone-400">
                        <span>P: {session.totalPresent}</span>
                        <span>A: {session.totalAbsent}</span>
                        <span>L: {session.totalLate}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: MENU VIEW */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-stone-200 flex items-center">
              <Calendar size={18} className="mr-2 text-amber-400" />
              Cafeteria Weekly Menu
            </h2>

            {!activeMenu ? (
              <div className="glass-panel p-12 text-center rounded-2xl border border-stone-800">
                <Calendar size={40} className="mx-auto text-stone-600 mb-3" />
                <p className="text-sm font-semibold text-stone-400">No menu published yet</p>
                <p className="text-xs text-stone-500 mt-1">The Kitchen Manager will publish the menu soon.</p>
              </div>
            ) : (
              <div>
<div className="mb-4 p-4 bg-primary/5 border border-primary/10 rounded-xl flex items-center justify-between">
                    <span className="text-xs font-semibold text-primary">Week Starting: {activeMenu.weekStartingDate}</span>
                    <span className="text-[10px] text-stone-500">Published: {new Date(activeMenu.publishedAt || '').toLocaleDateString()}</span>
                  </div>
                 
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    {(Object.keys(activeMenu.days) as Array<keyof typeof activeMenu.days>).map((day) => (
                      <div key={day} className="glass-panel rounded-xl border border-slate-800 p-4 space-y-3 bg-slate-900/10">
                        <h3 className="font-bold text-sm text-primary border-b border-slate-800 pb-1">{day}</h3>
                        <div className="space-y-3 divide-y divide-slate-850">
                          {activeMenu.days[day].map((item, idx) => (
                            <div key={idx} className={`pt-2 ${idx === 0 ? 'pt-0' : ''}`}>
                              <span className="text-[10px] font-bold text-secondary uppercase tracking-widest">{item.mealType}</span>
                              <p className="text-xs text-stone-350 leading-relaxed mt-0.5">{item.description}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function FacilitatorDashboard() {
  return (
    <React.Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-slate-950">
        <div className="text-primary text-xs font-semibold animate-pulse">LOADING FACILITATOR DASHBOARD...</div>
      </div>
    }>
      <FacilitatorDashboardContent />
    </React.Suspense>
  );
}
