'use client';

import { useState } from 'react';
import { aiApi, SkillLevel, ImprovementType, type CourseGenerationResponse } from '@/lib/api/ai';
import { toast } from 'sonner';

interface AiCourseAssistantProps {
  onGenerate: (data: CourseGenerationResponse) => void;
  existingContent?: string;
}

export function AiCourseAssistant({ onGenerate, existingContent }: AiCourseAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    courseTopic: '',
    targetAudience: '',
    skillLevel: SkillLevel.BEGINNER,
    language: 'English',
  });
  const [improvementType, setImprovementType] = useState<ImprovementType | null>(null);

  const handleGenerate = async () => {
    if (!formData.courseTopic.trim() || !formData.targetAudience.trim()) {
      setError('Please fill in all required fields');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await aiApi.generateCourse({
        ...formData,
        existingContent: existingContent || undefined,
        improvementType: improvementType || undefined,
      });

      onGenerate(response);
      setIsOpen(false);
      toast.success('Course structure generated successfully!');
      
      // Reset form
      setFormData({
        courseTopic: '',
        targetAudience: '',
        skillLevel: SkillLevel.BEGINNER,
        language: 'English',
      });
      setImprovementType(null);
    } catch (err) {
      let errorMessage =
        err instanceof Error
          ? err.message
          : 'Failed to generate course structure';
      
      // Provide user-friendly messages for common errors
      if (errorMessage.includes('quota') || errorMessage.includes('429') || errorMessage.includes('rate limit')) {
        errorMessage = 'AI service quota exceeded. Please wait a few minutes and try again, or contact support about upgrading your API plan.';
      } else if (errorMessage.includes('API key') || errorMessage.includes('not configured')) {
        errorMessage = 'AI service is not properly configured. Please contact support.';
      }
      
      setError(errorMessage);
      toast.error(errorMessage, {
        duration: 8000, // Show longer for quota errors
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!existingContent) {
      setError('No existing content to regenerate');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await aiApi.generateCourse({
        ...formData,
        existingContent,
      });

      onGenerate(response);
      toast.success('Course structure regenerated successfully!');
    } catch (err) {
      let errorMessage =
        err instanceof Error
          ? err.message
          : 'Failed to regenerate course structure';
      
      if (errorMessage.includes('quota') || errorMessage.includes('429') || errorMessage.includes('rate limit')) {
        errorMessage = 'AI service quota exceeded. Please wait a few minutes and try again.';
      }
      
      setError(errorMessage);
      toast.error(errorMessage, {
        duration: 8000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleImprove = async (type: ImprovementType) => {
    if (!existingContent) {
      setError('No existing content to improve');
      return;
    }

    setLoading(true);
    setError(null);
    setImprovementType(type);

    try {
      const response = await aiApi.generateCourse({
        ...formData,
        existingContent,
        improvementType: type,
      });

      onGenerate(response);
      toast.success(`Course structure improved (${type}) successfully!`);
      setImprovementType(null);
    } catch (err) {
      let errorMessage =
        err instanceof Error
          ? err.message
          : 'Failed to improve course structure';
      
      if (errorMessage.includes('quota') || errorMessage.includes('429') || errorMessage.includes('rate limit')) {
        errorMessage = 'AI service quota exceeded. Please wait a few minutes and try again.';
      }
      
      setError(errorMessage);
      toast.error(errorMessage, {
        duration: 8000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-4">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50"
      >
        <svg
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
          />
        </svg>
        {existingContent ? 'AI Assistant (Improve)' : 'AI Assistant'}
      </button>

      {isOpen && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              {existingContent ? 'Improve Course with AI' : 'Generate Course with AI'}
            </h3>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              ✕
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
              {error}
            </div>
          )}

          {!existingContent && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Course Topic *
                </label>
                <input
                  type="text"
                  value={formData.courseTopic}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      courseTopic: e.target.value,
                    }))
                  }
                  placeholder="e.g., React 2026, Python for Data Science"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Target Audience *
                </label>
                <input
                  type="text"
                  value={formData.targetAudience}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      targetAudience: e.target.value,
                    }))
                  }
                  placeholder="e.g., Web developers, Data scientists, Beginners"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Skill Level *
                </label>
                <select
                  value={formData.skillLevel}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      skillLevel: e.target.value as SkillLevel,
                    }))
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value={SkillLevel.BEGINNER}>Beginner</option>
                  <option value={SkillLevel.INTERMEDIATE}>Intermediate</option>
                  <option value={SkillLevel.ADVANCED}>Advanced</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Language *
                </label>
                <input
                  type="text"
                  value={formData.language}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      language: e.target.value,
                    }))
                  }
                  placeholder="e.g., English, Spanish, French"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg
                      className="h-4 w-4 animate-spin"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Generating...
                  </span>
                ) : (
                  'Generate Course'
                )}
              </button>
            </div>
          )}

          {existingContent && (
            <div className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Improve your existing course structure:
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleImprove(ImprovementType.SIMPLER)}
                  disabled={loading}
                  className="rounded-md bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {loading && improvementType === ImprovementType.SIMPLER
                    ? 'Improving...'
                    : 'Make Simpler'}
                </button>
                <button
                  type="button"
                  onClick={() => handleImprove(ImprovementType.ADVANCED)}
                  disabled={loading}
                  className="rounded-md bg-purple-600 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                >
                  {loading && improvementType === ImprovementType.ADVANCED
                    ? 'Improving...'
                    : 'Make Advanced'}
                </button>
                <button
                  type="button"
                  onClick={() => handleImprove(ImprovementType.PRACTICAL)}
                  disabled={loading}
                  className="rounded-md bg-orange-600 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {loading && improvementType === ImprovementType.PRACTICAL
                    ? 'Improving...'
                    : 'Make Practical'}
                </button>
                <button
                  type="button"
                  onClick={handleRegenerate}
                  disabled={loading}
                  className="rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? 'Regenerating...' : 'Regenerate'}
                </button>
              </div>
            </div>
          )}

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            ⚠️ AI-generated content will be marked and saved as DRAFT. You must review and edit before publishing.
          </p>
        </div>
      )}
    </div>
  );
}
