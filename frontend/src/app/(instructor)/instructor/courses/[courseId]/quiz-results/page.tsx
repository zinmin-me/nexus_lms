'use client';

import { useEffect, useState, Fragment } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import { coursesApi, type Course } from '@/lib/api/courses';
import { quizApi } from '@/lib/api/quiz';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';

type QuestionDetail = {
  questionText: string;
  studentAnswer: string;
  correctAnswer: string;
};

type AttemptItem = {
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
  questionDetails?: QuestionDetail[];
};

export default function InstructorQuizResultsPage() {
  const params = useParams();
  const { t } = useTranslation();
  const courseId = params.courseId as string;
  const { user, isLoading: authLoading } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [attempts, setAttempts] = useState<AttemptItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor' && courseId) {
      void fetchData();
    }
  }, [user, authLoading, courseId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [courseData, attemptsData] = await Promise.all([
        coursesApi.getById(courseId),
        quizApi.getCourseAttempts(courseId),
      ]);
      setCourse(courseData);
      setAttempts(attemptsData.attempts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quiz results');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading quiz results...
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        {error || 'Course not found'}
        <div className="mt-4">
          <Link
            href="/instructor/courses"
            className="text-sm text-blue-600 hover:underline dark:text-blue-400"
          >
            Back to Courses
          </Link>
        </div>
      </div>
    );
  }

  if (user?.role !== 'instructor') {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Access Denied: Only instructors can view this page.
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 sm:mb-6">
        <Link
          href="/instructor/courses"
          className="mb-2 inline-block text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
        >
          ← Back to Courses
        </Link>
      </div>
      <h1 className="mb-1 text-2xl font-bold text-slate-900 dark:text-slate-50 sm:mb-2 sm:text-3xl">
        Quiz Results
      </h1>
      <p className="mb-4 truncate text-sm text-slate-600 dark:text-slate-400 sm:mb-6 sm:text-base">
        {course.title} — who answered the course quiz and their scores
      </p>

      {attempts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-12">
          <p className="text-sm text-slate-600 dark:text-slate-400 sm:text-base">
            No quiz attempts yet for this course. Students will appear here after they complete the course quiz.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Student
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Email
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Quiz
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Score
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Submitted
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {attempts.map((a) => (
                    <Fragment key={a.id}>
                      <tr
                        className="bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-50">
                          {a.studentName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                          {a.studentEmail}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                          {a.quizTitle}
                          {a.isCourseQuiz && (
                            <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                              Course
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-50">
                          {a.score} / {a.totalQuestions}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                          {format(new Date(a.submittedAt), 'MMM d, yyyy HH:mm')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(expandedId === a.id ? null : a.id)
                            }
                            className="text-blue-600 hover:text-blue-700 dark:text-blue-400"
                          >
                            {expandedId === a.id ? 'Hide answers' : 'Show answers'}
                          </button>
                        </td>
                      </tr>
                      {expandedId === a.id && (
                        <tr key={`${a.id}-detail`} className="bg-slate-50 dark:bg-slate-800/50">
                          <td colSpan={6} className="px-4 py-3">
                            <div className="rounded border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900">
                              <p className="mb-3 font-medium text-slate-700 dark:text-slate-300">
                                Answers
                              </p>
                              {a.questionDetails && a.questionDetails.length > 0 ? (
                                <ul className="max-h-96 space-y-4 overflow-auto">
                                  {a.questionDetails.map((qd, idx) => (
                                    <li
                                      key={idx}
                                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50"
                                    >
                                      <p className="mb-1 font-medium text-slate-800 dark:text-slate-200">
                                        {idx + 1}. {qd.questionText}
                                      </p>
                                      <p className="text-slate-600 dark:text-slate-300">
                                        <span className="font-medium">Student answer: </span>
                                        {qd.studentAnswer}
                                      </p>
                                      <p className="mt-1 text-slate-600 dark:text-slate-400">
                                        <span className="font-medium">Correct answer: </span>
                                        {qd.correctAnswer}
                                      </p>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <pre className="max-h-48 overflow-auto rounded bg-slate-100 p-2 text-xs dark:bg-slate-800">
                                  {JSON.stringify(a.answers, null, 2)}
                                </pre>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 lg:hidden">
            {attempts.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-slate-50 sm:text-base">
                    {a.studentName}
                  </h3>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {a.score} / {a.totalQuestions}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  {a.studentEmail}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                  <span>{a.quizTitle}</span>
                  {a.isCourseQuiz && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                      Course
                    </span>
                  )}
                  <span className="text-slate-400 dark:text-slate-600">•</span>
                  <span>{format(new Date(a.submittedAt), 'MMM d, yyyy HH:mm')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                  className="mt-2 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 sm:text-sm"
                >
                  {expandedId === a.id ? 'Hide answers ▲' : 'Show answers ▼'}
                </button>
                {expandedId === a.id && (
                  <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300 sm:text-sm">
                      Answers
                    </p>
                    {a.questionDetails && a.questionDetails.length > 0 ? (
                      <ul className="max-h-72 space-y-3 overflow-auto">
                        {a.questionDetails.map((qd, idx) => (
                          <li
                            key={idx}
                            className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900 sm:p-3"
                          >
                            <p className="mb-1 text-xs font-medium text-slate-800 dark:text-slate-200 sm:text-sm">
                              {idx + 1}. {qd.questionText}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
                              <span className="font-medium">Student: </span>
                              {qd.studentAnswer}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                              <span className="font-medium">Correct: </span>
                              {qd.correctAnswer}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <pre className="max-h-36 overflow-auto rounded bg-slate-100 p-2 text-xs dark:bg-slate-800">
                        {JSON.stringify(a.answers, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
