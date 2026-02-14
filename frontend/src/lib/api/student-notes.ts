import { get, post, put, del } from './client';

export interface StudentNote {
  id: string;
  studentId: string;
  lessonId: string;
  enrollmentId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaveNoteDto {
  content: string;
}

export const studentNotesApi = {
  getLessonNote: (lessonId: string): Promise<StudentNote | null> => {
    return get<StudentNote | null>(`/student/notes/lesson/${lessonId}`);
  },

  saveLessonNote: (lessonId: string, content: string): Promise<StudentNote> => {
    return post<StudentNote, SaveNoteDto>(`/student/notes/lesson/${lessonId}`, { content });
  },

  updateLessonNote: (lessonId: string, content: string): Promise<StudentNote> => {
    return put<StudentNote, SaveNoteDto>(`/student/notes/lesson/${lessonId}`, { content });
  },

  getCourseNotes: (courseId: string): Promise<StudentNote[]> => {
    return get<StudentNote[]>(`/student/notes/course/${courseId}`);
  },

  deleteNote: (noteId: string): Promise<{ message: string }> => {
    return del<{ message: string }>(`/student/notes/${noteId}`);
  },
};
