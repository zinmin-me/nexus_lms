'use client';

import { useState } from 'react';
import {
  quizApi,
  type GeneratedQuizResponse,
  type GeneratedQuizQuestion,
  type QuizDifficulty,
  type QuizQuestionType,
} from '@/lib/api/quiz';
import { toast } from 'sonner';

const QUESTION_COUNTS = [5, 10, 15, 20];
const DIFFICULTIES: { value: QuizDifficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];
const QUESTION_TYPES: { value: QuizQuestionType; label: string }[] = [
  { value: 'mcq', label: 'Multiple Choice' },
  { value: 'true_false', label: 'True / False' },
  { value: 'short_answer', label: 'Short Answer' },
];

interface QuizGeneratorModalProps {
  courseId: string;
  courseTitle: string;
  onClose: () => void;
  onSaved: () => void;
  onManualCreate?: () => void;
}

export function QuizGeneratorModal({
  courseId,
  courseTitle,
  onClose,
  onSaved,
  onManualCreate,
}: QuizGeneratorModalProps) {
  const [step, setStep] = useState<'form' | 'preview'>('form');
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [questionTypes, setQuestionTypes] = useState<QuizQuestionType[]>(['mcq', 'true_false']);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generated, setGenerated] = useState<GeneratedQuizResponse | null>(null);

  const toggleQuestionType = (type: QuizQuestionType) => {
    setQuestionTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  };

  const handleGenerate = async () => {
    if (questionTypes.length === 0) {
      toast.error('Select at least one question type');
      return;
    }
    try {
      setGenerating(true);
      const data = await quizApi.generateQuiz({
        courseId,
        questionCount,
        difficulty,
        questionTypes,
      });
      setGenerated(data);
      setStep('preview');
      toast.success('Quiz generated. Review and edit if needed, then Save.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate quiz');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generated || generated.questions.length === 0) {
      toast.error('No questions to save');
      return;
    }
    try {
      setSaving(true);
      await quizApi.saveQuiz({
        courseId,
        title: generated.title,
        questions: generated.questions.map((q, i) => ({
          type: q.type,
          questionText: q.questionText,
          correctAnswer: q.correctAnswer,
          order: i,
          options: q.options?.map((o, j) => ({
            optionText: o.optionText,
            isCorrect: o.isCorrect,
            order: j,
          })),
        })),
      });
      toast.success('Quiz saved successfully');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save quiz');
    } finally {
      setSaving(false);
    }
  };

  const updateQuestion = (index: number, upd: Partial<GeneratedQuizQuestion>) => {
    if (!generated) return;
    const questions = [...generated.questions];
    questions[index] = { ...questions[index], ...upd };
    setGenerated({ ...generated, questions });
  };

  const removeQuestion = (index: number) => {
    if (!generated) return;
    const questions = generated.questions.filter((_, i) => i !== index);
    setGenerated({ ...generated, questions });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Generate Quiz with AI
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Course: {courseTitle}
          </p>
        </div>

        <div className="max-h-[60vh] overflow-y-auto px-6 py-4">
          {step === 'form' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Number of questions
                </label>
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                >
                  {QUESTION_COUNTS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Question types
                </label>
                <div className="flex flex-wrap gap-2">
                  {QUESTION_TYPES.map((t) => (
                    <label
                      key={t.value}
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={questionTypes.includes(t.value)}
                        onChange={() => toggleQuestionType(t.value)}
                        className="h-4 w-4 rounded text-blue-600"
                      />
                      {t.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 'preview' && generated && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Quiz title
                </label>
                <input
                  type="text"
                  value={generated.title}
                  onChange={(e) => setGenerated({ ...generated, title: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                />
              </div>
              <div className="space-y-3">
                {generated.questions.map((q, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Q{i + 1} · {q.type}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeQuestion(i)}
                        className="text-sm text-red-600 hover:text-red-700 dark:text-red-400"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={q.questionText}
                      onChange={(e) => updateQuestion(i, { questionText: e.target.value })}
                      className="mb-2 w-full rounded border border-slate-300 px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                      placeholder="Question text"
                    />
                    {(q.type === 'mcq' || q.type === 'true_false') && q.options && (
                      <ul className="ml-2 list-disc space-y-1 text-sm text-slate-600 dark:text-slate-400">
                        {q.options.map((opt, j) => (
                          <li key={j}>
                            {opt.optionText}
                            {opt.isCorrect && (
                              <span className="ml-2 text-green-600 dark:text-green-400">
                                (correct)
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {q.type === 'short_answer' && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Expected answer: {q.correctAnswer}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-between border-t border-slate-200 px-6 py-4 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (step === 'preview' ? setStep('form') : onClose())}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {step === 'preview' ? 'Back' : 'Cancel'}
            </button>
            {step === 'form' && onManualCreate && (
              <button
                type="button"
                onClick={onManualCreate}
                className="rounded-md border border-dashed border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Create quiz manually
              </button>
            )}
          </div>
          <div className="flex gap-2">
            {step === 'form' && (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating || questionTypes.length === 0}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {generating ? 'Generating…' : 'Generate Quiz'}
              </button>
            )}
            {step === 'preview' && (
              <>
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Regenerate
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !generated?.questions.length}
                  className="rounded-md bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save Quiz'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
