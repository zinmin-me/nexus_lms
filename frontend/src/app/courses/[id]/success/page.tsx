'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Navbar } from '@/components/layout/navbar';
import { coursesApi, type Course } from '@/lib/api/courses';
import { useAuth } from '@/contexts/auth-context';

export default function PaymentSuccessPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);

  const courseId = params.id as string;

  useEffect(() => {
    const fetchCourse = async () => {
      try {
        const courseData = await coursesApi.getById(courseId);
        setCourse(courseData);
      } catch (err) {
        console.error('Failed to load course:', err);
      } finally {
        setLoading(false);
      }
    };

    void fetchCourse();
  }, [courseId]);

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="text-center">Loading...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
            <svg
              className="h-8 w-8 text-green-600 dark:text-green-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h1 className="mb-4 text-3xl font-bold text-slate-900 dark:text-slate-50">
            Payment Successful!
          </h1>
          <p className="mb-8 text-slate-600 dark:text-slate-400">
            You have successfully enrolled in{' '}
            <span className="font-semibold">
              {course?.title || 'this course'}
            </span>
            . You can now access all course materials.
          </p>
          <div className="flex justify-center gap-4">
            {user?.role === 'student' ? (
              <Link
                href="/student/courses"
                className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Go to My Courses
              </Link>
            ) : (
              <Link
                href="/courses"
                className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Browse More Courses
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
