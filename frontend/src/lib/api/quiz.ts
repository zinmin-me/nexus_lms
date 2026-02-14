import { get, post } from './client';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';
export type QuizQuestionType = 'mcq' | 'true_false' | 'short_answer';

export interface GenerateQuizRequest {
  courseId: string;
  questionCount: number;
  difficulty: QuizDifficulty;
  questionTypes?: QuizQuestionType[];
}

export interface GeneratedQuizOption {
  optionText: string;
  isCorrect: boolean;
}

export interface GeneratedQuizQuestion {
  type: QuizQuestionType;
  questionText: string;
  correctAnswer: string;
  options?: GeneratedQuizOption[];
}

export interface GeneratedQuizResponse {
  title: string;
  questions: GeneratedQuizQuestion[];
}

export interface QuizOptionDto {
  id?: string;
  optionText: string;
  isCorrect?: boolean;
  order?: number;
}

export interface QuizQuestionDto {
  id?: string;
  type: QuizQuestionType;
  questionText: string;
  correctAnswer: string;
  order?: number;
  options?: QuizOptionDto[];
}

export interface SaveQuizRequest {
  courseId: string;
  lessonId?: string; // Omit for course-level quiz
  title: string;
  questions: QuizQuestionDto[];
}

export interface QuizQuestionWithOptions {
  id: string;
  type: string;
  questionText: string;
  correctAnswer?: string; // Omitted in student response (sanitized)
  order: number;
  options?: { id: string; optionText: string; isCorrect?: boolean; order: number }[];
}

export interface QuizResponse {
  id: string;
  courseId: string;
  lessonId: string;
  title: string;
  createdAt: string;
  questions: QuizQuestionWithOptions[];
}

export interface SubmitQuizRequest {
  quizId: string;
  answers: Record<string, string>;
}

export interface SubmitQuizResponse {
  score: number;
  totalQuestions: number;
  attemptId: string;
}

export const quizApi = {
  /** Instructor: generate quiz from lesson using AI. */
  generateQuiz: (data: GenerateQuizRequest): Promise<GeneratedQuizResponse> =>
    post<GeneratedQuizResponse, GenerateQuizRequest>('/ai/generate-quiz', data),

  /** Instructor: get quiz by lesson ID. */
  getByLesson: (lessonId: string): Promise<{ quiz: QuizResponse | null }> =>
    get<{ quiz: QuizResponse | null }>(`/quiz/lesson/${lessonId}`),

  /** Instructor: get course-level quiz by course ID. */
  getByCourse: (courseId: string): Promise<{ quiz: QuizResponse | null }> =>
    get<{ quiz: QuizResponse | null }>(`/quiz/course/${courseId}`),

  /** Instructor: get quiz attempts/results for a course. */
  getCourseAttempts: (
    courseId: string,
  ): Promise<{
    attempts: Array<{
      id: string;
      quizId: string;
      quizTitle: string;
      isCourseQuiz: boolean;
      studentId: string;
      studentName: string;
      studentEmail: string;
      score: number;
      totalQuestions: number;
      submittedAt: string;
      answers: Record<string, string>;
      questionDetails?: Array<{
        questionText: string;
        studentAnswer: string;
        correctAnswer: string;
      }>;
    }>;
  }> => get(`/quiz/course/${courseId}/attempts`),

  /** Instructor: save quiz (create or replace). */
  saveQuiz: (data: SaveQuizRequest): Promise<QuizResponse> =>
    post<QuizResponse, SaveQuizRequest>('/quiz/save', data),

  /** Student: get course quiz (only after all lessons completed). No correct answers. */
  getCourseQuizForStudent: (courseId: string): Promise<{ quiz: QuizResponse | null }> =>
    get<{ quiz: QuizResponse | null }>(`/student/courses/${courseId}/quiz`),

  /** Student: get quiz for lesson (only after lesson completed). No correct answers. */
  getQuizForStudent: (
    courseId: string,
    lessonId: string,
  ): Promise<{ quiz: QuizResponse | null }> =>
    get<{ quiz: QuizResponse | null }>(
      `/student/courses/${courseId}/lessons/${lessonId}/quiz`,
    ),

  /** Student: submit quiz attempt. */
  submitQuiz: (data: SubmitQuizRequest): Promise<SubmitQuizResponse> =>
    post<SubmitQuizResponse, SubmitQuizRequest>('/student/quiz/submit', data),

  /** Student: get my attempts for a quiz. */
  getAttempts: (quizId: string): Promise<{ attempts: { score: number; totalQuestions: number; submittedAt: string }[] }> =>
    get(`/student/quiz/${quizId}/attempts`),
};
