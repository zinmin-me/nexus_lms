'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Navbar } from '@/components/layout/navbar';
import { useAuth } from '@/contexts/auth-context';
import { coursesApi, type Course } from '@/lib/api/courses';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency } from '@/lib/utils/currency';

export default function CoursesPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { currency, precision } = useCurrency();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Redirect admin users to admin panel
    if (
      !authLoading &&
      (user?.role === 'admin' || user?.role === 'super_admin')
    ) {
      router.push('/admin');
      return;
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    // Don't fetch courses if user is admin (they'll be redirected)
    if (
      authLoading ||
      user?.role === 'admin' ||
      user?.role === 'super_admin'
    ) {
      return;
    }

    const fetchCourses = async () => {
      try {
        const data = await coursesApi.getPublished();
        setCourses(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load courses');
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, [user, authLoading]);

  // Show loading or nothing while redirecting admin users
  if (
    authLoading ||
    user?.role === 'admin' ||
    user?.role === 'super_admin'
  ) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="text-center">Redirecting...</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="text-center">Loading courses...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="text-center text-red-600">Error: {error}</div>
      </div>
    );
  }

  return (
    <>
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="mb-8 text-3xl font-bold text-slate-900 dark:text-slate-50">
        Courses
      </h1>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => (
          <div
            key={course.id}
            className="group rounded-lg border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <Link href={`/courses/${course.id}`}>
              <h2 className="mb-2 text-xl font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-50 dark:group-hover:text-blue-400">
                {course.title}
              </h2>
              <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
                {course.shortDescription || course.description.slice(0, 100)}...
              </p>
            </Link>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500 dark:text-slate-500">
                By {course.instructor.fullName || course.instructor.email}
              </span>
              <div className="flex items-center gap-2">
                {course.price !== undefined && course.price > 0 ? (
                  <>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {formatCurrency(course.price, currency, precision)}
                    </span>
                    <Link
                      href={`/courses/${course.id}/checkout`}
                      className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Enroll
                    </Link>
                  </>
                ) : (
                  <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                    Free
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      {courses.length === 0 && (
        <div className="text-center text-slate-600 dark:text-slate-400">
          No courses available yet.
        </div>
      )}
      </div>
    </>
  );
}
