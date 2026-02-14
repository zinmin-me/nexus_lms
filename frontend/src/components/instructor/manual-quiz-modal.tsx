'use client';

import { useState } from 'react';
import { quizApi, type QuizQuestionType } from '@/lib/api/quiz';
import { toast } from 'sonner';

type LocalQuestionType = QuizQuestionType;

interface LocalOption {
  optionText: string;
  isCorrect: boolean;
}

interface LocalQuestion {
  type: LocalQuestionType;
  questionText: string;
  correctAnswer: string;
  options: LocalOption[];
}

interface ManualQuizModalProps {
  courseId: string;
  courseTitle: string;
  onClose: () => void;
  onSaved: () => void;
}

export function ManualQuizModal({
  courseId,
  courseTitle,
  onClose,
  onSaved,
}: ManualQuizModalProps) {
  const [title, setTitle] = useState<string>('Course Quiz');
  const [questions, setQuestions] = useState<LocalQuestion[]>([
    {
      type: 'mcq',
      questionText: '',
      correctAnswer: '',
      options: [
        { optionText: '', isCorrect: false },
        { optionText: '', isCorrect: false },
        { optionText: '', isCorrect: false },
        { optionText: '', isCorrect: false },
      ],
    },
  ]);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const addQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        type: 'mcq',
        questionText: '',
        correctAnswer: '',
        options: [
          { optionText: '', isCorrect: false },
          { optionText: '', isCorrect: false },
          { optionText: '', isCorrect: false },
          { optionText: '', isCorrect: false },
        ],
      },
    ]);
  };

  const removeQuestion = (index: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const updateQuestion = (index: number, partial: Partial<LocalQuestion>) => {
    setQuestions((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...partial };
      return next;
    });
  };

  const updateQuestionType = (index: number, type: LocalQuestionType) => {
    setQuestions((prev) => {
      const next = [...prev];
      const q = next[index];
      if (type === 'mcq') {
        next[index] = {
          type,
          questionText: q.questionText,
          correctAnswer: '',
          options:
            q.options && q.options.length > 0
              ? q.options.map((o) => ({ ...o, isCorrect: false }))
              : [
                  { optionText: '', isCorrect: false },
                  { optionText: '', isCorrect: false },
                  { optionText: '', isCorrect: false },
                  { optionText: '', isCorrect: false },
                ],
        };
      } else if (type === 'true_false') {
        next[index] = {
          type,
          questionText: q.questionText,
          correctAnswer: 'True',
          options: [
            { optionText: 'True', isCorrect: true },
            { optionText: 'False', isCorrect: false },
          ],
        };
      } else {
        // short_answer
        next[index] = {
          type,
          questionText: q.questionText,
          correctAnswer: '',
          options: [],
        };
      }
      return next;
    });
  };

  const updateOption = (qIndex: number, optIndex: number, partial: Partial<LocalOption>) => {
    setQuestions((prev) => {
      const next = [...prev];
      const q = next[qIndex];
      const options = [...q.options];
      options[optIndex] = { ...options[optIndex], ...partial };
      // If the updated option is marked correct, update correctAnswer accordingly
      if (partial.isCorrect) {
        options.forEach((o, i) => {
          if (i !== optIndex) o.isCorrect = false;
        });
      }
      const correct = options.find((o) => o.isCorrect);
      next[qIndex] = {
        ...q,
        options,
        correctAnswer: correct ? correct.optionText : q.correctAnswer,
      };
      return next;
    });
  };

  const addOption = (qIndex: number) => {
    setQuestions((prev) => {
      const next = [...prev];
      const q = next[qIndex];
      next[qIndex] = {
        ...q,
        options: [...q.options, { optionText: '', isCorrect: false }],
      };
      return next;
    });
  };

  const removeOption = (qIndex: number, optIndex: number) => {
    setQuestions((prev) => {
      const next = [...prev];
      const q = next[qIndex];
      const options = q.options.filter((_, i) => i !== optIndex);
      const correct = options.find((o) => o.isCorrect);
      next[qIndex] = {
        ...q,
        options,
        correctAnswer: correct ? correct.optionText : '',
      };
      return next;
    });
  };

  const validate = (): boolean => {
    if (!title.trim()) {
      toast.error('Quiz title is required');
      return false;
    }
    if (questions.length === 0) {
      toast.error('Add at least one question');
      return false;
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.questionText.trim()) {
        toast.error(`Question ${i + 1}: text is required`);
        return false;
      }
      if (q.type === 'mcq') {
        if (!q.options.length) {
          toast.error(`Question ${i + 1}: add at least one option`);
          return false;
        }
        const filledOptions = q.options.filter((o) => o.optionText.trim());
        if (!filledOptions.length) {
          toast.error(`Question ${i + 1}: fill option texts`);
          return false;
        }
        const correct = q.options.find((o) => o.isCorrect && o.optionText.trim());
        if (!correct) {
          toast.error(`Question ${i + 1}: select a correct option`);
          return false;
        }
      } else if (q.type === 'true_false') {
        if (!q.correctAnswer.trim()) {
          toast.error(`Question ${i + 1}: choose True or False`);
          return false;
        }
      } else if (q.type === 'short_answer') {
        if (!q.correctAnswer.trim()) {
          toast.error(`Question ${i + 1}: expected answer is required`);
          return false;
        }
      }
    }
    return true;
  };

  const handleSaveClick = () => {
    if (!validate()) return;
    setConfirming(true);
  };

  const handleConfirmSave = async () => {
    if (!validate()) return;
    try {
      setSaving(true);
      await quizApi.saveQuiz({
        courseId,
        title: title.trim(),
        questions: questions.map((q, i) => ({
          type: q.type,
          questionText: q.questionText.trim(),
          correctAnswer: q.correctAnswer.trim(),
          order: i,
          options:
            q.type === 'mcq' || q.type === 'true_false'
              ? q.options.map((o, j) => ({
                  optionText: o.optionText.trim(),
                  isCorrect: o.isCorrect,
                  order: j,
                }))
              : undefined,
        })),
      });
      toast.success('Quiz saved successfully');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save quiz');
    } finally {
      setSaving(false);
      setConfirming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Create Quiz Manually
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Course: {courseTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-50"
          >
            ✕
          </button>
        </div>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto px-6 py-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Quiz title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
            />
          </div>

          <div className="space-y-4">
            {questions.map((q, index) => (
              <div
                key={index}
                className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Question {index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeQuestion(index)}
                    className="text-xs text-red-600 hover:text-red-700 dark:text-red-400"
                    disabled={questions.length === 1}
                  >
                    Remove
                  </button>
                </div>

                <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Question text
                    </label>
                    <input
                      type="text"
                      value={q.questionText}
                      onChange={(e) =>
                        updateQuestion(index, { questionText: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Type
                    </label>
                    <select
                      value={q.type}
                      onChange={(e) =>
                        updateQuestionType(index, e.target.value as LocalQuestionType)
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    >
                      <option value="mcq">Multiple Choice</option>
                      <option value="true_false">True / False</option>
                      <option value="short_answer">Short Answer</option>
                    </select>
                  </div>
                </div>

                {q.type === 'mcq' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Options (select one correct)
                      </span>
                      <button
                        type="button"
                        onClick={() => addOption(index)}
                        className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400"
                      >
                        Add option
                      </button>
                    </div>
                    {q.options.map((opt, optIndex) => (
                      <div key={optIndex} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`q-${index}-correct`}
                          checked={opt.isCorrect}
                          onChange={() =>
                            updateOption(index, optIndex, { isCorrect: true })
                          }
                          className="h-4 w-4 text-blue-600"
                        />
                        <input
                          type="text"
                          value={opt.optionText}
                          onChange={(e) =>
                            updateOption(index, optIndex, {
                              optionText: e.target.value,
                            })
                          }
                          className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                          placeholder="Option text"
                        />
                        <button
                          type="button"
                          onClick={() => removeOption(index, optIndex)}
                          className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                          disabled={q.options.length <= 2}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {q.type === 'true_false' && (
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Correct answer
                    </span>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                        <input
                          type="radio"
                          name={`q-${index}-tf`}
                          checked={q.correctAnswer === 'True'}
                          onChange={() =>
                            updateQuestion(index, {
                              correctAnswer: 'True',
                              options: [
                                { optionText: 'True', isCorrect: true },
                                { optionText: 'False', isCorrect: false },
                              ],
                            })
                          }
                          className="h-4 w-4 text-blue-600"
                        />
                        True
                      </label>
                      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                        <input
                          type="radio"
                          name={`q-${index}-tf`}
                          checked={q.correctAnswer === 'False'}
                          onChange={() =>
                            updateQuestion(index, {
                              correctAnswer: 'False',
                              options: [
                                { optionText: 'True', isCorrect: false },
                                { optionText: 'False', isCorrect: true },
                              ],
                            })
                          }
                          className="h-4 w-4 text-blue-600"
                        />
                        False
                      </label>
                    </div>
                  </div>
                )}

                {q.type === 'short_answer' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Expected answer
                    </label>
                    <input
                      type="text"
                      value={q.correctAnswer}
                      onChange={(e) =>
                        updateQuestion(index, { correctAnswer: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addQuestion}
            className="mt-2 rounded-md border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            + Add another question
          </button>
        </div>

        <div className="flex justify-between border-t border-slate-200 px-6 py-4 dark:border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveClick}
            disabled={saving}
            className="rounded-md bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Quiz'}
          </button>
        </div>
      </div>
      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="mb-2 text-base font-semibold text-slate-900 dark:text-slate-50">
              Save quiz?
            </h3>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Are you sure you want to save this quiz for <span className="font-semibold">{courseTitle}</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSave}
                disabled={saving}
                className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Yes, save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

