'use client';

import { useState, useEffect } from 'react';
import { RatingStatsDisplay } from './rating-display';
import { StarRating } from './star-rating';
import { InstructorRatingForm } from './instructor-rating-form';
import {
  getInstructorRatings,
  getInstructorRatingStats,
  getMyInstructorRating,
  type InstructorRating,
  type RatingStats,
} from '@/lib/api/ratings';
import { useAuth } from '@/contexts/auth-context';
import { toast } from 'sonner';

interface InstructorRatingsSectionProps {
  instructorId: string;
}

export function InstructorRatingsSection({
  instructorId,
}: InstructorRatingsSectionProps) {
  const { user } = useAuth();
  const [stats, setStats] = useState<RatingStats | null>(null);
  const [ratings, setRatings] = useState<InstructorRating[]>([]);
  const [myRating, setMyRating] = useState<InstructorRating | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'highest' | 'lowest'>('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [instructorId, sortBy, page]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [statsData, ratingsData, myRatingData] = await Promise.all([
        getInstructorRatingStats(instructorId),
        getInstructorRatings(instructorId, { page, limit: 10, sortBy }),
        user ? getMyInstructorRating(instructorId).catch(() => null) : Promise.resolve(null),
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
    void loadData();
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
      {stats && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
            Student Feedback
          </h3>
          <RatingStatsDisplay stats={stats} />
        </div>
      )}

      {/* Student Rate This Instructor */}
      {user && user.role === 'student' && myRating && !showForm && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Your Rating for this Instructor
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

      {user && user.role === 'student' && !myRating && !showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
        >
          Rate This Instructor
        </button>
      )}

      {/* Rating Form */}
      {showForm && user && user.role === 'student' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
            {myRating ? 'Update Your Instructor Rating' : 'Rate This Instructor'}
          </h3>
          <InstructorRatingForm
            instructorId={instructorId}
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
      {ratings.length > 0 && (
        <div className="space-y-4">
          {ratings.map((rating) => (
            <div
              key={rating.id}
              className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-3 flex items-start justify-between">
                <div className="flex-1">
                  <div className="mb-1 flex items-center gap-3">
                    <StarRating rating={Number(rating.rating)} readonly size="sm" />
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {Number(rating.rating).toFixed(1)}
                    </span>
                  </div>
                  {rating.student && (
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {rating.student.fullName || rating.student.email.split('@')[0]}
                    </p>
                  )}
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-500">
                  {new Date(rating.createdAt).toLocaleDateString()}
                </span>
              </div>

              {rating.reviewText && (
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                  {rating.reviewText}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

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
