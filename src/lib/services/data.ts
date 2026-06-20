import { User, Class, Student, AttendanceSession, Menu, Notification } from '@/types';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore';

export const getAllUsers = async (): Promise<User[]> => {
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map(d => d.data() as User);
  } catch (e) {
    console.warn('Error fetching all users:', e);
    return [];
  }
};

export const getUserByEmail = async (email: string): Promise<User | null> => {
  if (!db) return null;
  try {
    const q = query(collection(db, 'users'), where('email', '==', email.toLowerCase().trim()));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs[0].data() as User;
    }
  } catch (e) {
    console.error('Error fetching user by email:', e);
  }
  return null;
};

export const getUserByUid = async (uid: string): Promise<User | null> => {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      return snap.data() as User;
    }
  } catch (e) {
    console.error('Error fetching user by uid:', e);
  }
  return null;
};

// Pre-seeded mock data
export const MOCK_USERS: User[] = [
  { uid: 'admin-1', email: 'admin@school.com', name: 'Patricia Vance (Admin)', role: 'admin' },
  { uid: 'fac-1', email: 'facilitator1@school.com', name: 'John Doe (Facilitator 10A)', role: 'facilitator', classId: 'class-10a' },
  { uid: 'fac-2', email: 'facilitator2@school.com', name: 'Jane Smith (Facilitator 10B)', role: 'facilitator', classId: 'class-10b' },
  { uid: 'kitchen-1', email: 'kitchen@school.com', name: 'Chef Mario (Kitchen Manager)', role: 'kitchen_manager' },
  { uid: 'security-1', email: 'security@school.com', name: 'Officer Miller (Security Officer)', role: 'security_officer' },
];

export const MOCK_CLASSES: Class[] = [
  { id: 'class-10a', name: 'Grade 10A', facilitatorId: 'fac-1', facilitatorName: 'John Doe' },
  { id: 'class-10b', name: 'Grade 10B', facilitatorId: 'fac-2', facilitatorName: 'Jane Smith' },
];

export const MOCK_STUDENTS: Student[] = [
  // Grade 10A
  { id: 'std-1', name: 'Alex Johnson', classId: 'class-10a', gender: 'Male' },
  { id: 'std-2', name: 'Emma Watson', classId: 'class-10a', gender: 'Female' },
  { id: 'std-3', name: 'Daniel Radcliffe', classId: 'class-10a', gender: 'Male' },
  { id: 'std-4', name: 'Sophia Loren', classId: 'class-10a', gender: 'Female' },
  { id: 'std-5', name: 'Liam Neeson', classId: 'class-10a', gender: 'Male' },
  
  // Grade 10B
  { id: 'std-6', name: 'Olivia Brown', classId: 'class-10b', gender: 'Female' },
  { id: 'std-7', name: 'Noah Miller', classId: 'class-10b', gender: 'Male' },
  { id: 'std-8', name: 'Ava Davis', classId: 'class-10b', gender: 'Female' },
  { id: 'std-9', name: 'William Wilson', classId: 'class-10b', gender: 'Male' },
  { id: 'std-10', name: 'Isabella Taylor', classId: 'class-10b', gender: 'Female' },
];

export const MOCK_MENU_TEMPLATE: Menu = {
  id: 'week-2026-W25',
  weekStartingDate: '2026-06-22',
  published: true,
  publishedAt: '2026-06-19T10:00:00.000Z',
  days: {
    Monday: [
      { mealType: 'Breakfast', description: 'Oatmeal with berries and banana slices, milk/juice' },
      { mealType: 'Lunch', description: 'Grilled chicken breast with brown rice and steamed broccoli' },
      { mealType: 'Snacks', description: 'Apple slices with peanut butter' },
    ],
    Tuesday: [
      { mealType: 'Breakfast', description: 'Scrambled eggs, whole wheat toast, fresh orange slices' },
      { mealType: 'Lunch', description: 'Baked salmon, quinoa, roasted asparagus' },
      { mealType: 'Snacks', description: 'Greek yogurt with honey' },
    ],
    Wednesday: [
      { mealType: 'Breakfast', description: 'Whole wheat pancakes with maple syrup, mixed berries' },
      { mealType: 'Lunch', description: 'Turkey breast wrap with lettuce, tomato, hummus, carrots' },
      { mealType: 'Snacks', description: 'Mixed nuts and dried fruits' },
    ],
    Thursday: [
      { mealType: 'Breakfast', description: 'Yogurt parfait with granola and strawberries' },
      { mealType: 'Lunch', description: 'Beef stir-fry with mixed vegetables and noodles' },
      { mealType: 'Snacks', description: 'Baby carrots and cucumber slices with hummus' },
    ],
    Friday: [
      { mealType: 'Breakfast', description: 'Waffles with fresh fruit, milk/juice' },
      { mealType: 'Lunch', description: 'Vegetarian pasta with garlic bread and side salad' },
      { mealType: 'Snacks', description: 'Cheese sticks and grapes' },
    ],
  },
};

export const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: 'notif-1',
    title: 'Welcome to School Attendance Platform',
    message: 'The new attendance and meal manager system is online.',
    targetRoles: ['admin', 'facilitator', 'kitchen_manager', 'security_officer'],
    createdAt: '2026-06-19T08:00:00.000Z',
    readBy: [],
  },
  {
    id: 'notif-2',
    title: 'Weekly Menu Published',
    message: 'The Kitchen Manager has published the menu for next week starting June 22.',
    targetRoles: ['admin', 'facilitator', 'security_officer'],
    createdAt: '2026-06-19T10:05:00.000Z',
    readBy: [],
  }
];

// Helper to determine if we should fall back to LocalStorage mocks
export const isFirebaseConfigured = (): boolean => {
  return !!(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  );
};

// Helper for Mock DB storage in client-side LocalStorage
export const getStorageData = <T>(key: string, defaultValue: T): T => {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const item = localStorage.getItem(`school_app_${key}`);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.error(`Error reading key "${key}" from localStorage:`, error);
    return defaultValue;
  }
};

export const setStorageData = <T>(key: string, value: T): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`school_app_${key}`, JSON.stringify(value));
  } catch (error) {
    console.error(`Error writing key "${key}" to localStorage:`, error);
  }
};

// Seed initial localStorage items if empty
export const seedMockDatabase = () => {
  if (typeof window === 'undefined') return;
  
  if (!localStorage.getItem('school_app_seeded')) {
    setStorageData('users', MOCK_USERS);
    setStorageData('classes', MOCK_CLASSES);
    setStorageData('students', MOCK_STUDENTS);
    setStorageData('menus', [MOCK_MENU_TEMPLATE]);
    setStorageData('notifications', MOCK_NOTIFICATIONS);
    setStorageData('attendance_sessions', []);
    localStorage.setItem('school_app_seeded', 'true');
    console.log('Mock database seeded successfully.');
  }
};
