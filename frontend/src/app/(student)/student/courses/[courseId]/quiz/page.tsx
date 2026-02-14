'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import { quizApi, type QuizResponse } from '@/lib/api/quiz';
import { toast } from 'sonner';

const PASSING_PERCENT = 80;

export default function StudentCourseQuizPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = params?.courseId as string;
  const { user, isLoading: authLoading } = useAuth();
  const [quiz, setQuiz] = useState<QuizResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; totalQuestions: number } | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!courseId || authLoading) return;
    if (user?.role !== 'student') {
      router.push('/');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    quizApi
      .getCourseQuizForStudent(courseId)
      .then((res) => {
        if (!cancelled) {
          if (res.quiz) setQuiz(res.quiz);
          else setError('Quiz not available. Complete all lessons first.');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load quiz');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, user?.role, authLoading, router]);

  const setAnswer = useCallback((questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }, []);

  /** Max slide index the user is allowed to go to (must answer current before advancing). */
  const maxReachableIndex = (() => {
    if (!quiz?.questions.length) return 0;
    let max = 0;
    for (let i = 0; i < quiz.questions.length; i++) {
      if (answers[quiz.questions[i].id]?.trim()) max = i + 1;
      else break;
    }
    return Math.min(max, quiz.questions.length - 1);
  })();

  const canGoToIndex = useCallback(
    (index: number) => {
      if (!quiz?.questions.length) return false;
      if (index <= 0) return true;
      return quiz.questions.slice(0, index).every((q) => answers[q.id]?.trim());
    },
    [quiz?.questions, answers],
  );

  const scrollToSlide = useCallback((index: number) => {
    if (!carouselRef.current) return;
    const el = carouselRef.current;
    const slideEl = el.querySelector(`[data-slide-index="${index}"]`);
    if (slideEl) {
      (slideEl as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
    }
    setCurrentIndex(index);
  }, []);

  const handleNext = useCallback(() => {
    if (!quiz?.questions.length) return;
    const q = quiz.questions[currentIndex];
    if (!answers[q.id]?.trim()) {
      toast.error('Please answer this question before continuing.');
      return;
    }
    if (currentIndex >= quiz.questions.length - 1) return;
    scrollToSlide(currentIndex + 1);
  }, [quiz?.questions, currentIndex, answers, scrollToSlide]);

  const handlePrev = useCallback(() => {
    if (currentIndex <= 0) return;
    scrollToSlide(currentIndex - 1);
  }, [currentIndex, scrollToSlide]);

  const GAP_PX = 16; // gap-4

  /** Snap back if user swiped to a slide beyond maxReachableIndex */
  const handleCarouselScroll = useCallback(() => {
    const el = carouselRef.current;
    if (!el || !quiz?.questions.length) return;
    const scrollLeft = el.scrollLeft;
    const containerWidth = el.offsetWidth;
    const slideStep = containerWidth + GAP_PX;
    const index = Math.round(scrollLeft / slideStep);
    const clamped = Math.min(Math.max(0, index), maxReachableIndex);
    if (index > maxReachableIndex) {
      el.scrollTo({ left: clamped * slideStep, behavior: 'smooth' });
      setCurrentIndex(clamped);
    } else {
      setCurrentIndex(index);
    }
  }, [quiz?.questions.length, maxReachableIndex]);

  const handleSubmit = useCallback(async () => {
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
  }, [quiz, answers]);

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="text-slate-500 dark:text-slate-400">Loading quiz…</div>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="mb-4 text-slate-600 dark:text-slate-400">
            {error ?? 'Quiz not available.'}
          </p>
          <Link
            href={`/student/courses/${courseId}/sections`}
            className="inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Back to course
          </Link>
        </div>
      </div>
    );
  }

  if (result !== null) {
    const passed = result.totalQuestions > 0 && (result.score / result.totalQuestions) * 100 >= PASSING_PERCENT;
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-lg dark:border-slate-800 dark:bg-slate-900">
          <h1 className="mb-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
            {quiz.title}
          </h1>
          <p className="mb-6 text-slate-600 dark:text-slate-400">Quiz complete</p>
          <div
            className={`mb-6 rounded-xl border-2 p-6 ${
              passed
                ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-900/20'
                : 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20'
            }`}
          >
            <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">
              {result.score} / {result.totalQuestions}
            </p>
            <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-400">
              {passed ? 'You passed!' : 'Keep learning and try again.'}
            </p>
          </div>
          <Link
            href={`/student/courses/${courseId}/sections`}
            className="inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Back to course
          </Link>
        </div>
      </div>
    );
  }

  const questions = quiz.questions;
  const currentQuestion = questions[currentIndex];
  const isLast = currentIndex === questions.length - 1;
  const isFirst = currentIndex === 0;
  const currentAnswered = Boolean(answers[currentQuestion.id]?.trim());

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <Link
          href={`/student/courses/${courseId}/sections`}
          className="text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-50"
        >
          ← Back to course
        </Link>
        <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Question {currentIndex + 1} of {questions.length}
        </span>
      </div>

      {/* Progress bar */}
      <div className="mb-8 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className="h-full bg-blue-600 transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* Carousel: one card per question */}
      <div
        ref={carouselRef}
        className="flex overflow-x-auto snap-x snap-mandatory gap-4 overflow-y-hidden pb-2 scroll-smooth"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        onScroll={handleCarouselScroll}
      >
        <style>{`
          [data-quiz-carousel]::-webkit-scrollbar { display: none; }
        `}</style>
        {questions.map((q, index) => (
          <div
            key={q.id}
            data-quiz-carousel
            data-slide-index={index}
            className="min-w-full w-full shrink-0 snap-center snap-always rounded-2xl border border-slate-200 bg-white p-8 shadow-lg dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="mb-6 text-lg font-semibold text-slate-900 dark:text-slate-50">
              {q.questionText}
            </h2>

            {q.type === 'mcq' || q.type === 'true_false' ? (
              <div className="space-y-3">
                {(q.options ?? []).map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition-all ${
                      answers[q.id] === opt.optionText
                        ? 'border-blue-500 bg-blue-50 dark:border-blue-500 dark:bg-blue-900/20'
                        : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={opt.optionText}
                      checked={answers[q.id] === opt.optionText}
                      onChange={() => setAnswer(q.id, opt.optionText)}
                      className="h-4 w-4 text-blue-600"
                    />
                    <span className="text-slate-800 dark:text-slate-200">{opt.optionText}</span>
                  </label>
                ))}
              </div>
            ) : (
              <input
                type="text"
                value={answers[q.id] ?? ''}
                onChange={(e) => setAnswer(q.id, e.target.value)}
                placeholder="Type your answer…"
                className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50 dark:placeholder-slate-500"
              />
            )}
          </div>
        ))}
      </div>

      {/* Navigation: Prev / Next or Submit — Next disabled until current question answered */}
      <div className="mt-8 flex items-center justify-between">
        <button
          type="button"
          onClick={handlePrev}
          disabled={isFirst}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Previous
        </button>
        {isLast ? (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Submitting…' : 'Submit Quiz'}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            disabled={!currentAnswered}
            className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            title={!currentAnswered ? 'Answer this question to continue' : undefined}
          >
            Next
          </button>
        )}
      </div>

      {/* Dots: only allow going to a slide if all previous questions are answered */}
      <div className="mt-6 flex flex-wrap justify-center gap-1">
        {questions.map((q, i) => {
          const reachable = canGoToIndex(i);
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => reachable && scrollToSlide(i)}
              disabled={!reachable}
              className={`h-2 w-2 rounded-full transition-colors ${
                i === currentIndex
                  ? 'bg-blue-600 ring-2 ring-blue-300 ring-offset-2'
                  : reachable
                    ? answers[q.id]
                      ? 'bg-emerald-400 hover:bg-emerald-500'
                      : 'bg-slate-400 hover:bg-slate-500 dark:bg-slate-500'
                    : 'cursor-not-allowed bg-slate-200 dark:bg-slate-600'
              }`}
              title={
                reachable
                  ? `Question ${i + 1}`
                  : `Answer question ${i} first`
              }
            />
          );
        })}
      </div>
    </div>
  );
}
