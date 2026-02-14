import { get, post, patch, del } from './client';

export interface Section {
  id: string;
  title: string;
  description?: string;
  order: number;
  isPublished: boolean;
  isLocked: boolean;
  unlockAt?: string;
  courseId: string;
  lessonCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentSection extends Section {
  progress: {
    progress: number;
    completedLessons: number;
    totalLessons: number;
    completedAt?: string;
  };
  lessons: Array<{
    id: string;
    title: string;
    order: number;
    type: string;
    isPreview: boolean;
  }>;
}

export interface CreateSectionDto {
  title: string;
  description?: string;
  order?: number;
  isPublished?: boolean;
  isLocked?: boolean;
  unlockAt?: string;
}

export interface UpdateSectionDto {
  title?: string;
  description?: string;
  order?: number;
  isPublished?: boolean;
  isLocked?: boolean;
  unlockAt?: string | null;
}

export interface ReorderSectionsDto {
  courseId: string;
  sections: Array<{ sectionId: string; order: number }>;
}

export const sectionsApi = {
  // Instructor APIs
  getInstructorSections: (courseId: string): Promise<Section[]> => {
    return get<Section[]>(`/instructor/courses/${courseId}/sections`);
  },

  createSection: (courseId: string, dto: CreateSectionDto): Promise<Section> => {
    return post<Section, CreateSectionDto>(`/instructor/courses/${courseId}/sections`, dto);
  },

  updateSection: (courseId: string, sectionId: string, dto: UpdateSectionDto): Promise<Section> => {
    return patch<Section, UpdateSectionDto>(`/instructor/courses/${courseId}/sections/${sectionId}`, dto);
  },

  reorderSections: (courseId: string, sections: Array<{ sectionId: string; order: number }>): Promise<Section[]> => {
    return post<Section[], { sections: Array<{ sectionId: string; order: number }> }>(`/instructor/courses/${courseId}/sections/reorder`, { sections });
  },

  deleteSection: (courseId: string, sectionId: string): Promise<{ message: string }> => {
    return del<{ message: string }>(`/instructor/courses/${courseId}/sections/${sectionId}`);
  },

  // Student APIs
  getStudentSections: (courseId: string): Promise<StudentSection[]> => {
    return get<StudentSection[]>(`/student/courses/${courseId}/sections`);
  },

  getStudentSectionLessons: (courseId: string, sectionId: string): Promise<{ section: StudentSection }> => {
    return get<{ section: StudentSection }>(`/student/courses/${courseId}/sections/${sectionId}/lessons`);
  },

  // Admin APIs
  getAllSections: (): Promise<Section[]> => {
    return get<Section[]>('/admin/sections');
  },

  overrideSection: (sectionId: string, dto: { isPublished?: boolean; isLocked?: boolean }): Promise<Section> => {
    return patch<Section, { isPublished?: boolean; isLocked?: boolean }>(`/admin/sections/${sectionId}/override`, dto);
  },
};
