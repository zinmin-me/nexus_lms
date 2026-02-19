'use client';

import { useState } from 'react';
import { StarRating } from './star-rating';
import { toast } from 'sonner';
import {
  createInstructorRating,
  updateInstructorRating,
  type CreateInstructorRatingDto,
  type UpdateInstructorRatingDto,
  type InstructorRating,
} from '@/lib/api/ratings';

interface InstructorRatingFormProps {
  instructorId: string;
  existingRating?: InstructorRating | null;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function InstructorRatingForm({
  instructorId,
  existingRating,
  onSuccess,
  onCancel,
}: InstructorRatingFormProps) {
  const [rating, setRating] = useState<number>(
    existingRating?.rating || 0,
  );
  const [reviewText, setReviewText] = useState<string>(
    existingRating?.reviewText || '',
  );
  const [teachingClarity, setTeachingClarity] = useState<number | undefined>(
    existingRating?.teachingClarity,
  );
  const [communication, setCommunication] = useState<number | undefined>(
    existingRating?.communication,
  );
  const [knowledge, setKnowledge] = useState<number | undefined>(
    existingRating?.knowledge,
  );
  const [supportiveness, setSupportiveness] = useState<number | undefined>(
    existingRating?.supportiveness,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (rating === 0) {
      toast.error('Please select a rating');
      return;
    }

    setIsSubmitting(true);

    try {
      const data: CreateInstructorRatingDto | UpdateInstructorRatingDto = {
        rating,
        reviewText: reviewText.trim() || undefined,
        teachingClarity,
        communication,
        knowledge,
        supportiveness,
      };

      if (existingRating) {
        await updateInstructorRating(instructorId, data);
        toast.success('Instructor rating updated successfully');
      } else {
        await createInstructorRating(instructorId, data as CreateInstructorRatingDto);
        toast.success('Thank you for rating this instructor!');
      }

      onSuccess?.();
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || 'Failed to submit instructor rating',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Overall Rating <span className="text-red-500">*</span>
        </label>
        <StarRating
          rating={rating}
          onRatingChange={setRating}
          size="lg"
          allowHalfStars
        />
      </div>

      {/* Optional category ratings */}
      <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Optional: Rate specific aspects
        </p>

        <div>
          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
            Teaching Clarity
          </label>
          <StarRating
            rating={teachingClarity || 0}
            onRatingChange={setTeachingClarity}
            size="sm"
            allowHalfStars
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
            Communication
          </label>
          <StarRating
            rating={communication || 0}
            onRatingChange={setCommunication}
            size="sm"
            allowHalfStars
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
            Knowledge
          </label>
          <StarRating
            rating={knowledge || 0}
            onRatingChange={setKnowledge}
            size="sm"
            allowHalfStars
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
            Supportiveness
          </label>
          <StarRating
            rating={supportiveness || 0}
            onRatingChange={setSupportiveness}
            size="sm"
            allowHalfStars
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="instructor-review-text"
          className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          Review (optional, max 500 characters)
        </label>
        <textarea
          id="instructor-review-text"
          value={reviewText}
          onChange={(e) => setReviewText(e.target.value)}
          maxLength={500}
          rows={4}
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
          placeholder="Share your thoughts about this instructor..."
        />
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {reviewText.length}/500 characters
        </p>
      </div>

      <div className="flex items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting || rating === 0}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting
            ? 'Submitting...'
            : existingRating
              ? 'Update Rating'
              : 'Submit Rating'}
        </button>
      </div>
    </form>
  );
}

