'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '@/context/AppContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useSearchParams, useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, doc, updateDoc, setDoc } from 'firebase/firestore';
import { 
  Shield, CheckSquare, ClipboardList, Users, BookOpen, Calendar, 
  ArrowRight, AlertCircle, Sparkles, CheckCircle2, Search, X
} from 'lucide-react';
import { getAllUsers, MOCK_CLASSES, MOCK_STUDENTS, getStorageData, setStorageData } from '@/lib/services/data';
import { 
  getAttendanceSessions, approveAttendance, createAttendanceSession, publishClassForAttendance 
} from '@/lib/services/attendance';
import { User, Class, Student, AttendanceSession } from '@/types';

function AdminDashboardContent() {
  const { user, attendanceSessions, menus, refreshAttendance, refreshMenus } = useApp();
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab = searchParams.get('tab') || 'dashboard';

  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('');

  const [classRows, setClassRows] = useState<{ id: string; name: string; facilitator: string }[]>([
    { id: '1', name: '', facilitator: '' }
  ]);
  const [studentRows, setStudentRows] = useState<{ id: string; studentId: string; classId: string; name: string; email: string; gender: string }[]>([
    { id: '1', studentId: '', classId: '', name: '', email: '', gender: '' }
  ]);
  const [bulkSaveMsg, setBulkSaveMsg] = useState<string | null>(null);

  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewStatus, setReviewStatus] = useState('');
  const [reviewingSession, setReviewingSession] = useState<AttendanceSession | null>(null);
  const [approvingSessionId, setApprovingSessionId] = useState<string | null>(null);

  const [dispatchDate, setDispatchDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [dispatchSuccess, setDispatchSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let users = await getAllUsers();
      if (users.length === 0) {
        users = getStorageData<User[]>('users', []);
      }
      setAllUsers(users.filter(u => u.role !== 'admin'));

      let studentList: Student[] = [];
      let classList: Class[] = [];
      let sessionList = await getAttendanceSessions();

      if (db) {
        try {
          const classSnap = await getDocs(collection(db, 'classes'));
          classList = classSnap.docs.map(d => d.data() as Class);
        } catch (e) {
          console.warn('Error fetching classes:', e);
          classList = MOCK_CLASSES;
        }
        try {
          const studentSnap = await getDocs(collection(db, 'students'));
          studentList = studentSnap.docs.map(d => d.data() as Student);
        } catch (e) {
          console.warn('Error fetching students:', e);
          studentList = MOCK_STUDENTS;
        }
      } else {
        classList = getStorageData<Class[]>('classes', MOCK_CLASSES);
        studentList = getStorageData<Student[]>('students', MOCK_STUDENTS);
      }

      setStudents(studentList);
      setClasses(classList);

      if (sessionList.length === 0 && !db) {
        sessionList = getStorageData<AttendanceSession[]>('attendance_sessions', []);
      }
      await refreshAttendance();
      await refreshMenus();
    } catch (e) {
      console.error('Error loading admin data:', e);
    } finally {
      setLoading(false);
    }
  }, [refreshAttendance, refreshMenus]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadData();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [loadData]);

  const changeTab = (tabName: string) => {
    router.push(`/admin?tab=${tabName}`);
  };

  const getErrorMessage = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;

  const handleApprove = async (sessionId: string) => {
    try {
      setApprovingSessionId(sessionId);
      await approveAttendance(sessionId);
      await refreshAttendance();
      setReviewingSession(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to approve attendance.');
    } finally {
      setApprovingSessionId(null);
    }
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setDispatchError(null);
    setDispatchSuccess(null);
    if (!selectedClassId || !dispatchDate) {
      setDispatchError('Please select a class and date.');
      return;
    }
    try {
      const session = await createAttendanceSession(selectedClassId, dispatchDate);
      setDispatchSuccess(`Attendance sheet created for ${session.className} on ${session.date}`);
      setSelectedClassId('');
      await refreshAttendance();
    } catch (err) {
      setDispatchError(getErrorMessage(err, 'Failed to create attendance sheet.'));
    }
  };

  const handlePublishClass = async (classId: string) => {
    try {
      await publishClassForAttendance(classId, dispatchDate);
      await refreshAttendance();
      alert('Class published successfully! All facilitators can now take attendance.');
    } catch (err) {
      alert(getErrorMessage(err, 'Failed to publish class.'));
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!confirm('Delete this student?')) return;
    if (db) {
      await updateDoc(doc(db, 'students', studentId), { deleted: true });
    }
    setStudents(prev => prev.filter(s => s.id !== studentId));
  };

  const handleDeleteClass = async (classId: string) => {
    if (!confirm('Delete this class? All students in this class will lose their class assignment.')) return;
    if (db) {
      await updateDoc(doc(db, 'classes', classId), { deleted: true });
    }
    setClasses(prev => prev.filter(c => c.id !== classId));
  };

  const addClassRow = () => {
    setClassRows(prev => [...prev, { id: Date.now().toString(), name: '', facilitator: '' }]);
  };

  const addStudentRow = () => {
    setStudentRows(prev => [...prev, { id: Date.now().toString(), studentId: '', classId: '', name: '', email: '', gender: '' }]);
  };

  const updateClassRow = (id: string, field: 'name' | 'facilitator', value: string) => {
    setClassRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const updateStudentRow = (id: string, field: 'studentId' | 'name' | 'classId' | 'email' | 'gender', value: string) => {
    setStudentRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const removeClassRow = (id: string) => {
    setClassRows(prev => prev.filter(r => r.id !== id));
  };

  const removeStudentRow = (id: string) => {
    setStudentRows(prev => prev.filter(r => r.id !== id));
  };

  const handleBulkSaveClasses = async () => {
    setBulkSaveMsg(null);
    const valid = classRows.filter(r => r.name.trim() && r.facilitator.trim());
    if (valid.length === 0) {
      setBulkSaveMsg('Please fill in at least one complete class row.');
      return;
    }
    try {
      const newClasses: Class[] = valid.map(r => ({
        id: 'class-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        name: r.name.trim(),
        facilitatorId: 'fac-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        facilitatorName: r.facilitator.trim(),
      }));
      if (db) {
        for (const c of newClasses) {
          await setDoc(doc(db, 'classes', c.id), c);
        }
      } else {
        const existing = getStorageData<Class[]>('classes', MOCK_CLASSES);
        existing.push(...newClasses);
        setStorageData('classes', existing);
      }
      setClasses(prev => [...prev, ...newClasses]);
      setClassRows([{ id: '1', name: '', facilitator: '' }]);
      setBulkSaveMsg(`Successfully created ${newClasses.length} class(es).`);
    } catch (err) {
      setBulkSaveMsg(getErrorMessage(err, 'Failed to save classes.'));
    }
  };

  const handleBulkSaveStudents = async () => {
    setBulkSaveMsg(null);
    const valid = studentRows.filter(r => r.studentId.trim() && r.name.trim() && r.classId);
    if (valid.length === 0) {
      setBulkSaveMsg('Please fill in at least one complete student row.');
      return;
    }
    try {
      const newStudents: Student[] = valid.map(r => ({
        id: r.studentId.trim(),
        name: r.name.trim(),
        classId: r.classId,
        email: r.email.trim() || undefined,
        gender: r.gender || undefined,
      }));
      if (db) {
        for (const s of newStudents) {
          await setDoc(doc(db, 'students', s.id), s);
        }
      } else {
        const existing = getStorageData<Student[]>('students', MOCK_STUDENTS);
        existing.push(...newStudents);
        setStorageData('students', existing);
      }
      setStudents(prev => [...prev, ...newStudents]);
      setStudentRows([{ id: '1', studentId: '', classId: '', name: '', email: '', gender: '' }]);
      setBulkSaveMsg(`Successfully added ${newStudents.length} student(s).`);
    } catch (err) {
      setBulkSaveMsg(getErrorMessage(err, 'Failed to save students.'));
    }
  };

  const activeMenu = menus.find(m => m.published);

  const stats = {
    totalUsers: allUsers.length,
    totalClasses: classes.length,
    totalStudents: students.length,
    pendingApproval: attendanceSessions.filter(s => s.status === 'submitted').length,
  };

  const filteredReviewSessions = attendanceSessions.filter(s => {
    const matchesSearch = s.className.toLowerCase().includes(reviewSearch.toLowerCase());
    const matchesStatus = reviewStatus ? s.status === reviewStatus : true;
    return matchesSearch && matchesStatus;
  });

  const filteredStudents = students.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch && (selectedClass ? s.classId === classes.find(c => c.name === selectedClass)?.id : true);
  });

  if (!user) return null;

  return (
    <DashboardLayout>
      <div className="space-y-6 slide-in">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-800 pb-5 gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Admin Dashboard</h1>
            <p className="text-slate-400 text-xs">Manage attendance, classes, students, and cafeteria coordination.</p>
          </div>
          <div className="flex bg-slate-900/80 p-1 rounded-xl border border-slate-800 overflow-x-auto shrink-0 max-w-full">
<button onClick={() => changeTab('dashboard')} className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${activeTab === 'dashboard' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-200'}`}>
               <Shield size={14} className="mr-1.5" /> Dashboard
             </button>
             <button onClick={() => changeTab('review')} className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${activeTab === 'review' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-200'}`}>
               <CheckSquare size={14} className="mr-1.5" /> Review Attendance
               {stats.pendingApproval > 0 && <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold border border-primary/30">{stats.pendingApproval}</span>}
             </button>
             <button onClick={() => changeTab('dispatch')} className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${activeTab === 'dispatch' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-200'}`}>
               <ClipboardList size={14} className="mr-1.5" /> Dispatch Sheets
             </button>
             <button onClick={() => changeTab('students')} className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${activeTab === 'students' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-200'}`}>
               <Users size={14} className="mr-1.5" /> Students & Classes
             </button>
             <button onClick={() => changeTab('menu')} className={`flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-all ${activeTab === 'menu' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-200'}`}>
               <Calendar size={14} className="mr-1.5" /> Weekly Menu
             </button>
          </div>
        </div>

        {/* TAB: DASHBOARD OVERVIEW */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
               <div className="glass-panel p-5 rounded-2xl border border-primary/10">
                 <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Total Users</span>
                 <h3 className="text-2xl font-extrabold text-white mt-1">{stats.totalUsers}</h3>
                 <p className="text-[10px] text-slate-500 mt-1">Active platform accounts</p>
               </div>
               <div className="glass-panel p-5 rounded-2xl border border-secondary/10">
                 <span className="text-[10px] font-bold text-secondary uppercase tracking-widest">Total Classes</span>
                 <h3 className="text-2xl font-extrabold text-white mt-1">{stats.totalClasses}</h3>
                 <p className="text-[10px] text-slate-500 mt-1">Registered classes</p>
               </div>
               <div className="glass-panel p-5 rounded-2xl border border-primary/10">
                 <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Total Students</span>
                 <h3 className="text-2xl font-extrabold text-white mt-1">{stats.totalStudents}</h3>
                 <p className="text-[10px] text-slate-500 mt-1">Enrolled students</p>
               </div>
               <div className="glass-panel p-5 rounded-2xl border border-secondary/10">
                 <span className="text-[10px] font-bold text-secondary uppercase tracking-widest">Pending Approval</span>
                 <h3 className="text-2xl font-extrabold text-white mt-1">{stats.pendingApproval}</h3>
                 <p className="text-[10px] text-slate-500 mt-1">Sheets awaiting review</p>
               </div>
             </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                <h3 className="text-base font-bold text-slate-200 flex items-center"><BookOpen size={16} className="mr-2 text-primary" />Quick Access</h3>
<div className="space-y-2">
                   <button onClick={() => changeTab('review')} className="w-full text-left px-4 py-3 bg-slate-900/60 border border-slate-800 hover:border-primary/30 rounded-xl text-xs text-slate-300 flex items-center justify-between">
                     <span>Review Attendance Sheets</span><ArrowRight size={14} className="text-slate-500" />
                   </button>
                   <button onClick={() => changeTab('dispatch')} className="w-full text-left px-4 py-3 bg-slate-900/60 border border-slate-800 hover:border-primary/30 rounded-xl text-xs text-slate-300 flex items-center justify-between">
                     <span>Dispatch New Sheets</span><ArrowRight size={14} className="text-slate-500" />
                   </button>
                   <button onClick={() => changeTab('students')} className="w-full text-left px-4 py-3 bg-slate-900/60 border border-slate-800 hover:border-primary/30 rounded-xl text-xs text-slate-300 flex items-center justify-between">
                     <span>Manage Students & Classes</span><ArrowRight size={14} className="text-slate-500" />
                   </button>
                   <button onClick={() => changeTab('menu')} className="w-full text-left px-4 py-3 bg-slate-900/60 border border-slate-800 hover:border-primary/30 rounded-xl text-xs text-slate-300 flex items-center justify-between">
                     <span>View Weekly Menu</span><ArrowRight size={14} className="text-slate-500" />
                   </button>
                 </div>
              </div>
              <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                <h3 className="text-base font-bold text-slate-200 flex items-center"><AlertCircle size={16} className="mr-2 text-secondary" />System Status</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Database Connection</span>
                    <span className="text-emerald-400 font-semibold">Live</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Authentication</span>
                    <span className="text-emerald-400 font-semibold">Active</span>
                  </div>
<div className="flex items-center justify-between text-xs">
                     <span className="text-slate-400">Attendance Sync</span>
                     <span className={`${stats.pendingApproval > 0 ? 'text-secondary' : 'text-success'} font-semibold`}>
                       {stats.pendingApproval > 0 ? `${stats.pendingApproval} pending` : 'All clear'}
                     </span>
                   </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: REVIEW ATTENDANCE */}
        {activeTab === 'review' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <h2 className="text-lg font-bold text-slate-200 flex items-center"><CheckSquare size={18} className="mr-2 text-cyan-400" />Submitted Attendance Sheets</h2>
              <div className="flex gap-2 w-full sm:w-auto">
<div className="relative flex-1 sm:flex-none">
                   <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500"><Search size={14} /></span>
                   <input type="text" placeholder="Search classes..." value={reviewSearch} onChange={(e) => setReviewSearch(e.target.value)} className="block w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-850 focus:border-primary/50 rounded-xl text-xs text-white focus:outline-none" />
                 </div>
                <select value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white focus:outline-none">
                  <option value="">All Statuses</option>
                  <option value="submitted">Submitted</option>
                  <option value="approved">Approved</option>
                  <option value="assigned">Assigned</option>
                </select>
              </div>
            </div>
            {loading ? (
              <div className="text-center p-8 text-xs text-slate-500 border border-dashed border-slate-850 rounded-xl">Loading attendance data...</div>
            ) : filteredReviewSessions.length === 0 ? (
              <div className="text-center p-8 text-xs text-slate-500 border border-dashed border-slate-850 rounded-xl">No attendance sheets found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs text-left divide-y divide-slate-800">
                  <thead className="text-[10px] text-slate-400 uppercase tracking-widest">
                    <tr>
                      <th className="py-3 px-2">Class</th>
                      <th className="py-3 px-2">Date</th>
                      <th className="py-3 px-2">Status</th>
                      <th className="py-3 px-2">Present</th>
                      <th className="py-3 px-2">Absent</th>
                      <th className="py-3 px-2">Late</th>
                      <th className="py-3 px-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850">
                    {filteredReviewSessions.map(session => (
                      <tr key={session.id} className="hover:bg-slate-900/10">
                        <td className="py-3.5 px-2 font-semibold text-slate-200">{session.className}</td>
                        <td className="py-3.5 px-2 text-slate-400">{session.date}</td>
                        <td className="py-3.5 px-2">
<span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                           session.status === 'approved' ? 'bg-success/10 text-success border border-success/20' :
                           session.status === 'submitted' ? 'bg-secondary/10 text-secondary border border-secondary/20' :
                           session.status === 'published' ? 'bg-secondary/10 text-secondary border border-secondary/20' :
                           'bg-slate-800 text-slate-400 border border-slate-700'
                         }`}>{session.status}</span>
                        </td>
<td className="py-3.5 px-2 text-success font-medium">{session.totalPresent}</td>
                         <td className="py-3.5 px-2 text-secondary font-medium">{session.totalAbsent}</td>
                         <td className="py-3.5 px-2 text-primary font-medium">{session.totalLate}</td>
                        <td className="py-3.5 px-2 text-right">
{session.status === 'submitted' ? (
                             <>
                               <button onClick={() => setReviewingSession(session)} className="mr-2 px-3 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-lg text-[10px] font-bold transition cursor-pointer">Review</button>
                               <button onClick={() => handleApprove(session.id)} disabled={approvingSessionId === session.id} className="px-3 py-1.5 bg-success hover:bg-success/90 disabled:opacity-50 text-white rounded-lg text-[10px] font-bold transition cursor-pointer">
                                 {approvingSessionId === session.id ? 'Approving...' : 'Approve'}
                               </button>
                             </>
                           ) : session.status === 'approved' ? (
                             <button onClick={() => setReviewingSession(session)} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[10px] font-bold transition cursor-pointer">Review</button>
                           ) : (
                             <span className="text-[10px] text-slate-500">--</span>
                           )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {reviewingSession && (
          <div className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-950/80 backdrop-blur-sm p-4 pt-16">
            <div className="absolute inset-0" onClick={() => setReviewingSession(null)} />
            <div className="relative w-full max-w-4xl glass-panel border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
              <div className="flex items-start justify-between gap-4 border-b border-slate-800 p-5">
                <div>
                  <h3 className="text-base font-bold text-white">{reviewingSession.className}</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Date: {reviewingSession.date} · Status: {reviewingSession.status}
                  </p>
                </div>
                <button onClick={() => setReviewingSession(null)} className="p-2 rounded-lg bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800">
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-5 border-b border-slate-800">
<div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3">
                   <p className="text-[10px] text-slate-500 uppercase tracking-wider">Present</p>
                   <p className="text-lg font-bold text-success mt-1">{reviewingSession.totalPresent}</p>
                 </div>
                 <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3">
                   <p className="text-[10px] text-slate-500 uppercase tracking-wider">Absent</p>
                   <p className="text-lg font-bold text-secondary mt-1">{reviewingSession.totalAbsent}</p>
                 </div>
                 <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3">
                   <p className="text-[10px] text-slate-500 uppercase tracking-wider">Late</p>
                   <p className="text-lg font-bold text-primary mt-1">{reviewingSession.totalLate}</p>
                 </div>
                 <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3">
                   <p className="text-[10px] text-slate-500 uppercase tracking-wider">Records</p>
                   <p className="text-lg font-bold text-secondary mt-1">{reviewingSession.records.length}</p>
                 </div>
              </div>

              <div className="max-h-[55vh] overflow-y-auto p-5">
{reviewingSession.records.length === 0 ? (
                   <div className="text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl p-8">
                     No student records were submitted for this attendance sheet.
                   </div>
                 ) : (
                   <div className="space-y-2">
                     {reviewingSession.records.map((record, index) => (
                       <div key={`${reviewingSession.id}-${record.studentId}-${index}`} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-slate-900/50 border border-slate-800 p-3">
                         <div>
                           <p className="text-sm font-semibold text-slate-100">{record.studentName || record.studentId}</p>
                           {record.remarks && <p className="text-xs text-slate-500 mt-1">{record.remarks}</p>}
                           {record.mealPreference && (
                             <p className="text-[10px] text-primary mt-1 font-medium">
                               {record.mealPreference.replace('_', ' ')}
                             </p>
                           )}
                         </div>
                         <span className={`inline-flex w-fit items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                           record.status === 'present' ? 'bg-success/10 text-success border border-success/20' :
                           record.status === 'absent' ? 'bg-secondary/10 text-secondary border border-secondary/20' :
                           'bg-primary/10 text-primary border border-primary/20'
                         }`}>
                           {record.status}
                         </span>
                       </div>
                     ))}
                   </div>
                 )}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-800 p-5">
                {reviewingSession.status === 'submitted' && (
                  <button
                    onClick={() => handleApprove(reviewingSession.id)}
                    disabled={approvingSessionId === reviewingSession.id}
                    className="px-4 py-2 bg-success hover:bg-success/90 disabled:opacity-50 text-white rounded-xl text-xs font-bold"
                  >
                    {approvingSessionId === reviewingSession.id ? 'Approving...' : 'Approve Attendance'}
                  </button>
                )}
                <button onClick={() => setReviewingSession(null)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold">
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB: DISPATCH SHEETS */}
        {activeTab === 'dispatch' && (
          <div className="space-y-6">
<h2 className="text-lg font-bold text-slate-200 flex items-center"><ClipboardList size={18} className="mr-2 text-primary" />Dispatch Attendance Sheet</h2>
             <div className="glass-panel p-6 rounded-2xl border border-slate-800">
               {dispatchError && <div className="mb-4 p-3 rounded-xl bg-secondary/10 border border-secondary/20 text-secondary text-xs flex items-center space-x-2"><AlertCircle size={16} /><span>{dispatchError}</span></div>}
               {dispatchSuccess && <div className="mb-4 p-3 rounded-xl bg-success/10 border border-success/20 text-success text-xs flex items-center space-x-2"><CheckCircle2 size={16} /><span>{dispatchSuccess}</span></div>}
               <form onSubmit={handleDispatch} className="space-y-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   <div>
                     <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Select Class</label>
                     <select value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)} className="w-full px-3 py-3 bg-slate-900 border border-slate-850 focus:border-primary/50 rounded-xl text-xs text-white focus:outline-none">
                       <option value="">-- Choose Class --</option>
                       {classes.filter(c => !c.deleted).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                     </select>
                   </div>
                   <div>
                     <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Date</label>
                     <input type="date" value={dispatchDate} onChange={(e) => setDispatchDate(e.target.value)} className="w-full px-3 py-3 bg-slate-900 border border-slate-850 focus:border-primary/50 rounded-xl text-xs text-white focus:outline-none" />
                   </div>
                 </div>
                 <div className="flex flex-col sm:flex-row gap-3">
                   <button type="submit" className="flex items-center px-5 py-2.5 bg-primary hover:bg-primary-hover text-white font-semibold rounded-xl text-xs transition cursor-pointer">
                     <ClipboardList size={14} className="mr-1.5" /> Create & Assign Sheet
                   </button>
                   <button type="button" onClick={() => selectedClassId && handlePublishClass(selectedClassId)} className="flex items-center px-5 py-2.5 bg-secondary hover:bg-secondary-hover text-white font-semibold rounded-xl text-xs transition cursor-pointer">
                     <Sparkles size={14} className="mr-1.5" /> Publish to All Facilitators
                   </button>
                 </div>
               </form>
             </div>
             <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-3">
               <h3 className="text-base font-bold text-slate-200">Class Summary</h3>
               {classes.filter(c => !c.deleted).length === 0 ? (
                 <p className="text-xs text-slate-500">No classes available.</p>
               ) : (
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                   {classes.filter(c => !c.deleted).map(c => (
                     <div key={c.id} className="p-4 bg-slate-900/40 border border-slate-850 rounded-xl flex justify-between items-center">
                       <div>
                         <h4 className="text-sm font-semibold text-slate-200">{c.name}</h4>
                         <p className="text-[10px] text-slate-500">Facilitator: {c.facilitatorName}</p>
                         <p className="text-[10px] text-slate-500">Students: {students.filter(s => s.classId === c.id).length}</p>
                       </div>
                       <button onClick={() => handlePublishClass(c.id)} className="px-3 py-1.5 border border-secondary/20 text-secondary hover:bg-secondary/10 rounded-lg text-[10px] font-semibold transition cursor-pointer">Publish</button>
                     </div>
                   ))}
                 </div>
               )}
             </div>
           </div>
         )}

        {/* TAB: STUDENTS & CLASSES */}
        {activeTab === 'students' && (
          <div className="space-y-6">
            {bulkSaveMsg && (
<div className={`p-3 rounded-xl text-xs font-semibold ${bulkSaveMsg.includes('Successfully') ? 'bg-success/10 border border-success/20 text-success' : 'bg-secondary/10 border border-secondary/20 text-secondary'}`}>
                 {bulkSaveMsg}
               </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* CLASSES SPREADSHEET */}
              <div className="glass-panel p-4 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-200 flex items-center"><BookOpen size={14} className="mr-2 text-primary" />Create Classes (Bulk)</h3>
                  <button type="button" onClick={addClassRow} className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-semibold transition cursor-pointer">+ Row</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-800">
                        <th className="py-1.5 px-2 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Class Name</th>
                        <th className="py-1.5 px-2 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Facilitator Name</th>
                        <th className="py-1.5 px-2 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider w-10">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850">
                      {classRows.map((row) => (
                        <tr key={row.id}>
                          <td className="py-1.5 px-1">
                            <input type="text" value={row.name} onChange={(e) => updateClassRow(row.id, 'name', e.target.value)} placeholder="e.g. Grade 10A" className="w-full px-2 py-1.5 bg-slate-900 border border-slate-850 rounded text-[11px] text-white focus:outline-none focus:border-primary/50" />
                          </td>
                          <td className="py-1.5 px-1">
                            <input type="text" value={row.facilitator} onChange={(e) => updateClassRow(row.id, 'facilitator', e.target.value)} placeholder="e.g. John Doe" className="w-full px-2 py-1.5 bg-slate-900 border border-slate-850 rounded text-[11px] text-white focus:outline-none focus:border-primary/50" />
                          </td>
                          <td className="py-1.5 px-1 text-center">
                            <button type="button" onClick={() => removeClassRow(row.id)} disabled={classRows.length === 1} className="text-rose-400 hover:text-rose-300 disabled:opacity-30 disabled:cursor-not-allowed text-[10px] font-bold cursor-pointer">✕</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
<button type="button" onClick={handleBulkSaveClasses} className="mt-3 w-full flex items-center justify-center px-3 py-2 bg-primary hover:bg-primary-hover text-white font-semibold rounded-lg text-[11px] transition cursor-pointer">
                   <Sparkles size={12} className="mr-1" /> Save All Classes
                 </button>
               </div>

               {/* STUDENTS SPREADSHEET */}
               <div className="glass-panel p-4 rounded-2xl border border-slate-800">
                 <div className="flex items-center justify-between mb-3">
                   <h3 className="text-sm font-bold text-slate-200 flex items-center"><Users size={14} className="mr-2 text-secondary" />Add Students (Bulk)</h3>
                   <button type="button" onClick={addStudentRow} className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-semibold transition cursor-pointer">+ Row</button>
                 </div>
                 <div className="overflow-x-auto">
                   <table className="min-w-full text-[11px]">
                     <thead>
                       <tr className="border-b border-slate-800">
                       <th className="py-1.5 px-1 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider w-24">Student ID</th>
                       <th className="py-1.5 px-1 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Class</th>
                       <th className="py-1.5 px-1 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Name</th>
                       <th className="py-1.5 px-1 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email</th>
                       <th className="py-1.5 px-1 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider w-20">Gender</th>
                       <th className="py-1.5 px-1 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider w-10">Del</th>
                     </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-850">
                       {studentRows.map((row) => (
                         <tr key={row.id}>
                           <td className="py-1.5 px-1">
                             <input type="text" value={row.studentId} onChange={(e) => updateStudentRow(row.id, 'studentId', e.target.value)} placeholder="e.g. STD-001" className="w-24 px-2 py-1.5 bg-slate-900 border border-slate-850 rounded text-[11px] text-white focus:outline-none focus:border-primary/50" />
                           </td>
                           <td className="py-1.5 px-1">
                             <select value={row.classId} onChange={(e) => updateStudentRow(row.id, 'classId', e.target.value)} className="w-full px-2 py-1.5 bg-slate-900 border border-slate-850 rounded text-[11px] text-white focus:outline-none">
                               <option value="">--</option>
                               {classes.filter(c => !c.deleted).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                             </select>
                           </td>
                           <td className="py-1.5 px-1">
                             <input type="text" value={row.name} onChange={(e) => updateStudentRow(row.id, 'name', e.target.value)} placeholder="e.g. Alex Johnson" className="w-full px-2 py-1.5 bg-slate-900 border border-slate-850 rounded text-[11px] text-white focus:outline-none focus:border-primary/50" />
                           </td>
                           <td className="py-1.5 px-1">
                             <input type="email" value={row.email} onChange={(e) => updateStudentRow(row.id, 'email', e.target.value)} placeholder="e.g. alex@school.com" className="w-full px-2 py-1.5 bg-slate-900 border border-slate-850 rounded text-[11px] text-white focus:outline-none focus:border-primary/50" />
                           </td>
                          <td className="py-1.5 px-1">
                            <select value={row.gender} onChange={(e) => updateStudentRow(row.id, 'gender', e.target.value)} className="w-20 px-2 py-1.5 bg-slate-900 border border-slate-850 rounded text-[11px] text-white focus:outline-none">
                              <option value="">--</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-1 text-center">
                            <button type="button" onClick={() => removeStudentRow(row.id)} disabled={studentRows.length === 1} className="text-rose-400 hover:text-rose-300 disabled:opacity-30 disabled:cursor-not-allowed text-[10px] font-bold cursor-pointer">✕</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
<button type="button" onClick={handleBulkSaveStudents} className="mt-3 w-full flex items-center justify-center px-3 py-2 bg-secondary hover:bg-secondary-hover text-white font-semibold rounded-lg text-[11px] transition cursor-pointer">
                   <Sparkles size={12} className="mr-1" /> Save All Students
                 </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
<h2 className="text-lg font-bold text-slate-200 flex items-center"><Users size={18} className="mr-2 text-primary" />Students & Classes</h2>
               <div className="flex gap-2 w-full sm:w-auto">
                 <div className="relative flex-1 sm:flex-none">
                   <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500"><Search size={14} /></span>
                   <input type="text" placeholder="Search students..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="block w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-850 focus:border-primary/50 rounded-xl text-xs text-white focus:outline-none" />
                 </div>
                <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-850 rounded-xl text-xs text-white focus:outline-none">
                  <option value="">All Classes</option>
                  {classes.filter(c => !c.deleted).map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </div>
            </div>
            {loading ? (
              <div className="text-center p-8 text-xs text-slate-500 border border-dashed border-slate-850 rounded-xl">Loading students...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs text-left divide-y divide-slate-800">
                  <thead className="text-[10px] text-slate-400 uppercase tracking-widest">
                    <tr>
                      <th className="py-3 px-2">Name</th>
                      <th className="py-3 px-2">Class</th>
                      <th className="py-3 px-2">Gender</th>
                      <th className="py-3 px-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850">
                    {filteredStudents.filter(s => !s.deleted).map(s => {
                      const cls = classes.find(c => c.id === s.classId);
                      return (
                        <tr key={s.id} className="hover:bg-slate-900/10">
                          <td className="py-3.5 px-2 font-semibold text-slate-200">{s.name}</td>
                          <td className="py-3.5 px-2 text-slate-400">{cls?.name || 'Unknown'}</td>
                          <td className="py-3.5 px-2 text-slate-400">{s.gender || '--'}</td>
                          <td className="py-3.5 px-2 text-right">
                            <button onClick={() => handleDeleteStudent(s.id)} className="px-2 py-1 text-rose-400 hover:bg-rose-500/10 rounded text-[10px] font-semibold transition cursor-pointer">Delete</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-3">
              <h3 className="text-base font-bold text-slate-200 flex items-center"><BookOpen size={16} className="mr-2 text-primary" />Classes Overview</h3>
              {classes.filter(c => !c.deleted).length === 0 ? (
                <p className="text-xs text-slate-500">No classes registered.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {classes.filter(c => !c.deleted).map(c => (
                    <div key={c.id} className="p-4 bg-slate-900/40 border border-slate-850 rounded-xl flex justify-between items-center">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-200">{c.name}</h4>
                        <p className="text-[10px] text-slate-500">Facilitator: {c.facilitatorName}</p>
                        <p className="text-[10px] text-slate-500">Students: {students.filter(s => s.classId === c.id).length}</p>
                      </div>
                      <button onClick={() => handleDeleteClass(c.id)} className="px-2 py-1 text-rose-400 hover:bg-rose-500/10 rounded text-[10px] font-semibold transition cursor-pointer">Delete</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: WEEKLY MENU */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
<h2 className="text-lg font-bold text-slate-200 flex items-center"><Calendar size={18} className="mr-2 text-primary" />Published Weekly Menu</h2>
             {!activeMenu ? (
               <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800">
                 <Calendar size={40} className="mx-auto text-slate-600 mb-3" />
                 <p className="text-sm font-semibold text-slate-400">No menu published yet</p>
                 <p className="text-xs text-slate-500 mt-1">The Kitchen Manager will publish the menu soon.</p>
               </div>
             ) : (
               <div>
                 <div className="mb-4 p-4 bg-primary/5 border border-primary/10 rounded-xl flex items-center justify-between">
                   <span className="text-xs font-semibold text-primary">Week Starting: {activeMenu.weekStartingDate}</span>
                   <span className="text-[10px] text-slate-500">Published: {new Date(activeMenu.publishedAt || '').toLocaleDateString()}</span>
                 </div>
                 <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                   {(Object.keys(activeMenu.days) as Array<keyof typeof activeMenu.days>).map((day) => (
                     <div key={day} className="glass-panel rounded-xl border border-slate-800 p-4 space-y-3 bg-slate-900/10">
                       <h3 className="font-bold text-sm text-primary border-b border-slate-800 pb-1">{day}</h3>
                       <div className="space-y-3 divide-y divide-slate-850">
                         {activeMenu.days[day].map((item, idx) => (
                           <div key={idx} className={`pt-2 ${idx === 0 ? 'pt-0' : ''}`}>
                             <span className="text-[10px] font-bold text-secondary uppercase tracking-widest">{item.mealType}</span>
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

export default function AdminDashboard() {
  return (
    <React.Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-slate-950">
        <div className="text-primary text-xs font-semibold animate-pulse">LOADING ADMIN PANEL...</div>
      </div>
    }>
      <AdminDashboardContent />
    </React.Suspense>
  );
}
