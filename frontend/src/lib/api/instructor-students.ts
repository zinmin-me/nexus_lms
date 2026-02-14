import { get } from './client';

export interface CourseStudent {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  enrollmentDate: string;
  progress: number;
  lastActivity?: string;
  status: string;
}

export interface MyStudent {
  studentId: string;
  studentName: string;
  studentEmail: string;
  courses: Array<{
    courseId: string;
    courseTitle: string;
    enrollmentId: string;
    progress: number;
    enrollmentDate: string;
    lastActivity?: string;
  }>;
  totalEnrollments: number;
}

export interface StudentProgress {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string;
  courseTitle: string;
  overallProgress: number;
  enrollmentDate: string;
  lastActivity?: string;
  lessonProgress: Array<{
    lessonId: string;
    lessonTitle: string;
    status: string;
    watchPercentage: number;
    watchDurationSeconds: number;
    startedAt?: string;
    completedAt?: string;
    lastAccessedAt?: string;
  }>;
}

export const instructorStudentsApi = {
  getAllMyStudents: (): Promise<MyStudent[]> => {
    return get<MyStudent[]>('/instructor/students');
  },

  getCourseStudents: (courseId: string): Promise<CourseStudent[]> => {
    return get<CourseStudent[]>(`/instructor/students/courses/${courseId}`);
  },

  getStudentProgress: (
    studentId: string,
    courseId: string,
  ): Promise<StudentProgress> => {
    return get<StudentProgress>(
      `/instructor/students/${studentId}/progress/${courseId}`,
    );
  },
};
