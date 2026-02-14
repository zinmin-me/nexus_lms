'use client';

import { useState, useEffect } from 'react';
import { quizApi, type QuizResponse } from '@/lib/api/quiz';
import { toast } from 'sonner';

interface LessonQuizSectionProps {
  courseId: string;
  lessonId: string;
  isLessonCompleted: boolean;
}

export function LessonQuizSection({
  courseId,
  lessonId,
  isLessonCompleted,
}: LessonQuizSectionProps) {
  const [quiz, setQuiz] = useState<QuizResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; totalQuestions: number } | null>(null);

  useEffect(() => {
    if (!isLessonCompleted || !courseId || !lessonId) return;
    let cancelled = false;
    setLoading(true);
    quizApi
      .getQuizForStudent(courseId, lessonId)
      .then((res) => {
        if (!cancelled && res.quiz) setQuiz(res.quiz);
      })
      .catch(() => {
        if (!cancelled) setQuiz(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, lessonId, isLessonCompleted]);

  const setAnswer = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    const unanswered = quiz.questions.filter((q) => !answers[q.id]?.trim());
    if (unanswered.length > 0) {
      toast.error(`Please answer all questions (${unanswered.length} left).`);
      return;
    }
    try {
      setSubmitting(true);
      const res = await quizApi.submitQuiz({
        quizId: quiz.id,
        answers,
      });
      setResult({ score: res.score, totalQuestions: res.totalQuestions });
      toast.success(`Quiz submitted! Score: ${res.score}/${res.totalQuestions}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isLessonCompleted) return null;
  if (loading) {
    return (
      <div className="mb-8 rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm text-slate-500 dark:text-slate-400">Checking for quiz...</p>
      </div>
    );
  }
  if (!quiz) return null;

  if (result !== null) {
    return (
      <div className="mb-8 rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
          {quiz.title}
        </h2>
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
          <p className="font-semibold text-green-800 dark:text-green-200">
            Quiz submitted! Your score: {result.score} / {result.totalQuestions}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-8 rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
        {quiz.title}
      </h2>
      <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">
        Answer the questions below. MCQ and True/False are auto-graded.
      </p>
      <div className="space-y-6">
        {quiz.questions.map((q, i) => (
          <div
            key={q.id}
            className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"
          >
            <p className="mb-3 font-medium text-slate-900 dark:text-slate-50">
              {i + 1}. {q.questionText}
            </p>
            {q.type === 'mcq' || q.type === 'true_false' ? (
              <div className="space-y-2">
                {(q.options ?? []).map((opt) => (
                  <label
                    key={opt.id}
                    className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={opt.optionText}
                      checked={answers[q.id] === opt.optionText}
                      onChange={() => setAnswer(q.id, opt.optionText)}
                      className="h-4 w-4 text-blue-600"
                    />
                    <span className="text-sm text-slate-700 dark:text-slate-300">
                      {opt.optionText}
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <input
                type="text"
                value={answers[q.id] ?? ''}
                onChange={(e) => setAnswer(q.id, e.target.value)}
                placeholder="Your answer"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
              />
            )}
          </div>
        ))}
      </div>
      <div className="mt-6">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {submitting ? 'Submitting…' : 'Submit Quiz'}
        </button>
      </div>
    </div>
  );
}
