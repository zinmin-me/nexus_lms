import { get, post } from './client';

export enum SkillLevel {
  BEGINNER = 'Beginner',
  INTERMEDIATE = 'Intermediate',
  ADVANCED = 'Advanced',
}

export enum ImprovementType {
  SIMPLER = 'simpler',
  ADVANCED = 'advanced',
  PRACTICAL = 'practical',
}

export interface GenerateCourseRequest {
  courseTopic: string;
  targetAudience: string;
  skillLevel: SkillLevel;
  language: string;
  existingContent?: string;
  improvementType?: ImprovementType;
}

export interface Lesson {
  lesson_title: string;
  lesson_objective: string;
  estimated_duration: number;
}

export interface Section {
  section_title: string;
  section_description: string;
  lessons: Lesson[];
}

export interface CourseImage {
  prompt: string;
  style: string;
  aspect_ratio: string;
  primary_colors: string[];
}

export interface CourseGenerationResponse {
  course_title: string;
  course_description: string;
  learning_outcomes: string[];
  course_image?: CourseImage;
  sections: Section[];
  thumbnail_image_url?: string; // Optional AI-generated thumbnail image URL (generated from course_image)
  suggested_category?: string; // Optional AI-suggested category name
}

/** Student Q&A: ask a question about the current course/lesson. */
export interface AskQuestionRequest {
  courseId: string;
  lessonId: string;
  message: string;
  sessionId?: string;
}

export interface AskQuestionResponse {
  reply: string;
  sessionId: string;
  messageId: string;
}

/** Student Q&A: chat session history. */
export interface ChatSessionHistory {
  sessionId: string;
  courseId: string;
  messages: { role: string; message: string; createdAt: string }[];
}

export const aiApi = {
  generateCourse: (
    data: GenerateCourseRequest,
  ): Promise<CourseGenerationResponse> => {
    return post<CourseGenerationResponse, GenerateCourseRequest>(
      '/ai/course-generate',
      data,
    );
  },

  /** Student: ask a question about course/lesson content. */
  ask: (data: AskQuestionRequest): Promise<AskQuestionResponse> => {
    return post<AskQuestionResponse, AskQuestionRequest>('/ai/ask', data);
  },

  /** Student: get chat session history. */
  getSessionHistory: (sessionId: string): Promise<ChatSessionHistory> => {
    return get<ChatSessionHistory>(`/ai/chat/session/${sessionId}`);
  },
};
