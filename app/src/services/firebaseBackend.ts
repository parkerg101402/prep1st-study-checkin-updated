import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendEmailVerification, sendPasswordResetEmail, fetchSignInMethodsForEmail } from 'firebase/auth';
import * as FileSystem from 'expo-file-system/legacy';
import { db, auth, storage } from './firebase';
import { User, StudyLog, Class, StudentWithHours } from '../types';

// Helper function to get local date string (YYYY-MM-DD)
export const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// ==================== IMAGE STORAGE ====================

/**
 * Upload images to Firebase Storage and return download URLs
 */
export const saveImagesPermanently = async (imageUris: string[], userId: string): Promise<string[]> => {
  const downloadUrls: string[] = [];

  for (const uri of imageUris) {
    try {
      // Skip if already a Firebase Storage URL
      if (uri.startsWith('https://firebasestorage.googleapis.com/')) {
        downloadUrls.push(uri);
        continue;
      }

      // Read the file
      const response = await fetch(uri);
      const blob = await response.blob();

      // Generate unique filename
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 15);
      const extension = uri.split('.').pop()?.split('?')[0] || 'jpg';
      const filename = `${timestamp}_${random}.${extension}`;
      const storageRef = ref(storage, `study_images/${userId}/${filename}`);

      // Upload to Firebase Storage
      await uploadBytes(storageRef, blob);
      const downloadUrl = await getDownloadURL(storageRef);
      downloadUrls.push(downloadUrl);
    } catch (error) {
      console.error('Error uploading image:', error);
      // Fallback to original URI if upload fails
      downloadUrls.push(uri);
    }
  }

  return downloadUrls;
};

// ==================== USER MANAGEMENT ====================

/**
 * Save user to Firestore
 */
export const saveUser = async (user: User): Promise<void> => {
  const userRef = doc(db, 'users', user.id);
  // Don't store password in Firestore - Firebase Auth handles that
  const { password, ...userWithoutPassword } = user;
  await setDoc(userRef, {
    ...userWithoutPassword,
    updatedAt: Timestamp.now(),
  }, { merge: true });
};

/**
 * Get all users
 */
export const getUsers = async (): Promise<User[]> => {
  const usersRef = collection(db, 'users');
  const snapshot = await getDocs(usersRef);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
    password: '', // Password not stored in Firestore
  })) as User[];
};

/**
 * Get user by ID
 */
export const getUserById = async (id: string): Promise<User | null> => {
  const userRef = doc(db, 'users', id);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    return {
      id: userSnap.id,
      ...userSnap.data(),
      password: '', // Password not stored in Firestore
    } as User;
  }
  return null;
};

/**
 * Get all students
 */
export const getStudents = async (): Promise<User[]> => {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('role', '==', 'student'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
    password: '',
  })) as User[];
};

/**
 * Get all instructors
 */
export const getInstructors = async (): Promise<User[]> => {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('role', '==', 'instructor'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
    password: '',
  })) as User[];
};

/**
 * Delete user from Firestore and Firebase Auth
 */
export const deleteUser = async (userId: string): Promise<void> => {
  // Delete user's study logs
  const studyLogsRef = collection(db, 'studyLogs');
  const logsQuery = query(studyLogsRef, where('studentId', '==', userId));
  const logsSnapshot = await getDocs(logsQuery);
  const deleteLogPromises = logsSnapshot.docs.map((logDoc) => deleteDoc(logDoc.ref));
  await Promise.all(deleteLogPromises);
  
  // Remove user from all classes
  const classesRef = collection(db, 'classes');
  const classesSnapshot = await getDocs(classesRef);
  const updateClassPromises = classesSnapshot.docs.map(async (classDoc) => {
    const classData = classDoc.data() as Class;
    if (classData.studentIds && classData.studentIds.includes(userId)) {
      const updatedStudentIds = classData.studentIds.filter((id) => id !== userId);
      await updateDoc(classDoc.ref, { studentIds: updatedStudentIds });
    }
  });
  await Promise.all(updateClassPromises);
  
  // Delete from Firestore
  const userRef = doc(db, 'users', userId);
  await deleteDoc(userRef);
  
  // Note: Deleting from Firebase Auth requires Admin SDK
  // For now, we'll just delete from Firestore
  // The Auth user will remain but won't be able to access the app
};

// ==================== AUTHENTICATION ====================

/**
 * Create user account with Firebase Auth and Firestore
 */
export const createUserAccount = async (
  email: string,
  password: string,
  name: string,
  role: 'student' | 'instructor'
): Promise<User> => {
  try {
    // Create user in Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;

    // Create user document in Firestore directly (not using saveUser to avoid merge issues)
    const userRef = doc(db, 'users', firebaseUser.uid);
    const userData = {
      id: firebaseUser.uid,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      role: role,
      createdAt: Timestamp.now(),
    };

    // Use setDoc without merge to create the document
    await setDoc(userRef, userData);

    // Send email verification
    try {
      await sendEmailVerification(firebaseUser);
      console.log('Verification email sent to:', email);
    } catch (verificationError) {
      console.error('Error sending verification email:', verificationError);
      // Don't fail account creation if verification email fails
    }

    // Wait a moment for Firestore to propagate
    await new Promise(resolve => setTimeout(resolve, 500));

    // Verify the document was created by reading it back
    const verifyRef = doc(db, 'users', firebaseUser.uid);
    const verifySnap = await getDoc(verifyRef);
    
    if (!verifySnap.exists()) {
      throw new Error('Failed to create user document in Firestore');
    }

    // Return user object matching the User type
    const newUser: User = {
      id: firebaseUser.uid,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: '', // Not stored in Firestore
      role,
    };

    return newUser;
  } catch (error: any) {
    console.error('Create user account error:', error);
    if (error.code === 'auth/email-already-in-use') {
      // If email exists in Auth but not in Firestore, we can still create the Firestore document
      // by signing in and creating the document
      try {
        // Try to sign in with the existing Auth account
        const signInResult = await signInWithEmailAndPassword(auth, email, password);
        const existingAuthUser = signInResult.user;
        
        // Check if Firestore document exists
        const existingDoc = await getUserById(existingAuthUser.uid);
        
        if (!existingDoc) {
          // Auth user exists but Firestore document doesn't - create it
          const userRef = doc(db, 'users', existingAuthUser.uid);
          const userData = {
            id: existingAuthUser.uid,
            name: name.trim(),
            email: email.toLowerCase().trim(),
            role: role,
            createdAt: Timestamp.now(),
          };
          await setDoc(userRef, userData);
          
          return {
            id: existingAuthUser.uid,
            name: name.trim(),
            email: email.toLowerCase().trim(),
            password: '',
            role,
          };
        } else {
          throw new Error('Email is already registered');
        }
      } catch (signInError: any) {
        if (signInError.code === 'auth/wrong-password') {
          throw new Error('An account with this email already exists. Please use a different email or contact support.');
        }
        throw new Error('Email is already registered');
      }
    }
    if (error.code === 'permission-denied' || error.message?.includes('permission')) {
      throw new Error('Permission denied. Please check Firestore security rules are published correctly.');
    }
    throw error;
  }
};

/**
 * Hardcoded admin credentials
 * TODO: Move these to environment variables for production
 */
export const ADMIN_EMAIL = 'admin@prep1st.com';
export const ADMIN_PASSWORD = 'admin123'; // Change this to a secure password

/**
 * Authenticate user with Firebase Auth
 */
export const authenticateUser = async (email: string, password: string): Promise<User | null> => {
  try {
    // Check for hardcoded admin credentials first
    if (email.toLowerCase().trim() === ADMIN_EMAIL.toLowerCase() && password === ADMIN_PASSWORD) {
      // For admin, we need to sign in with Firebase Auth to access Firestore
      // First, try to sign in with Firebase Auth (admin account must exist in Firebase Auth)
      try {
        const userCredential = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
        const firebaseUser = userCredential.user;
        
        // Check if admin user document exists in Firestore
        const adminUser = await getUserById(firebaseUser.uid);
        if (adminUser && adminUser.role === 'admin') {
          return adminUser;
        }
        
        // If admin document doesn't exist, create it
        const userRef = doc(db, 'users', firebaseUser.uid);
        const adminUserData = {
          id: firebaseUser.uid,
          name: 'Admin',
          email: ADMIN_EMAIL,
          role: 'admin',
          createdAt: Timestamp.now(),
        };
        await setDoc(userRef, adminUserData);
        
        return {
          id: firebaseUser.uid,
          name: 'Admin',
          email: ADMIN_EMAIL,
          password: '',
          role: 'admin',
        } as User;
      } catch (authError: any) {
        // If admin account doesn't exist in Firebase Auth, create it
        if (authError.code === 'auth/user-not-found') {
          // Create admin account in Firebase Auth
          const userCredential = await createUserWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
          const firebaseUser = userCredential.user;
          
          // Create admin document in Firestore
          const userRef = doc(db, 'users', firebaseUser.uid);
          const adminUserData = {
            id: firebaseUser.uid,
            name: 'Admin',
            email: ADMIN_EMAIL,
            role: 'admin',
            createdAt: Timestamp.now(),
          };
          await setDoc(userRef, adminUserData);
          
          return {
            id: firebaseUser.uid,
            name: 'Admin',
            email: ADMIN_EMAIL,
            password: '',
            role: 'admin',
          } as User;
        }
        // If wrong password, return null
        if (authError.code === 'auth/wrong-password') {
          return null;
        }
        throw authError;
      }
    }

    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;

    // Get user data from Firestore
    const user = await getUserById(firebaseUser.uid);
    return user;
  } catch (error: any) {
    if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
      return null;
    }
    throw error;
  }
};

/**
 * Check if email exists
 */
export const checkEmailExists = async (email: string): Promise<boolean> => {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('email', '==', email.toLowerCase().trim()));
  const snapshot = await getDocs(q);
  return !snapshot.empty;
};

/**
 * Sign out current user
 */
export const signOutUser = async (): Promise<void> => {
  await signOut(auth);
};

/**
 * Send email verification to current user
 */
export const sendVerificationEmail = async (): Promise<void> => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('No user is currently signed in');
  }
  if (user.emailVerified) {
    throw new Error('Email is already verified');
  }
  await sendEmailVerification(user);
};

/**
 * Send password reset email
 * Note: Firebase's sendPasswordResetEmail will silently succeed even if email doesn't exist
 * for security reasons (prevents email enumeration). We'll just send it and show success.
 */
export const sendPasswordReset = async (email: string): Promise<void> => {
  // Normalize email
  const normalizedEmail = email.toLowerCase().trim();
  
  try {
    // Try to send password reset email
    // Firebase will send email if account exists, or silently succeed if it doesn't
    // This prevents attackers from enumerating which emails are registered
    await sendPasswordResetEmail(auth, normalizedEmail);
  } catch (error: any) {
    // Only throw errors for actual failures (network issues, invalid email format, etc.)
    // Not for "user not found" since Firebase handles that silently
    if (error.code === 'auth/invalid-email') {
      throw new Error('Invalid email address format');
    }
    // For other errors, show the Firebase error message
    throw new Error(error.message || 'Failed to send password reset email. Please try again.');
  }
};

/**
 * Check if current user's email is verified
 */
export const isEmailVerified = (): boolean => {
  const user = auth.currentUser;
  return user ? user.emailVerified : false;
};

/**
 * Reload current user to refresh email verification status
 */
export const reloadCurrentUser = async (): Promise<void> => {
  const user = auth.currentUser;
  if (user) {
    await user.reload();
  }
};

// ==================== STUDY LOGS ====================

/**
 * Save study log to Firestore
 */
export const saveStudyLog = async (log: StudyLog): Promise<void> => {
  // Ensure minutes field exists
  if (!log.minutes && log.hours) {
    log.minutes = Math.round(log.hours * 60);
  }
  // Handle backward compatibility
  if (log.imageUri && !log.imageUris) {
    log.imageUris = [log.imageUri];
  }
  if (log.imageUris && log.imageUris.length > 0 && !log.imageUri) {
    log.imageUri = log.imageUris[0];
  }

  // Prepare data for Firestore - remove undefined values
  const firestoreData: any = {
    id: log.id,
    studentId: log.studentId,
    date: log.date,
    hours: log.hours,
    minutes: log.minutes,
    createdAt: Timestamp.fromDate(new Date(log.createdAt || new Date())),
  };

  // Only include optional fields if they have values
  if (log.classId) {
    firestoreData.classId = log.classId;
  }
  if (log.subject) {
    firestoreData.subject = log.subject;
  }
  if (log.notes) {
    firestoreData.notes = log.notes;
  }
  if (log.imageUri) {
    firestoreData.imageUri = log.imageUri;
  }
  if (log.imageUris && log.imageUris.length > 0) {
    firestoreData.imageUris = log.imageUris;
  }
  if (log.instructorFeedback) {
    firestoreData.instructorFeedback = log.instructorFeedback;
  }
  if (log.instructorFeedbackDate) {
    firestoreData.instructorFeedbackDate = log.instructorFeedbackDate;
  }
  if (log.instructorFeedbacks && log.instructorFeedbacks.length > 0) {
    firestoreData.instructorFeedbacks = log.instructorFeedbacks;
  }
  if (log.studentReply) {
    firestoreData.studentReply = log.studentReply;
  }
  if (log.studentReplyDate) {
    firestoreData.studentReplyDate = log.studentReplyDate;
  }
  if (log.studentReplies && log.studentReplies.length > 0) {
    firestoreData.studentReplies = log.studentReplies;
  }
  if (log.studentAcknowledgedAt) {
    firestoreData.studentAcknowledgedAt = log.studentAcknowledgedAt;
  }
  if (log.instructorAcknowledgedAt) {
    firestoreData.instructorAcknowledgedAt = log.instructorAcknowledgedAt;
  }

  const logRef = doc(db, 'studyLogs', log.id);
  await setDoc(logRef, firestoreData, { merge: true });
};

/**
 * Get all study logs
 */
export const getStudyLogs = async (): Promise<StudyLog[]> => {
  const logsRef = collection(db, 'studyLogs');
  const q = query(logsRef, orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as StudyLog;
  });
};

/**
 * Get study logs by student ID
 * Note: Removed orderBy to avoid index requirement - we'll sort in memory
 */
export const getStudyLogsByStudent = async (studentId: string, classId?: string): Promise<StudyLog[]> => {
  const logsRef = collection(db, 'studyLogs');
  let q;
  
  if (classId) {
    q = query(logsRef, where('studentId', '==', studentId), where('classId', '==', classId));
  } else {
    q = query(logsRef, where('studentId', '==', studentId));
  }

  const snapshot = await getDocs(q);
  const logs = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as StudyLog;
  });
  // Sort by createdAt in memory (descending)
  return logs.sort((a, b) => {
    const dateA = new Date(a.createdAt || 0).getTime();
    const dateB = new Date(b.createdAt || 0).getTime();
    return dateB - dateA;
  });
};

/**
 * Get study logs by class ID
 * Note: Removed orderBy to avoid index requirement - we'll sort in memory
 */
export const getStudyLogsByClass = async (classId: string): Promise<StudyLog[]> => {
  const logsRef = collection(db, 'studyLogs');
  const q = query(logsRef, where('classId', '==', classId));
  const snapshot = await getDocs(q);
  const logs = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as StudyLog;
  });
  // Sort by createdAt in memory (descending)
  return logs.sort((a, b) => {
    const dateA = new Date(a.createdAt || 0).getTime();
    const dateB = new Date(b.createdAt || 0).getTime();
    return dateB - dateA;
  });
};

/**
 * Get study logs by student and class
 */
export const getStudyLogsByStudentAndClass = async (studentId: string, classId: string): Promise<StudyLog[]> => {
  return getStudyLogsByStudent(studentId, classId);
};

/**
 * Delete study log
 */
export const deleteStudyLog = async (logId: string): Promise<void> => {
  const logRef = doc(db, 'studyLogs', logId);
  await deleteDoc(logRef);
};

/**
 * Get students with aggregated hours
 */
export const getStudentsWithHours = async (): Promise<StudentWithHours[]> => {
  const students = await getStudents();
  const logs = await getStudyLogs();

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  return students.map((student) => {
    const studentLogs = logs.filter((log) => log.studentId === student.id);
    const totalHours = studentLogs.reduce((sum, log) => sum + log.hours, 0);
    const weeklyLogs = studentLogs.filter(
      (log) => new Date(log.date) >= weekAgo
    );
    const weeklyHours = weeklyLogs.reduce((sum, log) => sum + log.hours, 0);

    return {
      ...student,
      totalHours,
      weeklyHours,
      logs: studentLogs.sort((a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    };
  });
};

// ==================== CLASS MANAGEMENT ====================

/**
 * Get all classes
 * Note: Removed orderBy to avoid index requirement - we'll sort in memory
 */
export const getClasses = async (): Promise<Class[]> => {
  const classesRef = collection(db, 'classes');
  const snapshot = await getDocs(classesRef);
  const classes = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as Class;
  });
  // Sort by createdAt in memory (descending)
  return classes.sort((a, b) => {
    const dateA = new Date(a.createdAt || 0).getTime();
    const dateB = new Date(b.createdAt || 0).getTime();
    return dateB - dateA;
  });
};

/**
 * Get all classes (for admin - alias for getClasses)
 */
export const getAllClasses = async (): Promise<Class[]> => {
  return getClasses();
};

/**
 * Get class by ID
 */
export const getClassById = async (id: string): Promise<Class | null> => {
  const classRef = doc(db, 'classes', id);
  const classSnap = await getDoc(classRef);
  if (classSnap.exists()) {
    const data = classSnap.data();
    return {
      ...data,
      id: classSnap.id,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as Class;
  }
  return null;
};

/**
 * Get class by code
 */
export const getClassByCode = async (code: string): Promise<Class | null> => {
  const classesRef = collection(db, 'classes');
  const q = query(classesRef, where('code', '==', code.trim()));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    const doc = snapshot.docs[0];
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as Class;
  }
  return null;
};

/**
 * Get classes by instructor ID
 * Note: Removed orderBy to avoid index requirement - we'll sort in memory
 */
export const getClassesByInstructor = async (instructorId: string): Promise<Class[]> => {
  const classesRef = collection(db, 'classes');
  const q = query(classesRef, where('instructorId', '==', instructorId));
  const snapshot = await getDocs(q);
  const classes = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as Class;
  });
  // Sort by createdAt in memory (descending)
  return classes.sort((a, b) => {
    const dateA = new Date(a.createdAt || 0).getTime();
    const dateB = new Date(b.createdAt || 0).getTime();
    return dateB - dateA;
  });
};

/**
 * Get classes by student ID
 * Note: Removed orderBy to avoid index requirement - we'll sort in memory
 */
export const getClassesByStudent = async (studentId: string): Promise<Class[]> => {
  const classesRef = collection(db, 'classes');
  const q = query(classesRef, where('studentIds', 'array-contains', studentId));
  const snapshot = await getDocs(q);
  const classes = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    } as Class;
  });
  // Sort by createdAt in memory (descending)
  return classes.sort((a, b) => {
    const dateA = new Date(a.createdAt || 0).getTime();
    const dateB = new Date(b.createdAt || 0).getTime();
    return dateB - dateA;
  });
};

/**
 * Create new class
 */
export const createClass = async (name: string, code: string, instructorId: string): Promise<Class> => {
  // Check if code already exists
  const existingClass = await getClassByCode(code);
  if (existingClass) {
    throw new Error('A class with this code already exists');
  }

  const newClass: Class = {
    id: Date.now().toString(),
    name: name.trim(),
    code: code.trim(),
    instructorId,
    studentIds: [],
    createdAt: new Date().toISOString(),
  };

  const classRef = doc(db, 'classes', newClass.id);
  await setDoc(classRef, {
    ...newClass,
    createdAt: Timestamp.fromDate(new Date(newClass.createdAt)),
  });

  return newClass;
};

/**
 * Join class (add student to class)
 */
export const joinClass = async (classId: string, studentId: string): Promise<void> => {
  const classRef = doc(db, 'classes', classId);
  const classSnap = await getDoc(classRef);

  if (!classSnap.exists()) {
    throw new Error('Class not found');
  }

  const classData = classSnap.data() as Class;
  if (!classData.studentIds.includes(studentId)) {
    await updateDoc(classRef, {
      studentIds: arrayUnion(studentId),
    });
  }
};

/**
 * Leave class (remove student from class)
 */
export const leaveClass = async (classId: string, studentId: string): Promise<void> => {
  const classRef = doc(db, 'classes', classId);
  const classSnap = await getDoc(classRef);

  if (!classSnap.exists()) {
    throw new Error('Class not found');
  }

  await updateDoc(classRef, {
    studentIds: arrayRemove(studentId),
  });
};

/**
 * Delete class
 */
export const deleteClass = async (classId: string): Promise<void> => {
  const classRef = doc(db, 'classes', classId);
  await deleteDoc(classRef);
};

/**
 * Delete class and optionally delete all students in the class
 */
export const deleteClassAndStudents = async (classId: string, deleteStudents: boolean): Promise<void> => {
  const classRef = doc(db, 'classes', classId);
  const classSnap = await getDoc(classRef);
  
  if (!classSnap.exists()) {
    throw new Error('Class not found');
  }
  
  const classData = classSnap.data() as Class;
  
  // If deleteStudents is true, delete all student user documents
  if (deleteStudents && classData.studentIds.length > 0) {
    for (const studentId of classData.studentIds) {
      await deleteUser(studentId);
    }
  }
  
  // Delete the class
  await deleteDoc(classRef);
};

// ==================== SESSION MANAGEMENT ====================

/**
 * Get current user from Firebase Auth
 */
export const getCurrentUser = async (): Promise<User | null> => {
  // Wait a bit to ensure auth state is fully established
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const firebaseUser = auth.currentUser;
  if (!firebaseUser) {
    return null;
  }
  
  try {
    // Use getDoc directly to get better error messages
    const userRef = doc(db, 'users', firebaseUser.uid);
    const userSnap = await getDoc(userRef);
    
    if (!userSnap.exists()) {
      console.warn('Firebase Auth user exists but Firestore document not found:', firebaseUser.uid);
      // If it's the admin email, create the admin document
      if (firebaseUser.email === ADMIN_EMAIL) {
        const adminUserData = {
          id: firebaseUser.uid,
          name: 'Admin',
          email: ADMIN_EMAIL,
          role: 'admin',
          createdAt: Timestamp.now(),
        };
        await setDoc(userRef, adminUserData);
        return {
          id: firebaseUser.uid,
          name: 'Admin',
          email: ADMIN_EMAIL,
          password: '',
          role: 'admin',
        } as User;
      }
      return null;
    }
    
    const data = userSnap.data();
    return {
      id: userSnap.id,
      ...data,
      password: '', // Password not stored in Firestore
    } as User;
  } catch (error: any) {
    console.error('Error getting current user:', error);
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    console.error('Current user UID:', firebaseUser.uid);
    
    if (error.code === 'permission-denied' || error.code === 'permissions-denied') {
      console.error('PERMISSION DENIED - Check Firestore rules allow reading users/{userId} where userId == auth.uid');
      // Permission error - return null to let AuthContext handle it
      return null;
    }
    throw error;
  }
};

/**
 * Set current user (for compatibility - Firebase Auth handles this)
 */
export const setCurrentUser = async (user: User | null): Promise<void> => {
  // Firebase Auth handles session management
  // This is kept for compatibility with existing code
};

// ==================== SAMPLE DATA INITIALIZATION ====================

/**
 * Initialize sample data (for development/testing)
 */
export const initializeSampleData = async (): Promise<void> => {
  // Check if users already exist
  const existingUsers = await getUsers();
  if (existingUsers.length > 0) {
    return; // Already initialized
  }

  // Create sample users with Firebase Auth
  const sampleUsers = [
    { name: 'John Doe', email: 'john@prep1st.com', password: 'password123', role: 'student' as const },
    { name: 'Jane Smith', email: 'jane@prep1st.com', password: 'password123', role: 'student' as const },
    { name: 'Instructor', email: 'instructor@prep1st.com', password: 'password123', role: 'instructor' as const },
  ];

  for (const userData of sampleUsers) {
    try {
      await createUserAccount(userData.email, userData.password, userData.name, userData.role);
    } catch (error) {
      console.error(`Error creating sample user ${userData.email}:`, error);
    }
  }
};

