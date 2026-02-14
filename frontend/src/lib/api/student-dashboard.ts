import { get } from './client';

export interface ContinueLearning {
  courseId: string;
  courseTitle: string;
  courseThumbnail?: string;
  enrollmentId: string;
  progress: number;
  lastLessonId?: string;
  lastLessonTitle?: string;
  lastSectionId?: string;
  lastAccessedAt?: string;
  hasProgress: boolean;
}

export interface CourseCard {
  courseId: string;
  courseTitle: string;
  courseThumbnail?: string;
  enrollmentId: string;
  progress: number;
  status: 'in_progress' | 'not_started' | 'completed';
  lastAccessedAt?: string;
  completedAt?: string;
  canTakeQuiz?: boolean;
  quizCompleted?: boolean;
  courseQuizId?: string;
}

export interface ProgressAchievement {
  overallCompletionPercent: number;
  completedCoursesCount: number;
  totalEnrolledCourses: number;
  certificatesEarned: number;
  totalLessonsCompleted: number;
  totalLessonsEnrolled: number;
}

export interface LearningReminder {
  courseId: string;
  courseTitle: string;
  courseThumbnail?: string;
  enrollmentId: string;
  daysSinceLastAccess: number;
  nextLessonId?: string;
  nextLessonTitle?: string;
  message: string;
}

export interface DashboardNotification {
  id: string;
  type: 'announcement' | 'new_lesson' | 'instructor_reply' | 'system';
  title: string;
  message: string;
  courseId?: string;
  courseTitle?: string;
  timestamp: string;
  isRead: boolean;
  priority: 'high' | 'medium' | 'low';
}

export interface StudentDashboardData {
  continueLearning: ContinueLearning | null;
  myCourses: {
    inProgress: CourseCard[];
    notStarted: CourseCard[];
    completed: CourseCard[];
  };
  progressAchievements: ProgressAchievement;
  learningReminders: LearningReminder[];
  notifications: DashboardNotification[];
}

export const studentDashboardApi = {
  getDashboard: (): Promise<StudentDashboardData> => {
    return get<StudentDashboardData>('/student/dashboard');
  },
};
