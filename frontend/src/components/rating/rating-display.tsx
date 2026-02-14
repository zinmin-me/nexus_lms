'use client';

import { StarRating } from './star-rating';
import { formatDistanceToNow } from 'date-fns';
import type { CourseRating, InstructorRating, RatingStats } from '@/lib/api/ratings';

interface RatingDisplayProps {
  rating: CourseRating;
  showStudentName?: boolean;
}

export function RatingDisplay({
  rating,
  showStudentName = true,
}: RatingDisplayProps) {
  const studentName =
    showStudentName && rating.student
      ? rating.student.fullName || rating.student.email.split('@')[0]
      : 'Anonymous';

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-start justify-between">
        <div className="flex-1">
          <div className="mb-1 flex items-center gap-3">
            <StarRating rating={Number(rating.rating)} readonly size="sm" />
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {Number(rating.rating).toFixed(1)}
            </span>
          </div>
          {showStudentName && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {studentName}
            </p>
          )}
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-500">
          {formatDistanceToNow(new Date(rating.createdAt), { addSuffix: true })}
        </span>
      </div>

      {rating.reviewText && (
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          {rating.reviewText}
        </p>
      )}

      {/* Category ratings if available */}
      {(rating.contentQuality ||
        rating.clarity ||
        rating.practicalValue ||
        rating.overallSatisfaction) && (
        <div className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
          {rating.contentQuality && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                Content Quality:
              </span>
              <StarRating rating={rating.contentQuality} readonly size="sm" />
            </div>
          )}
          {rating.clarity && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Clarity:</span>
              <StarRating rating={rating.clarity} readonly size="sm" />
            </div>
          )}
          {rating.practicalValue && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                Practical Value:
              </span>
              <StarRating rating={rating.practicalValue} readonly size="sm" />
            </div>
          )}
          {rating.overallSatisfaction && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                Satisfaction:
              </span>
              <StarRating
                rating={rating.overallSatisfaction}
                readonly
                size="sm"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface RatingStatsDisplayProps {
  stats: RatingStats;
  showDistribution?: boolean;
}

export function RatingStatsDisplay({
  stats,
  showDistribution = true,
}: RatingStatsDisplayProps) {
  const totalRatings = stats.count;
  const maxDistribution = Math.max(...Object.values(stats.distribution));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="text-center">
          <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {Number(stats.average) > 0 ? Number(stats.average).toFixed(1) : '—'}
          </div>
          <StarRating
            rating={Number(stats.average)}
            readonly
            size="lg"
            showLabel={false}
          />
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {totalRatings} {totalRatings === 1 ? 'rating' : 'ratings'}
          </p>
        </div>
      </div>

      {showDistribution && totalRatings > 0 && (
        <div className="space-y-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = stats.distribution[star as keyof typeof stats.distribution];
            const percentage = (count / totalRatings) * 100;

            return (
              <div key={star} className="flex items-center gap-2">
                <span className="w-8 text-sm text-slate-600 dark:text-slate-400">
                  {star}★
                </span>
                <div className="flex-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full bg-yellow-400 transition-all"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
                <span className="w-12 text-right text-xs text-slate-600 dark:text-slate-400">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
