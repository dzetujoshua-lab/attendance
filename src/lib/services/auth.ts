import { User } from '@/types';
import { db, auth, storage } from '../firebase';
import { User as FirebaseUser, signInWithEmailAndPassword, signOut as fbSignOut, onAuthStateChanged, createUserWithEmailAndPassword, updateProfile as updateFirebaseProfile } from 'firebase/auth';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getUserByEmail, getUserByUid, getStorageData, setStorageData, MOCK_USERS } from './data';

// Helper to convert File to base64 Data URL
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

export const fetchUserProfile = async (fbUser: FirebaseUser): Promise<User | null> => {
  if (!db) return null;

  try {
    const byUid = await getUserByUid(fbUser.uid);
    if (byUid) return byUid;
  } catch (error) {
    console.error('Error fetching user by uid:', error);
  }

  const email = (fbUser.email || '').toLowerCase().trim();
  if (!email) return null;

  try {
    return await getUserByEmail(email);
  } catch (error) {
    console.error('Error fetching user by email:', error);
    return null;
  }
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
  if (!auth) {
    // Mock Mode: read user from LocalStorage
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('school_app_current_user');
      callback(stored ? JSON.parse(stored) : null);
    } else {
      callback(null);
    }
    return () => {};
  }

  return onAuthStateChanged(auth, async (fbUser) => {
    if (fbUser) {
      try {
        const user = await fetchUserProfile(fbUser);
        callback(user);
      } catch (error) {
        console.error('Error syncing user profile from Firestore:', error);
        callback(null);
      }
    } else {
      callback(null);
    }
  });
};

export const signIn = async (email: string, password?: string): Promise<User> => {
  const normalizedEmail = email.toLowerCase().trim();

  if (!auth || !db) {
    // Mock Mode Login Fallback
    const users = getStorageData<User[]>('users', MOCK_USERS);
    const user = users.find(u => u.email.toLowerCase().trim() === normalizedEmail);
    if (user) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('school_app_current_user', JSON.stringify(user));
      }
      return user;
    }
    throw new Error('No user profile found in the mock database for this email.');
  }

  if (!password) {
    throw new Error('Password is required.');
  }

  const credential = await signInWithEmailAndPassword(auth, email, password);

  try {
    const byUid = await getUserByUid(credential.user.uid);
    if (byUid) return byUid;
  } catch (error) {
    console.error('Error fetching user by uid after login:', error);
  }

  try {
    const user = await getUserByEmail(normalizedEmail);
    if (user) {
      return user;
    }
  } catch (error) {
    console.error('Error fetching user by email from Firestore:', error);
  }

  throw new Error('No user profile found in the database for this email. Please contact an administrator.');
};

export const registerUser = async (name: string, email: string, password: string, role: User['role'], classId?: string): Promise<User> => {
  const normalizedEmail = email.toLowerCase().trim();

  if (!auth || !db) {
    // Mock Mode Register Fallback
    const users = getStorageData<User[]>('users', MOCK_USERS);
    const exists = users.some(u => u.email.toLowerCase().trim() === normalizedEmail);
    if (exists) {
      throw new Error('This email is already registered in the mock database.');
    }

    const newUser: User = {
      uid: 'mock-uid-' + Math.random().toString(36).substring(2, 9),
      email: normalizedEmail,
      name,
      role,
      ...(role === 'facilitator' && classId ? { classId } : {}),
    };

    users.push(newUser);
    setStorageData('users', users);
    if (typeof window !== 'undefined') {
      localStorage.setItem('school_app_current_user', JSON.stringify(newUser));
    }
    return newUser;
  }

  let credential;
  try {
    credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
  } catch (err: unknown) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
    if (code.includes('operation-not-allowed')) {
      throw new Error('Email/password sign-up is currently disabled in the Firebase Console. Please enable it under Authentication > Sign-in method.');
    }
    if (code.includes('email-already-in-use')) {
      throw new Error('This email is already registered. Please use the Sign In page instead.');
    }
    if (code.includes('invalid-api-key') || code.includes('invalid-credential')) {
      throw new Error('Firebase configuration error. Please check your Firebase API key in .env.local');
    }
    if (code.includes('weak-password')) {
      throw new Error('Password is too weak. Please use at least 6 characters.');
    }
    throw new Error((err instanceof Error ? err.message : undefined) || 'Registration failed. Please try again.');
  }

  const newUser: User = {
    uid: credential.user.uid,
    email: normalizedEmail,
    name,
    role,
    ...(role === 'facilitator' && classId ? { classId } : {}),
  };

  try {
    await setDoc(doc(db, 'users', credential.user.uid), newUser);
  } catch (e: unknown) {
    console.error('Error saving user profile to Firestore:', e);
    throw new Error('Failed to save user profile. Please try again.');
  }

  return newUser;
};

export const updateUserProfile = async (
  uid: string,
  updates: { name: string; classId?: string },
  profilePicture?: File | null,
): Promise<User> => {
  const name = updates.name.trim();
  if (!name) {
    throw new Error('Please enter your full name.');
  }

  const payload: Partial<User> = { name };

  // Handle Mock Mode updates if Firebase is not active
  if (!auth || !db) {
    const users = getStorageData<User[]>('users', MOCK_USERS);
    const idx = users.findIndex(u => u.uid === uid);
    if (idx === -1) {
      throw new Error('User profile not found in mock database.');
    }
    const existing = users[idx];

    if (updates.classId !== undefined) {
      const classId = updates.classId.trim();
      if (existing.role === 'facilitator' && !classId) {
        throw new Error('Please select a class.');
      }
      if (classId) {
        payload.classId = classId;
      }
    }

    if (profilePicture) {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!allowedTypes.includes(profilePicture.type)) {
        throw new Error('Please upload a JPG, PNG, WebP, or GIF image.');
      }
      const maxSize = 2 * 1024 * 1024;
      if (profilePicture.size > maxSize) {
        throw new Error('Profile picture must be 2 MB or smaller.');
      }
      // Base64 encoding for local fallback storage
      payload.profilePictureUrl = await fileToBase64(profilePicture);
    }

    const updatedUser = { ...existing, ...payload };
    users[idx] = updatedUser;
    setStorageData('users', users);
    if (typeof window !== 'undefined') {
      localStorage.setItem('school_app_current_user', JSON.stringify(updatedUser));
    }
    return updatedUser;
  }

  const existing = await getUserByUid(uid);
  if (!existing) {
    throw new Error('User profile not found.');
  }

  if (updates.classId !== undefined) {
    const classId = updates.classId.trim();
    if (existing.role === 'facilitator' && !classId) {
      throw new Error('Please select a class.');
    }
    if (classId) {
      payload.classId = classId;
    }
  }

  if (profilePicture) {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(profilePicture.type)) {
      throw new Error('Please upload a JPG, PNG, WebP, or GIF image.');
    }

    const maxSize = 2 * 1024 * 1024;
    if (profilePicture.size > maxSize) {
      throw new Error('Profile picture must be 2 MB or smaller.');
    }

    if (storage) {
      try {
        const extension = profilePicture.type.split('/')[1] || 'jpg';
        const storageRef = ref(storage, `profile-pictures/${uid}.${extension}`);
        await uploadBytes(storageRef, profilePicture, { contentType: profilePicture.type });
        payload.profilePictureUrl = await getDownloadURL(storageRef);
      } catch (err) {
        console.warn('Firebase Storage upload failed, falling back to base64 encoding:', err);
        payload.profilePictureUrl = await fileToBase64(profilePicture);
      }
    } else {
      // Fallback to base64 if storage bucket is not configured
      payload.profilePictureUrl = await fileToBase64(profilePicture);
    }
  }

  await updateDoc(doc(db, 'users', uid), payload);

  if (auth.currentUser && auth.currentUser.uid === uid) {
    await updateFirebaseProfile(auth.currentUser, {
      displayName: name,
      ...(payload.profilePictureUrl ? { photoURL: payload.profilePictureUrl } : {}),
    });
  }

  const updated = await getUserByUid(uid);
  const result = updated || { ...existing, ...payload };
  if (typeof window !== 'undefined') {
    localStorage.setItem('school_app_current_user', JSON.stringify(result));
  }
  return result;
};

export const signOut = async (): Promise<void> => {
  if (auth) {
    await fbSignOut(auth);
  }
  if (typeof window !== 'undefined') {
    localStorage.removeItem('school_app_current_user');
  }
};
