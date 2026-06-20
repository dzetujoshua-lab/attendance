export interface User {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'facilitator' | 'kitchen_manager' | 'security_officer';
  classId?: string; // Facilitator's class
  profilePictureUrl?: string;
}

export interface Class {
  id: string;
  name: string;
  facilitatorId: string;
  facilitatorName: string;
  published?: boolean;
  publishedAt?: string;
  deleted?: boolean;
}

export interface Student {
  id: string;
  name: string;
  classId: string;
  gender?: string;
  email?: string;
  deleted?: boolean;
}

export interface AttendanceRecord {
  studentId: string;
  studentName: string;
  status: 'present' | 'absent' | 'late';
  mealPreference: 'pepper_free' | 'alternative';
  remarks?: string;
}

export interface AttendanceSession {
  id: string;
  date: string; // YYYY-MM-DD
  classId: string;
  className: string;
  facilitatorId: string;
  status: 'assigned' | 'submitted' | 'approved' | 'published';
  records: AttendanceRecord[];
  submittedAt?: string;
  approvedAt?: string;
  totalPresent: number;
  totalAbsent: number;
  totalLate: number;
}

export interface MenuItem {
  mealType: 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';
  description: string;
}

export interface Menu {
  id: string; // e.g. "week-2026-W25"
  weekStartingDate: string; // YYYY-MM-DD
  published: boolean;
  publishedAt?: string;
  days: {
    Monday: MenuItem[];
    Tuesday: MenuItem[];
    Wednesday: MenuItem[];
    Thursday: MenuItem[];
    Friday: MenuItem[];
  };
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  targetRoles: ('admin' | 'facilitator' | 'kitchen_manager' | 'security_officer')[];
  createdAt: string;
  readBy: string[]; // User IDs who have read the notification
}
