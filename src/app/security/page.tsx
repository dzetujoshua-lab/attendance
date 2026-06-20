'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useSearchParams, useRouter } from 'next/navigation';
import { Student, Class, AttendanceSession } from '@/types';
import { db } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { 
  Shield, Calendar, Search, Filter, CheckCircle2, 
  XCircle, AlertCircle, RefreshCw 
} from 'lucide-react';

interface SecurityRecord {
  studentId: string;
  studentName: string;
  className: string;
  status: 'on_campus' | 'off_campus' | 'not_checked_in';
  detailStatus: string;
  checkedAt?: string;
  remarks?: string;
}

function SecurityDashboardContent() {
  const { attendanceSessions, menus, refreshAttendance } = useApp();
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab = searchParams.get('tab') || 'campus';

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Live database states
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [securityData, setSecurityData] = useState<SecurityRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFirestoreData = async () => {
    if (!db) return;
    setLoading(true);
    try {
      const classesSnap = await getDocs(collection(db, 'classes'));
      const studentsSnap = await getDocs(collection(db, 'students'));
      setClasses(classesSnap.docs.map(d => d.data() as Class));
      setStudents(studentsSnap.docs.map(d => d.data() as Student));
    } catch (e) {
      console.error('Error fetching security lists from Firestore:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFirestoreData();
  }, []);

  // Compute security campus sheet on load or when attendance/lists change
  useEffect(() => {
    if (students.length === 0) return;
    
    const todayDate = new Date().toISOString().split('T')[0];
    
    const approvedSheets = attendanceSessions.filter(
      s => s.status === 'approved' && s.date === todayDate
    );

    const list: SecurityRecord[] = students.map(student => {
      const cls = classes.find(c => c.id === student.classId);
      const className = cls ? cls.name : 'Unknown Class';

      let status: SecurityRecord['status'] = 'not_checked_in';
      let detailStatus = 'unverified';
      let checkedAt: string | undefined;
      let remarks: string | undefined;

      const session = approvedSheets.find(s => s.classId === student.classId);
      if (session) {
        const record = session.records.find(r => r.studentId === student.id);
        if (record) {
          remarks = record.remarks;
          checkedAt = session.approvedAt;
          if (record.status === 'present') {
            status = 'on_campus';
            detailStatus = 'present';
          } else if (record.status === 'late') {
            status = 'on_campus';
            detailStatus = 'late';
          } else {
            status = 'off_campus';
            detailStatus = 'absent';
          }
        }
      }

      return {
        studentId: student.id,
        studentName: student.name,
        className,
        status,
        detailStatus,
        checkedAt,
        remarks
      };
    });

    setSecurityData(list);
  }, [students, classes, attendanceSessions]);

  const changeTab = (tabName: string) => {
    router.push(`/security?tab=${tabName}`);
  };

  const handleRefresh = async () => {
    await refreshAttendance();
    await loadFirestoreData();
  };

  const filteredRecords = securityData.filter(record => {
    const matchesSearch = record.studentName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesClass = selectedClass ? record.className === selectedClass : true;
    const matchesStatus = selectedStatus ? record.status === selectedStatus : true;
    return matchesSearch && matchesClass && matchesStatus;
  });

  const onCampusCount = securityData.filter(r => r.status === 'on_campus').length;
  const offCampusCount = securityData.filter(r => r.status === 'off_campus').length;
  const pendingCount = securityData.filter(r => r.status === 'not_checked_in').length;
  const activeMenu = menus.find(m => m.published);

  return (
    <DashboardLayout>
      <div className="space-y-6 slide-in">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-800 pb-5 gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Security Center</h1>
            <p className="text-slate-400 text-xs">Verify students present on school grounds and monitor general notifications.</p>
          </div>

          <div className="flex bg-slate-900/80 p-1 rounded-xl border border-slate-800 overflow-x-auto shrink-0 max-w-full">
            <button
              onClick={() => changeTab('campus')}
              className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'campus' 
                  ? 'bg-cyan-500 text-white' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shield size={14} className="mr-1.5" />
              Campus Monitor
            </button>
            <button
              onClick={() => changeTab('menu')}
              className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'menu' 
                  ? 'bg-cyan-500 text-white' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Calendar size={14} className="mr-1.5" />
              Weekly Menu
            </button>
          </div>
        </div>

        {/* Tab 1: CAMPUS MONITOR */}
        {activeTab === 'campus' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* On Campus */}
              <div className="glass-panel p-5 rounded-2xl border border-emerald-500/10 flex justify-between items-center bg-slate-900/10">
                <div>
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">On Campus</span>
                  <h3 className="text-2xl font-extrabold text-white mt-1">{onCampusCount}</h3>
                  <span className="text-[10px] text-slate-500">Students verified present</span>
                </div>
                <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/10">
                  <CheckCircle2 size={18} />
                </div>
              </div>

              {/* Off Campus */}
              <div className="glass-panel p-5 rounded-2xl border border-rose-500/10 flex justify-between items-center bg-slate-900/10">
                <div>
                  <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest">Absent today</span>
                  <h3 className="text-2xl font-extrabold text-white mt-1">{offCampusCount}</h3>
                  <span className="text-[10px] text-slate-500">Marked absent</span>
                </div>
                <div className="p-2.5 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/10">
                  <XCircle size={18} />
                </div>
              </div>

              {/* Not Checked In */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex justify-between items-center">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pending Verification</span>
                  <h3 className="text-2xl font-extrabold text-white mt-1">{pendingCount}</h3>
                  <span className="text-[10px] text-slate-500">Sheet not approved yet</span>
                </div>
                <div className="p-2.5 bg-slate-900 text-slate-400 rounded-xl border border-slate-850">
                  <AlertCircle size={18} />
                </div>
              </div>

              {/* Sync Actions */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Real-time Feed</span>
                  <button 
                    onClick={handleRefresh}
                    className="p-1 text-cyan-400 hover:text-cyan-300 transition"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal mt-1">
                  Updates trigger when Admin approves attendance sheets.
                </p>
              </div>
            </div>

            {/* Filter controls */}
            <div className="glass-panel p-4 rounded-xl border border-slate-800 flex flex-col sm:flex-row gap-4 items-center justify-between">
              {/* Search */}
              <div className="relative w-full sm:max-w-xs">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                  <Search size={14} />
                </span>
                <input
                  type="text"
                  placeholder="Search students..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="block w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-850 focus:border-cyan-500/50 rounded-xl text-xs text-white focus:outline-none"
                />
              </div>

              {/* Dropdowns */}
              <div className="flex w-full sm:w-auto space-x-2 justify-end">
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="px-3 py-2 bg-slate-900 border border-slate-855 focus:border-cyan-500/50 rounded-xl text-xs text-white focus:outline-none"
                >
                  <option value="">All Classes</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>

                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="px-3 py-2 bg-slate-900 border border-slate-855 focus:border-cyan-500/50 rounded-xl text-xs text-white focus:outline-none"
                >
                  <option value="">All Statuses</option>
                  <option value="on_campus">On Campus</option>
                  <option value="off_campus">Off Campus</option>
                  <option value="not_checked_in">Pending check-in</option>
                </select>
              </div>
            </div>

            {/* Student grid table */}
            <div className="glass-panel p-6 rounded-2xl border border-slate-800">
              {loading ? (
                <div className="text-center p-8 text-xs text-slate-500">Querying Firestore database...</div>
              ) : filteredRecords.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No student records found matching the filters.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-xs text-left divide-y divide-slate-800">
                    <thead className="text-[10px] text-slate-400 uppercase tracking-widest">
                      <tr>
                        <th className="py-3 px-2">Student Name</th>
                        <th className="py-3 px-2">Class</th>
                        <th className="py-3 px-2">Campus Security Status</th>
                        <th className="py-3 px-2">Record Status</th>
                        <th className="py-3 px-2 text-right">Checked Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850">
                      {filteredRecords.map(record => (
                        <tr key={record.studentId} className="hover:bg-slate-900/10">
                          <td className="py-3.5 px-2 font-semibold text-slate-200">{record.studentName}</td>
                          <td className="py-3.5 px-2 text-slate-400">{record.className}</td>
                          <td className="py-3.5 px-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                              record.status === 'on_campus' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15' :
                              record.status === 'off_campus' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/15' :
                              'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                                record.status === 'on_campus' ? 'bg-emerald-400 animate-pulse' :
                                record.status === 'off_campus' ? 'bg-rose-500' :
                                'bg-slate-500'
                              }`} />
                              {record.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3.5 px-2 font-medium capitalize text-slate-450">{record.detailStatus}</td>
                          <td className="py-3.5 px-2 text-right text-slate-500">
                            {record.checkedAt 
                              ? new Date(record.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                              : '--:--'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: MENU VIEW */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-200 flex items-center">
              <Calendar size={18} className="mr-2 text-cyan-400" />
              Cafeteria Weekly Menu
            </h2>

            {!activeMenu ? (
              <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800">
                <Calendar size={40} className="mx-auto text-slate-600 mb-3" />
                <p className="text-sm font-semibold text-slate-400">No menu published yet</p>
                <p className="text-xs text-slate-550 mt-1">The Kitchen Manager will publish the menu soon.</p>
              </div>
            ) : (
              <div>
                <div className="mb-4 p-4 bg-cyan-500/5 border border-cyan-500/10 rounded-xl flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-400">Week Starting: {activeMenu.weekStartingDate}</span>
                  <span className="text-[10px] text-slate-500">Published: {new Date(activeMenu.publishedAt || '').toLocaleDateString()}</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  {(Object.keys(activeMenu.days) as Array<keyof typeof activeMenu.days>).map((day) => (
                    <div key={day} className="glass-panel rounded-xl border border-slate-800 p-4 space-y-3 bg-slate-900/10">
                      <h3 className="font-bold text-sm text-cyan-400 border-b border-slate-800 pb-1">{day}</h3>
                      <div className="space-y-3 divide-y divide-slate-850">
                        {activeMenu.days[day].map((item, idx) => (
                          <div key={idx} className={`pt-2 ${idx === 0 ? 'pt-0' : ''}`}>
                            <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">{item.mealType}</span>
                            <p className="text-xs text-slate-350 leading-relaxed mt-0.5">{item.description}</p>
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

export default function SecurityDashboard() {
  return (
    <React.Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-slate-950">
        <div className="text-cyan-400 text-xs font-semibold animate-pulse">LOADING SECURITY PANEL...</div>
      </div>
    }>
      <SecurityDashboardContent />
    </React.Suspense>
  );
}
