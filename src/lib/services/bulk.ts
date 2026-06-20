import { db } from '../firebase';
import { collection, writeBatch, doc, getDocs, query, where } from 'firebase/firestore';
import { Class, Student, User } from '@/types';

// Helper to generate custom IDs
const generateId = () => Math.random().toString(36).substring(2, 11);

export interface BulkResult {
  successCount: number;
  errors: string[];
}

/**
 * Bulk imports classes and their corresponding facilitators.
 * CSV Format per line: ClassName, FacilitatorName, FacilitatorEmail
 */
export const bulkImportClasses = async (csvText: string): Promise<BulkResult> => {
  if (!db) throw new Error('Firebase Firestore not initialized');

  const lines = csvText.split('\n');
  const batch = writeBatch(db);
  const errors: string[] = [];
  let successCount = 0;

  // Fetch existing classes to prevent duplicate class names
  const existingClassesSnap = await getDocs(collection(db, 'classes'));
  const existingClassNames = new Set(
    existingClassesSnap.docs.map(d => (d.data() as Class).name.toLowerCase().trim())
  );

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue; // Skip empty lines

    // Parse CSV line
    const parts = line.split(',').map(p => p.trim());
    if (parts.length < 3) {
      errors.push(`Row ${i + 1}: Invalid format. Expected 'ClassName, FacilitatorName, FacilitatorEmail'`);
      continue;
    }

    const [className, facilitatorName, facilitatorEmail] = parts;

    if (!className || !facilitatorName || !facilitatorEmail) {
      errors.push(`Row ${i + 1}: Missing required fields.`);
      continue;
    }

    if (existingClassNames.has(className.toLowerCase())) {
      errors.push(`Row ${i + 1}: Class "${className}" already exists.`);
      continue;
    }

    const classId = 'class-' + generateId();
    const facilitatorId = 'user-' + generateId(); // Unique ID for facilitator user record

    // Create Class Document
    const classDocRef = doc(db, 'classes', classId);
    const classData: Class = {
      id: classId,
      name: className,
      facilitatorId: facilitatorId,
      facilitatorName: facilitatorName,
    };
    batch.set(classDocRef, classData);

    // Create Facilitator User Document in Firestore
    const userDocRef = doc(db, 'users', facilitatorId);
    const userData: User = {
      uid: facilitatorId,
      email: facilitatorEmail.toLowerCase(),
      name: facilitatorName,
      role: 'facilitator',
      classId: classId,
    };
    batch.set(userDocRef, userData);

    // Keep track of names in memory during the loop to avoid duplicate entries in same batch
    existingClassNames.add(className.toLowerCase());
    successCount++;
  }

  if (successCount > 0) {
    await batch.commit();
  }

  return { successCount, errors };
};

/**
 * Bulk imports students.
 * CSV Format per line: StudentName, ClassName, Gender
 */
export const bulkImportStudents = async (csvText: string): Promise<BulkResult> => {
  if (!db) throw new Error('Firebase Firestore not initialized');

  const lines = csvText.split('\n');
  const batch = writeBatch(db);
  const errors: string[] = [];
  let successCount = 0;

  // Fetch all classes to match ClassName input to ClassId
  const classesSnap = await getDocs(collection(db, 'classes'));
  const classesList = classesSnap.docs.map(d => d.data() as Class);
  
  // Helper map for case-insensitive class name matching
  const classMap = new Map<string, string>(); // name.toLowerCase() -> classId
  classesList.forEach(c => {
    classMap.set(c.name.toLowerCase().trim(), c.id);
  });

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = line.split(',').map(p => p.trim());
    if (parts.length < 3) {
      errors.push(`Row ${i + 1}: Invalid format. Expected 'StudentName, ClassName, Gender'`);
      continue;
    }

    const [studentName, className, gender] = parts;

    if (!studentName || !className || !gender) {
      errors.push(`Row ${i + 1}: Missing fields.`);
      continue;
    }

    const matchedClassId = classMap.get(className.toLowerCase());
    if (!matchedClassId) {
      errors.push(`Row ${i + 1}: Class "${className}" not found in database. Please create it first.`);
      continue;
    }

    if (gender !== 'Male' && gender !== 'Female') {
      errors.push(`Row ${i + 1}: Invalid gender "${gender}". Expected "Male" or "Female".`);
      continue;
    }

    const studentId = 'std-' + generateId();
    const studentDocRef = doc(db, 'students', studentId);
    const studentData: Student = {
      id: studentId,
      name: studentName,
      classId: matchedClassId,
      gender: gender
    };

    batch.set(studentDocRef, studentData);
    successCount++;
  }

  if (successCount > 0) {
    await batch.commit();
  }

  return { successCount, errors };
};
