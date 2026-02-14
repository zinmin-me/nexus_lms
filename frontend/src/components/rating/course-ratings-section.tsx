'use client';

import { useState, useEffect } from 'react';
import { CourseRatingForm } from './course-rating-form';
import { RatingDisplay } from './rating-display';
import { RatingStatsDisplay } from './rating-display';
import { StarRating } from './star-rating';
import {
  getCourseRatings,
  getCourseRatingStats,
  getMyCourseRating,
  type CourseRating,
  type RatingStats,
} from '@/lib/api/ratings';
import { useAuth } from '@/contexts/auth-context';
import { toast } from 'sonner';

interface CourseRatingsSectionProps {
  courseId: string;
  showRatingForm?: boolean; // If false, hide the rating form (only show stats and reviews)
}

export function CourseRatingsSection({ courseId, showRatingForm = true }: CourseRatingsSectionProps) {
  const { user } = useAuth();
  const [stats, setStats] = useState<RatingStats | null>(null);
  const [ratings, setRatings] = useState<CourseRating[]>([]);
  const [myRating, setMyRating] = useState<CourseRating | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'highest' | 'lowest'>('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [courseId, sortBy, page]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [statsData, ratingsData, myRatingData] = await Promise.all([
        getCourseRatingStats(courseId).catch(() => ({ average: 0, count: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } })),
        getCourseRatings(courseId, { page, limit: 10, sortBy }).catch(() => ({ ratings: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } })),
        user ? getMyCourseRating(courseId).catch(() => null) : Promise.resolve(null),
      ]);
      setStats(statsData);
      setRatings(ratingsData.ratings);
      setTotalPages(ratingsData.pagination.totalPages);
      setMyRating(myRatingData);
    } catch (error) {
      console.error('Failed to load ratings:', error);
      toast.error('Failed to load ratings');
    } finally {
      setLoading(false);
    }
  };

  const handleRatingSuccess = () => {
    setShowForm(false);
    loadData();
  };

  if (loading && !stats) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="text-center text-slate-600 dark:text-slate-400">
          Loading ratings...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Rating Stats */}
      {stats && stats.count > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
            Course Ratings
          </h3>
          <RatingStatsDisplay stats={stats} />
        </div>
      )}

      {/* Rate This Course Button - Only show if showRatingForm is true */}
      {showRatingForm && user && user.role === 'student' && !myRating && !showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
        >
          Rate This Course
        </button>
      )}

      {/* Edit Rating Button - Only show if showRatingForm is true */}
      {showRatingForm && user && user.role === 'student' && myRating && !showForm && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Your Rating
              </p>
              <div className="mt-1 flex items-center gap-2">
                <StarRating rating={Number(myRating.rating)} readonly size="sm" />
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  {Number(myRating.rating).toFixed(1)}
                </span>
              </div>
            </div>
            <button
              onClick={() => setShowForm(true)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Edit
            </button>
          </div>
        </div>
      )}

      {/* Rating Form - Only show if showRatingForm is true */}
      {showRatingForm && showForm && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
            {myRating ? 'Update Your Rating' : 'Rate This Course'}
          </h3>
          <CourseRatingForm
            courseId={courseId}
            existingRating={myRating}
            onSuccess={handleRatingSuccess}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {/* Sort Controls */}
      {ratings.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600 dark:text-slate-400">Sort by:</span>
          {(['newest', 'highest', 'lowest'] as const).map((option) => (
            <button
              key={option}
              onClick={() => {
                setSortBy(option);
                setPage(1);
              }}
              className={`rounded px-3 py-1 text-sm transition-colors ${
                sortBy === option
                  ? 'bg-blue-600 text-white dark:bg-blue-500'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {option.charAt(0).toUpperCase() + option.slice(1)}
            </button>
          ))}
        </div>
      )}

      {/* Ratings List */}
      {ratings.length > 0 ? (
        <div className="space-y-4">
          {ratings.map((rating) => (
            <RatingDisplay key={rating.id} rating={rating} />
          ))}
        </div>
      ) : null}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600 dark:text-slate-400">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
