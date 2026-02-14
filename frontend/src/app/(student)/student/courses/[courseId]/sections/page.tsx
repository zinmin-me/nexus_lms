'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import { sectionsApi, type StudentSection } from '@/lib/api/sections';
import { coursesApi, type Course } from '@/lib/api/courses';
import { quizApi } from '@/lib/api/quiz';
import { CourseQuizModal } from '@/components/student/course-quiz-modal';
import { format } from 'date-fns';
import Link from 'next/link';
import { RichTextRenderer } from '@/components/editor/rich-text-renderer';

export default function StudentCourseSectionsPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useTranslation();
  const courseId = params.courseId as string;
  const { user, isLoading: authLoading } = useAuth();
  const [sections, setSections] = useState<StudentSection[]>([]);
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [canTakeQuiz, setCanTakeQuiz] = useState(false);
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [quizCompleted, setQuizCompleted] = useState(false);

  useEffect(() => {
    if (!authLoading && user?.role === 'student' && courseId) {
      void fetchData();
      void checkCourseQuiz();
    }
  }, [user, authLoading, courseId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [sectionsData, courseData] = await Promise.all([
        sectionsApi.getStudentSections(courseId),
        coursesApi.getById(courseId),
      ]);
      setSections(sectionsData.sort((a, b) => a.order - b.order));
      setCourse(courseData);
      // Expand first section by default
      if (sectionsData.length > 0) {
        setExpandedSections(new Set([sectionsData[0].id]));
      }
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load sections';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const checkCourseQuiz = async () => {
    try {
      const res = await quizApi.getCourseQuizForStudent(courseId);
      if (!res.quiz) {
        setCanTakeQuiz(false);
        setQuizCompleted(false);
        return;
      }
      setCanTakeQuiz(true);

      // Check if student has at least one attempt for this quiz
      try {
        const attemptsRes = await quizApi.getAttempts(res.quiz.id);
        const hasAttempt = (attemptsRes.attempts?.length ?? 0) > 0;
        setQuizCompleted(hasAttempt);
      } catch {
        setQuizCompleted(false);
      }
    } catch {
      setCanTakeQuiz(false);
      setQuizCompleted(false);
    }
  };

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(sectionId)) {
        newSet.delete(sectionId);
      } else {
        newSet.add(sectionId);
      }
      return newSet;
    });
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        {t('panel.loadingCourseContent')}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Error: {error}
      </div>
    );
  }

  if (!user || user.role !== 'student') {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Access Denied: Only students can view this page.
      </div>
    );
  }

  const firstLesson = (() => {
    for (const section of sections) {
      const locked = section.isLocked && (!section.unlockAt || new Date(section.unlockAt) > new Date());
      if (locked || !section.lessons?.length) continue;
      return section.lessons[0];
    }
    return null;
  })();

  return (
    <div>
      <div className="mb-6">
        <button
          onClick={() => router.push('/student/courses')}
          className="mb-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
        >
          {t('panel.back')}
        </button>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
          {course?.title || t('panel.courseContent')}
        </h1>
        {(firstLesson || canTakeQuiz) && (
          <div className="mt-4 flex flex-wrap gap-3">
            {firstLesson && (
              <Link
                href={`/student/courses/${courseId}/lessons/${firstLesson.id}`}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                {t('panel.continueLearning')}
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            )}
            {canTakeQuiz && (
              <button
                type="button"
                onClick={() => {
                  if (!quizCompleted) setQuizModalOpen(true);
                }}
                disabled={quizCompleted}
                className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors ${
                  quizCompleted
                    ? 'cursor-default bg-slate-400 dark:bg-slate-600'
                    : 'bg-amber-500 hover:bg-amber-600'
                }`}
              >
                {quizCompleted && (
                  <span className="text-xs font-semibold text-emerald-300">
                    ✓
                  </span>
                )}
                {t('panel.quiz', 'Quiz')}
              </button>
            )}
          </div>
        )}
      </div>

      {sections.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-slate-600 dark:text-slate-400">
            {t('panel.noSectionsAvailable')}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sections.map((section) => {
            const isExpanded = expandedSections.has(section.id);
            const isLocked = section.isLocked && (!section.unlockAt || new Date(section.unlockAt) > new Date());
            const progress = section.progress.progress;

            return (
              <div
                key={section.id}
                className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  onClick={() => toggleSection(section.id)}
                  className="w-full px-6 py-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                          {section.order}. {section.title}
                        </h3>
                        {isLocked && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                            🔒 {t('panel.locked')}
                            {section.unlockAt && (
                              <span>
                                ({t('panel.unlocks')} {format(new Date(section.unlockAt), 'MMM d, yyyy')})
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                      {section.description && (
                        <div className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                          <RichTextRenderer content={section.description} />
                        </div>
                      )}
                      <div className="mt-3 flex items-center gap-4">
                        <div className="flex-1">
                          <div className="mb-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                            <span>{t('panel.progress')}</span>
                            <span>{progress}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                            <div
                              className="h-full bg-blue-600 transition-all dark:bg-blue-500"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">
                          {section.progress.completedLessons} / {section.progress.totalLessons} {t('panel.lessons')}
                        </div>
                      </div>
                    </div>
                    <div className="ml-4">
                      <svg
                        className={`h-5 w-5 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''
                          }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-800">
                    {isLocked ? (
                      <div className="py-8 text-center text-slate-600 dark:text-slate-400">
                        <p className="mb-2 font-medium">{t('panel.sectionLocked')}</p>
                        {section.unlockAt && (
                          <p className="text-sm">
                            {t('panel.availableOn')} {format(new Date(section.unlockAt), 'MMMM d, yyyy')}
                          </p>
                        )}
                      </div>
                    ) : section.lessons.length === 0 ? (
                      <p className="py-4 text-sm text-slate-500">
                        {t('panel.noLessonsInSection')}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {section.lessons.map((lesson) => (
                          <Link
                            key={lesson.id}
                            href={`/student/courses/${courseId}/lessons/${lesson.id}`}
                            className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-3 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                                {lesson.order}.
                              </span>
                              <div>
                                <p className="font-medium text-slate-900 dark:text-slate-50">
                                  {lesson.title}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {lesson.type.charAt(0).toUpperCase() + lesson.type.slice(1)}
                                  {lesson.isPreview && ` • ${t('panel.preview')}`}
                                </p>
                              </div>
                            </div>
                            <svg
                              className="h-5 w-5 text-slate-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 5l7 7-7 7"
                              />
                            </svg>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <CourseQuizModal
        courseId={courseId}
        courseTitle={course?.title}
        open={quizModalOpen}
        onClose={() => setQuizModalOpen(false)}
        onSubmitted={() => {
          setQuizModalOpen(false);
          void checkCourseQuiz();
        }}
      />
    </div>
  );
}
