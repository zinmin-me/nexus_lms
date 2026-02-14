'use client';

import Link from 'next/link';
import { API_BASE_URL } from '@/lib/api/api';
import { formatCurrency, getCoursePrice } from '@/lib/utils/currency';
import { StarRating } from '@/components/rating/star-rating';
import type { Course } from '@/lib/api/courses';

interface CourseCardProps {
  course: Course;
  currency?: 'MMK' | 'Baht' | 'USDT';
}

export function CourseCard({ course, currency = 'MMK' }: CourseCardProps) {
  const price = getCoursePrice(course, currency);
  const isFree = price === undefined || Number(price) <= 0;

  const imageSrc = course.thumbnailUrl
    ? course.thumbnailUrl.startsWith('http')
      ? course.thumbnailUrl
      : `${API_BASE_URL}${course.thumbnailUrl}`
    : null;

  return (
    <Link
      href={`/login?redirect=/student/explore/${course.id}`}
      className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg transition-all hover:scale-[1.02] hover:border-blue-300 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-blue-600"
    >
      {/* Cover image - fixed height for consistent card dimensions */}
      <div className="relative h-44 w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-700">
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={course.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            width={400}
            height={225}
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-600">
            <span className="text-5xl opacity-40" aria-hidden>
              📚
            </span>
          </div>
        )}
      </div>

      {/* Content - fixed height for consistent card dimensions */}
      <div className="flex h-[280px] flex-col p-5">
        <h3 className="mb-2 line-clamp-2 leading-relaxed pb-1 text-lg font-bold text-slate-900 group-hover:text-blue-600 dark:text-slate-50 dark:group-hover:text-blue-400">
          {course.title}
        </h3>

        <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">
          {course.instructor.fullName || course.instructor.email}
        </p>

        {course.rating !== undefined && course.reviewCount > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <StarRating rating={Number(course.rating)} readonly size="sm" />
            <span className="text-sm text-slate-600 dark:text-slate-400">
              {Number(course.rating).toFixed(1)} ({course.reviewCount})
            </span>
          </div>
        )}

        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
          {course.durationMinutes > 0
            ? `${course.durationMinutes} min total`
            : '—'}
        </p>

        <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-700">
          <span className="text-lg font-bold text-slate-900 dark:text-slate-50">
            {isFree ? 'Free' : formatCurrency(price, currency, currency === 'MMK' ? 0 : 2)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function CourseCardSkeleton() {
  return (
    <div
      className="flex h-full min-h-[460px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
      aria-hidden
    >
      <div className="h-44 w-full shrink-0 animate-pulse bg-slate-200 dark:bg-slate-700" />
      <div className="flex h-[280px] flex-col p-5">
        <div className="mb-2 h-5 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mb-2 h-4 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mb-3 h-4 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mb-4 h-4 w-1/4 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-700">
          <div className="h-6 w-16 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        </div>
      </div>
    </div>
  );
}
