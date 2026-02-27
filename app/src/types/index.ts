export type UserRole = 'student' | 'instructor';

export interface User {
  id: string;
  name: string;
  email: string;
  password: string; // In production, this should be hashed
  role: UserRole;
}

export interface StudyLog {
  id: string;
  studentId: string;
  date: string; // ISO date string
  hours: number; // Stored as decimal hours (e.g., 0.25 for 15 minutes)
  minutes: number; // Total minutes studied
  imageUri?: string; // URI of uploaded image (for backward compatibility)
  imageUris?: string[]; // Array of image URIs for multiple images
  subject?: string;
  notes?: string;
  createdAt: string; // ISO timestamp
  classId?: string; // Optional class ID to associate log with a class
  instructorFeedback?: string; // Legacy: first/last feedback (kept for backward compatibility)
  instructorFeedbackDate?: string;
  instructorFeedbacks?: Array<{ text: string; date: string }>; // Multiple instructor feedbacks
  studentReply?: string; // Legacy: first/last reply (kept for backward compatibility)
  studentReplyDate?: string;
  studentReplies?: Array<{ text: string; date: string }>; // Multiple student replies
  studentAcknowledgedAt?: string; // When student acknowledged instructor feedback
  instructorAcknowledgedAt?: string; // When instructor acknowledged upload/reply
}

export interface Class {
  id: string;
  name: string;
  code: string; // 4-digit code
  instructorId: string;
  studentIds: string[]; // Array of student IDs in the class
  createdAt: string; // ISO timestamp
}

export interface StudentWithHours extends User {
  totalHours: number;
  weeklyHours: number;
  logs: StudyLog[];
}

