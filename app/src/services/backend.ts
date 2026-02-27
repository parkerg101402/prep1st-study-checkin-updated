/**
 * Backend Service Abstraction Layer
 * 
 * This module provides a unified interface for data operations,
 * automatically switching between local storage (AsyncStorage) and
 * Firebase based on the EXPO_PUBLIC_BACKEND_SERVICE environment variable.
 */

import { User, StudyLog, Class, StudentWithHours } from '../types';

// Import local storage functions
import * as localStorage from '../utils/storage';

// Import Firebase functions
import * as firebaseBackend from './firebaseBackend';
import { auth } from './firebase';

// Use Firebase only when configured AND initialized (Expo Go without .env uses local)
const BACKEND_SERVICE = process.env.EXPO_PUBLIC_BACKEND_SERVICE || 'local';
const useFirebase = BACKEND_SERVICE === 'firebase' && !!auth;

// Re-export helper function (same for both backends)
export const getLocalDateString = localStorage.getLocalDateString;

// ==================== IMAGE STORAGE ====================

export const saveImagesPermanently = async (imageUris: string[], userId?: string): Promise<string[]> => {
  if (useFirebase && userId) {
    return firebaseBackend.saveImagesPermanently(imageUris, userId);
  }
  return localStorage.saveImagesPermanently(imageUris);
};

// ==================== USER MANAGEMENT ====================

export const saveUser = async (user: User): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.saveUser(user);
  }
  return localStorage.saveUser(user);
};

export const getUsers = async (): Promise<User[]> => {
  if (useFirebase) {
    return firebaseBackend.getUsers();
  }
  return localStorage.getUsers();
};

export const getUserById = async (id: string): Promise<User | null> => {
  if (useFirebase) {
    return firebaseBackend.getUserById(id);
  }
  return localStorage.getUserById(id);
};

export const getStudents = async (): Promise<User[]> => {
  if (useFirebase) {
    return firebaseBackend.getStudents();
  }
  return localStorage.getStudents();
};

export const getInstructors = async (): Promise<User[]> => {
  if (useFirebase) {
    return firebaseBackend.getInstructors();
  }
  const users = await localStorage.getUsers();
  return users.filter((u) => u.role === 'instructor');
};

export const deleteUser = async (userId: string): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.deleteUser(userId);
  }
  // For local storage, we'd need to implement this
  throw new Error('Delete user not implemented for local storage');
};

// ==================== AUTHENTICATION ====================

/**
 * Hardcoded admin credentials (for local storage backend)
 * TODO: Move these to environment variables for production
 */
const ADMIN_EMAIL = 'admin@prep1st.com';
const ADMIN_PASSWORD = 'admin123'; // Change this to a secure password

export const authenticateUser = async (email: string, password: string): Promise<User | null> => {
  // For Firebase, let firebaseBackend handle admin authentication (it will sign in with Firebase Auth)
  if (useFirebase) {
    return firebaseBackend.authenticateUser(email, password);
  }
  
  // For local storage, handle admin credentials
  if (email.toLowerCase().trim() === ADMIN_EMAIL.toLowerCase() && password === ADMIN_PASSWORD) {
    return {
      id: 'admin-user-id',
      name: 'Admin',
      email: ADMIN_EMAIL,
      password: '',
      role: 'admin',
    } as User;
  }
  
  return localStorage.authenticateUser(email, password);
};

export const createUserAccount = async (
  email: string,
  password: string,
  name: string,
  role: 'student' | 'instructor'
): Promise<User> => {
  if (useFirebase) {
    return firebaseBackend.createUserAccount(email, password, name, role);
  }
  // For local storage, create user directly
  const newUser: User = {
    id: Date.now().toString(),
    name,
    email,
    password, // Local storage keeps password (not secure, but for development)
    role,
  };
  await localStorage.saveUser(newUser);
  return newUser;
};

export const checkEmailExists = async (email: string): Promise<boolean> => {
  if (useFirebase) {
    return firebaseBackend.checkEmailExists(email);
  }
  return localStorage.checkEmailExists(email);
};

export const signOutUser = async (): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.signOutUser();
  }
  // For local storage, just clear current user
  await localStorage.setCurrentUser(null);
};

export const sendVerificationEmail = async (): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.sendVerificationEmail();
  }
  throw new Error('Email verification not supported for local storage');
};

export const sendPasswordReset = async (email: string): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.sendPasswordReset(email);
  }
  throw new Error('Password reset not supported for local storage');
};

export const isEmailVerified = (): boolean => {
  if (useFirebase) {
    return firebaseBackend.isEmailVerified();
  }
  return true; // For local storage, assume verified
};

export const reloadCurrentUser = async (): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.reloadCurrentUser();
  }
};

// ==================== STUDY LOGS ====================

export const saveStudyLog = async (log: StudyLog): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.saveStudyLog(log);
  }
  return localStorage.saveStudyLog(log);
};

export const getStudyLogs = async (): Promise<StudyLog[]> => {
  if (useFirebase) {
    return firebaseBackend.getStudyLogs();
  }
  return localStorage.getStudyLogs();
};

export const getStudyLogsByStudent = async (studentId: string, classId?: string): Promise<StudyLog[]> => {
  if (useFirebase) {
    return firebaseBackend.getStudyLogsByStudent(studentId, classId);
  }
  if (classId) {
    return localStorage.getStudyLogsByStudentAndClass(studentId, classId);
  }
  return localStorage.getStudyLogsByStudent(studentId);
};

export const getStudyLogsByClass = async (classId: string): Promise<StudyLog[]> => {
  if (useFirebase) {
    return firebaseBackend.getStudyLogsByClass(classId);
  }
  return localStorage.getStudyLogsByClass(classId);
};

export const getStudyLogsByStudentAndClass = async (studentId: string, classId: string): Promise<StudyLog[]> => {
  if (useFirebase) {
    return firebaseBackend.getStudyLogsByStudentAndClass(studentId, classId);
  }
  return localStorage.getStudyLogsByStudentAndClass(studentId, classId);
};

export const deleteStudyLog = async (logId: string): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.deleteStudyLog(logId);
  }
  return localStorage.deleteStudyLog(logId);
};

export const getStudentsWithHours = async (): Promise<StudentWithHours[]> => {
  if (useFirebase) {
    return firebaseBackend.getStudentsWithHours();
  }
  return localStorage.getStudentsWithHours();
};

// ==================== CLASS MANAGEMENT ====================

export const getClasses = async (): Promise<Class[]> => {
  if (useFirebase) {
    return firebaseBackend.getAllClasses();
  }
  // For local storage, get all classes
  const allUsers = await localStorage.getUsers();
  const instructors = allUsers.filter((u) => u.role === 'instructor');
  const allClasses: Class[] = [];
  for (const instructor of instructors) {
    const classes = await localStorage.getClassesByInstructor(instructor.id);
    allClasses.push(...classes);
  }
  return allClasses;
};

export const getClassById = async (id: string): Promise<Class | null> => {
  if (useFirebase) {
    return firebaseBackend.getClassById(id);
  }
  return localStorage.getClassById(id);
};

export const getClassByCode = async (code: string): Promise<Class | null> => {
  if (useFirebase) {
    return firebaseBackend.getClassByCode(code);
  }
  return localStorage.getClassByCode(code);
};

export const getClassesByInstructor = async (instructorId: string): Promise<Class[]> => {
  if (useFirebase) {
    return firebaseBackend.getClassesByInstructor(instructorId);
  }
  return localStorage.getClassesByInstructor(instructorId);
};

export const getClassesByStudent = async (studentId: string): Promise<Class[]> => {
  if (useFirebase) {
    return firebaseBackend.getClassesByStudent(studentId);
  }
  return localStorage.getClassesByStudent(studentId);
};

export const createClass = async (name: string, code: string, instructorId: string): Promise<Class> => {
  if (useFirebase) {
    return firebaseBackend.createClass(name, code, instructorId);
  }
  return localStorage.createClass(name, code, instructorId);
};

export const joinClass = async (classId: string, studentId: string): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.joinClass(classId, studentId);
  }
  return localStorage.joinClass(classId, studentId);
};

export const leaveClass = async (classId: string, studentId: string): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.leaveClass(classId, studentId);
  }
  return localStorage.leaveClass(classId, studentId);
};

export const deleteClass = async (classId: string): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.deleteClass(classId);
  }
  return localStorage.deleteClass(classId);
};

export const deleteClassAndStudents = async (classId: string, deleteStudents: boolean): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.deleteClassAndStudents(classId, deleteStudents);
  }
  // For local storage
  if (deleteStudents) {
    const classData = await localStorage.getClassById(classId);
    if (classData) {
      for (const studentId of classData.studentIds) {
        // Would need deleteUser implementation for local storage
      }
    }
  }
  return localStorage.deleteClass(classId);
};

// ==================== SESSION MANAGEMENT ====================

export const getCurrentUser = async (): Promise<User | null> => {
  if (useFirebase) {
    return firebaseBackend.getCurrentUser();
  }
  return localStorage.getCurrentUser();
};

export const setCurrentUser = async (user: User | null): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.setCurrentUser(user);
  }
  return localStorage.setCurrentUser(user);
};

// ==================== INITIALIZATION ====================

export const initializeSampleData = async (): Promise<void> => {
  if (useFirebase) {
    return firebaseBackend.initializeSampleData();
  }
  return localStorage.initializeSampleData();
};

