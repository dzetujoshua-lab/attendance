import { AttendanceSession, AttendanceRecord, Student, Class, Notification } from '@/types';
import { db } from '../firebase';
import { getStorageData, setStorageData, MOCK_CLASSES, MOCK_STUDENTS } from './data';
import { 
  collection, doc, getDocs, getDoc, setDoc, updateDoc, 
  query, where
} from 'firebase/firestore';

const generateId = () => Math.random().toString(36).substring(2, 11);

const persistAttendanceSession = (session: AttendanceSession) => {
  const sessions = getStorageData<AttendanceSession[]>('attendance_sessions', []);
  const updatedSessions = sessions.some(s => s.id === session.id)
    ? sessions.map(s => s.id === session.id ? session : s)
    : [...sessions, session];
  setStorageData('attendance_sessions', updatedSessions);
};

const readAttendanceSession = async (sessionId: string): Promise<AttendanceSession> => {
  if (!db) {
    return getStorageData<AttendanceSession[]>('attendance_sessions', []).find(s => s.id === sessionId) || {
      id: sessionId,
      date: '',
      classId: '',
      className: '',
      facilitatorId: '',
      status: 'assigned',
      records: [],
      totalPresent: 0,
      totalAbsent: 0,
      totalLate: 0,
    } as AttendanceSession;
  }

  try {
    const snap = await getDoc(doc(db, 'attendance_sessions', sessionId));
    if (snap.exists()) {
      return snap.data() as AttendanceSession;
    }
  } catch (e) {
    console.warn('Unable to read attendance session from Firestore:', e);
  }

  return getStorageData<AttendanceSession[]>('attendance_sessions', []).find(s => s.id === sessionId) || {
    id: sessionId,
    date: '',
    classId: '',
    className: '',
    facilitatorId: '',
    status: 'assigned',
    records: [],
    totalPresent: 0,
    totalAbsent: 0,
    totalLate: 0,
  } as AttendanceSession;
};

// Create notifications in Firestore or LocalStorage
export const createNotification = async (
  title: string, 
  message: string, 
  targetRoles: ('admin' | 'facilitator' | 'kitchen_manager' | 'security_officer')[]
): Promise<void> => {
  const notif: Notification = {
    id: 'notif-' + generateId(),
    title,
    message,
    targetRoles,
    createdAt: new Date().toISOString(),
    readBy: []
  };

  if (!db) {
    const notifs = getStorageData<Notification[]>('notifications', []);
    notifs.push(notif);
    setStorageData('notifications', notifs);
    return;
  }

  try {
    await setDoc(doc(db, 'notifications', notif.id), notif);
  } catch (e) {
    console.error('Error creating notification in Firestore:', e);
    // Fallback to local storage
    const notifs = getStorageData<Notification[]>('notifications', []);
    notifs.push(notif);
    setStorageData('notifications', notifs);
  }
};

// 1. Create a new attendance session (Admin dispatch)
export const createAttendanceSession = async (
  classId: string, 
  date: string
): Promise<AttendanceSession> => {
  if (!db) {
    // Mock Mode Fallback
    const classList = getStorageData<Class[]>('classes', MOCK_CLASSES);
    const targetClass = classList.find(c => c.id === classId);
    if (!targetClass) {
      throw new Error('Class not found in database.');
    }

    const studentList = getStorageData<Student[]>('students', MOCK_STUDENTS);
    const classStudents = studentList.filter(s => s.classId === classId && !s.deleted);

    if (classStudents.length === 0) {
      throw new Error(`Cannot create attendance sheet: No students are registered in ${targetClass.name}. Please add students first.`);
    }

    const sessions = getStorageData<AttendanceSession[]>('attendance_sessions', []);
    const isDup = sessions.some(s => s.classId === classId && s.date === date);
    if (isDup) {
      throw new Error(`Attendance sheet for ${targetClass.name} on ${date} already exists.`);
    }

    const records: AttendanceRecord[] = classStudents.map(student => ({
      studentId: student.id,
      studentName: student.name,
      status: 'absent',
      mealPreference: 'pepper_free',
      remarks: ''
    }));

    const session: AttendanceSession = {
      id: 'session-' + generateId(),
      date,
      classId: targetClass.id,
      className: targetClass.name,
      facilitatorId: targetClass.facilitatorId,
      status: 'assigned',
      records,
      totalPresent: 0,
      totalAbsent: records.length,
      totalLate: 0,
    };

    persistAttendanceSession(session);
    await createNotification(
      'New Attendance Sheet Assigned',
      `Admin has assigned the attendance sheet for ${targetClass.name} on ${date}.`,
      ['facilitator']
    );

    return session;
  }

  // Fetch Class details from Firestore
  const classSnap = await getDoc(doc(db, 'classes', classId));
  if (!classSnap.exists()) {
    throw new Error('Class not found in database.');
  }
  const targetClass = classSnap.data() as Class;

  // Fetch Students assigned to this class from Firestore
  const qStudents = query(collection(db, 'students'), where('classId', '==', classId));
  const studentsSnap = await getDocs(qStudents);
  const classStudents = studentsSnap.docs.map(d => d.data() as Student);

  if (classStudents.length === 0) {
    throw new Error(`Cannot create attendance sheet: No students are registered in ${targetClass.name}. Please add students first.`);
  }

  // Check duplication for date & class in Firestore
  const qDup = query(
    collection(db, 'attendance_sessions'), 
    where('classId', '==', classId), 
    where('date', '==', date)
  );
  const dupSnap = await getDocs(qDup);
  if (!dupSnap.empty) {
    throw new Error(`Attendance sheet for ${targetClass.name} on ${date} already exists.`);
  }

  const records: AttendanceRecord[] = classStudents.map(student => ({
    studentId: student.id,
    studentName: student.name,
    status: 'absent',
    mealPreference: 'pepper_free',
    remarks: ''
  }));

  const session: AttendanceSession = {
    id: 'session-' + generateId(),
    date,
    classId: targetClass.id,
    className: targetClass.name,
    facilitatorId: targetClass.facilitatorId,
    status: 'assigned',
    records,
    totalPresent: 0,
    totalAbsent: records.length,
    totalLate: 0,
  };

  await setDoc(doc(db, 'attendance_sessions', session.id), session);
  persistAttendanceSession(session);
  
  await createNotification(
    'New Attendance Sheet Assigned',
    `Admin has assigned the attendance sheet for ${targetClass.name} on ${date}.`,
    ['facilitator']
  );

  return session;
};

// Publish a class and create an attendance session for all facilitators
export const publishClassForAttendance = async (
  classId: string,
  date: string
): Promise<AttendanceSession> => {
  if (!db) {
    // Mock Mode Fallback
    const classList = getStorageData<Class[]>('classes', MOCK_CLASSES);
    const targetClass = classList.find(c => c.id === classId);
    if (!targetClass) {
      throw new Error('Class not found in database.');
    }

    const studentList = getStorageData<Student[]>('students', MOCK_STUDENTS);
    const classStudents = studentList.filter(s => s.classId === classId && !s.deleted);

    if (classStudents.length === 0) {
      throw new Error(`Cannot publish class: No students are registered in ${targetClass.name}. Please add students first.`);
    }

    const sessions = getStorageData<AttendanceSession[]>('attendance_sessions', []);
    const isDup = sessions.some(s => s.classId === classId && s.date === date);
    if (isDup) {
      throw new Error(`Attendance sheet for ${targetClass.name} on ${date} already exists.`);
    }

    const records: AttendanceRecord[] = classStudents.map(student => ({
      studentId: student.id,
      studentName: student.name,
      status: 'absent',
      mealPreference: 'pepper_free',
      remarks: ''
    }));

    const session: AttendanceSession = {
      id: 'session-' + generateId(),
      date,
      classId: targetClass.id,
      className: targetClass.name,
      facilitatorId: '', // No specific facilitator assigned
      status: 'published',
      records,
      totalPresent: 0,
      totalAbsent: records.length,
      totalLate: 0,
    };

    persistAttendanceSession(session);
    
    // Update class as published in localStorage
    const updatedClassList = classList.map(c => 
      c.id === classId ? { ...c, published: true, publishedAt: new Date().toISOString() } : c
    );
    setStorageData('classes', updatedClassList);

    await createNotification(
      'Class Published for Attendance',
      `${targetClass.name} has been published for attendance on ${date}. Available for facilitators to take attendance.`,
      ['facilitator']
    );

    return session;
  }

  // Fetch Class details from Firestore
  const classSnap = await getDoc(doc(db, 'classes', classId));
  if (!classSnap.exists()) {
    throw new Error('Class not found in database.');
  }
  const targetClass = classSnap.data() as Class;

  // Fetch Students assigned to this class from Firestore
  const qStudents = query(collection(db, 'students'), where('classId', '==', classId));
  const studentsSnap = await getDocs(qStudents);
  const classStudents = studentsSnap.docs.map(d => d.data() as Student);

  if (classStudents.length === 0) {
    throw new Error(`Cannot publish class: No students are registered in ${targetClass.name}. Please add students first.`);
  }

  // Check duplication for date & class in Firestore
  const qDup = query(
    collection(db, 'attendance_sessions'), 
    where('classId', '==', classId), 
    where('date', '==', date)
  );
  const dupSnap = await getDocs(qDup);
  if (!dupSnap.empty) {
    throw new Error(`Attendance sheet for ${targetClass.name} on ${date} already exists.`);
  }

  const records: AttendanceRecord[] = classStudents.map(student => ({
    studentId: student.id,
    studentName: student.name,
    status: 'absent',
    mealPreference: 'pepper_free',
    remarks: ''
  }));

  const session: AttendanceSession = {
    id: 'session-' + generateId(),
    date,
    classId: targetClass.id,
    className: targetClass.name,
    facilitatorId: '', // No specific facilitator assigned
    status: 'published',
    records,
    totalPresent: 0,
    totalAbsent: records.length,
    totalLate: 0,
  };

  await setDoc(doc(db, 'attendance_sessions', session.id), session);
  persistAttendanceSession(session);
  
  // Update class as published
  await updateDoc(doc(db, 'classes', classId), {
    published: true,
    publishedAt: new Date().toISOString()
  });
  
  // Notify all facilitators
  await createNotification(
    'Class Published for Attendance',
    `${targetClass.name} has been published for attendance on ${date}. Available for facilitators to take attendance.`,
    ['facilitator']
  );

  return session;
};

// 2. Fetch all attendance sessions (Admin/Security/Kitchen)
export const getAttendanceSessions = async (): Promise<AttendanceSession[]> => {
  if (!db) {
    return getStorageData<AttendanceSession[]>('attendance_sessions', []);
  }
  try {
    const snap = await getDocs(collection(db, 'attendance_sessions'));
    const sessions = snap.docs.map(d => d.data() as AttendanceSession);
    // Keep localStorage in sync
    setStorageData('attendance_sessions', sessions);
    return sessions;
  } catch (e) {
    console.warn('Error fetching attendance sessions:', e);
    return getStorageData<AttendanceSession[]>('attendance_sessions', []);
  }
};

// 3. Submit attendance (Facilitator submits back to admin)
export const submitAttendance = async (
  sessionId: string, 
  records: AttendanceRecord[]
): Promise<void> => {
  const totalPresent = records.filter(r => r.status === 'present').length;
  const totalAbsent = records.filter(r => r.status === 'absent').length;
  const totalLate = records.filter(r => r.status === 'late').length;
  const submittedAt = new Date().toISOString();

  const currentSession = await readAttendanceSession(sessionId);
  const updatedSession: AttendanceSession = {
    ...currentSession,
    id: sessionId,
    status: 'submitted',
    records,
    totalPresent,
    totalAbsent,
    totalLate,
    submittedAt
  };

  persistAttendanceSession(updatedSession);

  if (!db) {
    await createNotification(
      'Attendance Submitted',
      `Facilitator submitted attendance for ${updatedSession.className} (${updatedSession.date}).`,
      ['admin']
    );
    return;
  }

  const sessionRef = doc(db, 'attendance_sessions', sessionId);
  try {
    await updateDoc(sessionRef, {
      status: 'submitted',
      records,
      totalPresent,
      totalAbsent,
      totalLate,
      submittedAt
    });
  } catch (e) {
    console.warn('Unable to persist submitted attendance in Firestore:', e);
  }

  await createNotification(
    'Attendance Submitted',
    `Facilitator submitted attendance for ${updatedSession.className} (${updatedSession.date}).`,
    ['admin']
  );
};

// 4. Approve attendance (Admin reviews and sends it)
export const approveAttendance = async (sessionId: string): Promise<void> => {
  const approvedAt = new Date().toISOString();
  const currentSession = await readAttendanceSession(sessionId);

  const updatedSession: AttendanceSession = {
    ...currentSession,
    id: sessionId,
    status: 'approved',
    approvedAt
  };

  persistAttendanceSession(updatedSession);

  if (!db) {
    await createNotification(
      'Attendance Approved & Verified',
      `Attendance for ${updatedSession.className} on ${updatedSession.date} has been approved by the Admin.`,
      ['kitchen_manager', 'security_officer', 'facilitator']
    );
    return;
  }

  const sessionRef = doc(db, 'attendance_sessions', sessionId);
  try {
    await updateDoc(sessionRef, {
      status: 'approved',
      approvedAt
    });
  } catch (e) {
    console.warn('Unable to persist approved attendance in Firestore:', e);
  }

  await createNotification(
    'Attendance Approved & Verified',
    `Attendance for ${updatedSession.className} on ${updatedSession.date} has been approved by the Admin.`,
    ['kitchen_manager', 'security_officer', 'facilitator']
  );
};

// Get all notifications
export const getNotifications = async (): Promise<Notification[]> => {
  if (!db) {
    return getStorageData<Notification[]>('notifications', [])
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  try {
    const snap = await getDocs(collection(db, 'notifications'));
    const notifs = snap.docs.map(d => d.data() as Notification);
    // Sync to local storage
    setStorageData('notifications', notifs);
    return notifs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (e) {
    console.error('Error fetching notifications:', e);
    return getStorageData<Notification[]>('notifications', [])
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
};

// Mark notification as read
export const markNotificationRead = async (notificationId: string, userId: string): Promise<void> => {
  if (!db) {
    const notifs = getStorageData<Notification[]>('notifications', []);
    const idx = notifs.findIndex(n => n.id === notificationId);
    if (idx >= 0) {
      const readBy = notifs[idx].readBy || [];
      if (!readBy.includes(userId)) {
        notifs[idx].readBy = [...readBy, userId];
        setStorageData('notifications', notifs);
      }
    }
    return;
  }

  const docRef = doc(db, 'notifications', notificationId);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as Notification;
      const readBy = data.readBy || [];
      if (!readBy.includes(userId)) {
        await updateDoc(docRef, {
          readBy: [...readBy, userId]
        });
        
        // Sync local storage as well
        const localNotifs = getStorageData<Notification[]>('notifications', []);
        const localIdx = localNotifs.findIndex(n => n.id === notificationId);
        if (localIdx >= 0) {
          localNotifs[localIdx].readBy = [...readBy, userId];
          setStorageData('notifications', localNotifs);
        }
      }
    }
  } catch (e) {
    console.warn('Unable to persist notification read status:', e);
  }
};
