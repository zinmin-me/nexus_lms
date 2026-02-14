'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { quizApi, type QuizResponse } from '@/lib/api/quiz';
import { toast } from 'sonner';

const PASSING_PERCENT = 80;
const GAP_PX = 16;

export interface CourseQuizModalProps {
  courseId: string;
  courseTitle?: string;
  open: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function CourseQuizModal({
  courseId,
  courseTitle,
  open,
  onClose,
  onSubmitted,
}: CourseQuizModalProps) {
  const [quiz, setQuiz] = useState<QuizResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; totalQuestions: number } | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !courseId) return;
    setQuiz(null);
    setError(null);
    setResult(null);
    setAnswers({});
    setCurrentIndex(0);
    setSubmitting(false);
    let cancelled = false;
    setLoading(true);
    quizApi
      .getCourseQuizForStudent(courseId)
      .then((res) => {
        if (!cancelled && res.quiz) setQuiz(res.quiz);
        else if (!cancelled) setError('Quiz not available. Complete all lessons first.');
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
  }, [open, courseId]);

  const setAnswer = useCallback((questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }, []);

  const maxReachableIndex = (() => {
    if (!quiz?.questions.length) return 0;
    const firstUnanswered = quiz.questions.findIndex((q) => !answers[q.id]?.trim());
    return firstUnanswered >= 0 ? firstUnanswered : quiz.questions.length - 1;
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
      (slideEl as HTMLElement).scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'start',
      });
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
      const res = await quizApi.submitQuiz({ quizId: quiz.id, answers });
      setResult({ score: res.score, totalQuestions: res.totalQuestions });
      toast.success(`Quiz submitted! Score: ${res.score}/${res.totalQuestions}`);
      onSubmitted?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  }, [quiz, answers, onSubmitted]);

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-modal-title"
    >
      {/* Backdrop — shadcn-style */}
      <div
        className="fixed inset-0 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        onClick={handleClose}
      />
      {/* Content panel — shadcn dialog style */}
      <div className="relative z-50 w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 id="quiz-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            {courseTitle ?? 'Course Quiz'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-50"
            aria-label="Close"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        {/* Body — scrollable */}
        <div className="overflow-y-auto p-6 max-h-[calc(90vh-80px)]">
          {loading && (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400">
              Loading quiz…
            </div>
          )}
          {error && !quiz && (
            <div className="space-y-4">
              <p className="text-slate-600 dark:text-slate-400">{error}</p>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600"
              >
                Close
              </button>
            </div>
          )}
          {result !== null && quiz && (
            <div className="space-y-6">
              <p className="text-slate-600 dark:text-slate-400">Quiz complete</p>
              <div
                className={`rounded-xl border-2 p-6 ${
                  (result.score / result.totalQuestions) * 100 >= PASSING_PERCENT
                    ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-900/20'
                    : 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20'
                }`}
              >
                <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">
                  {result.score} / {result.totalQuestions}
                </p>
                <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-400">
                  {(result.score / result.totalQuestions) * 100 >= PASSING_PERCENT
                    ? 'You passed!'
                    : 'Keep learning and try again.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Close
              </button>
            </div>
          )}
          {quiz && !loading && result === null && (
            <>
              <div className="mb-4 flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
                <span>Question {currentIndex + 1} of {quiz.questions.length}</span>
              </div>
              <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{
                    width: `${((currentIndex + 1) / quiz.questions.length) * 100}%`,
                  }}
                />
              </div>
              {/* Carousel */}
              <div
                ref={carouselRef}
                className="flex snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden pb-2 scroll-smooth"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                onScroll={handleCarouselScroll}
              >
                <style>{` [data-quiz-carousel]::-webkit-scrollbar { display: none; } `}</style>
                {quiz.questions.map((q, index) => (
                  <div
                    key={q.id}
                    data-quiz-carousel
                    data-slide-index={index}
                    className="min-w-full w-full shrink-0 snap-center snap-always rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-50">
                      {q.questionText}
                    </h3>
                    {q.type === 'mcq' || q.type === 'true_false' ? (
                      <div className="space-y-2">
                        {(q.options ?? []).map((opt) => (
                          <label
                            key={opt.id}
                            className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition-all ${
                              answers[q.id] === opt.optionText
                                ? 'border-blue-500 bg-blue-50 dark:border-blue-500 dark:bg-blue-900/20'
                                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-slate-500'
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
                        className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50"
                      />
                    )}
                  </div>
                ))}
              </div>
              {/* Prev / Next / Submit */}
              <div className="mt-6 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={currentIndex === 0}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300"
                >
                  Previous
                </button>
                {currentIndex === quiz.questions.length - 1 ? (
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
                    disabled={!answers[quiz.questions[currentIndex].id]?.trim()}
                    className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={
                      !answers[quiz.questions[currentIndex].id]?.trim()
                        ? 'Answer this question to continue'
                        : undefined
                    }
                  >
                    Next
                  </button>
                )}
              </div>
              {/* Dots */}
              <div className="mt-4 flex flex-wrap justify-center gap-1">
                {quiz.questions.map((q, i) => {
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
                              : 'bg-slate-400'
                            : 'cursor-not-allowed bg-slate-200 dark:bg-slate-600'
                      }`}
                      title={reachable ? `Question ${i + 1}` : 'Answer previous questions first'}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
