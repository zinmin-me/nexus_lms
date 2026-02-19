'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { coursesApi, type Course } from '@/lib/api/courses';
import { enrollmentsApi } from '@/lib/api/enrollments';
import { walletApi } from '@/lib/api/wallet';
import { Navbar } from '@/components/layout/navbar';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency } from '@/lib/utils/currency';

export default function CheckoutPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { currency, precision } = useCurrency();
  const [course, setCourse] = useState<Course | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const courseId = params.id as string;

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.push('/login?redirect=/courses/' + courseId + '/checkout');
      return;
    }

    if (user.role !== 'student') {
      router.push('/courses');
      return;
    }
  }, [user, authLoading, router, courseId]);

  useEffect(() => {
    if (authLoading || !user || user.role !== 'student') return;

    const fetchData = async () => {
      try {
        setLoading(true);
        const [courseData, balanceData] = await Promise.all([
          coursesApi.getById(courseId),
          walletApi.getBalance(),
        ]);

        setCourse(courseData);
        setWalletBalance(balanceData.balance ?? null);

        const coursePrice = Number(courseData.price) || 0;
        const currentBalance = balanceData.balance ?? 0;
        if (coursePrice > 0 && currentBalance < coursePrice) {
          setError(
            `Insufficient wallet balance. You need $${coursePrice.toFixed(
              2,
            )} but have $${currentBalance.toFixed(
              2,
            )}. Please top up your wallet first.`,
          );
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to load checkout',
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [courseId, user, authLoading]);

  const handlePurchase = async () => {
    if (!course) return;

    const coursePrice = Number(course.price) || 0;
    const isFree = coursePrice <= 0;
    if (!isFree && (walletBalance === null || walletBalance < coursePrice)) {
      setError('Insufficient wallet balance');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      await enrollmentsApi.purchase(courseId);
      router.push(`/courses/${courseId}/success`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to purchase course',
      );
      setProcessing(false);
    }
  };

  if (authLoading || loading) {
    return (
      <>
        <Navbar />
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="text-center">Loading checkout...</div>
        </div>
      </>
    );
  }

  if (error && !course) {
    return (
      <>
        <Navbar />
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        </div>
      </>
    );
  }

  if (!course) return null;

  const coursePrice = Number(course.price) || 0;
  const isFree = coursePrice <= 0;
  const canPurchase = isFree || (walletBalance !== null && walletBalance >= coursePrice);

  return (
    <>
      <Navbar />
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-3xl font-bold text-slate-900 dark:text-slate-50">
          Checkout
        </h1>

        <div className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
              {course.title}
            </h2>
            <p className="mb-4 text-slate-600 dark:text-slate-400">
              {course.shortDescription || 'No description available'}
            </p>
            <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
              <span className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Price
              </span>
              <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {isFree ? 'Free' : formatCurrency(coursePrice, currency, precision)}
              </span>
            </div>
          </div>

          {!isFree && (
            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
                Wallet Balance
              </h3>
              <div className="mb-4 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">
                  Current Balance
                </span>
                <span className="text-xl font-semibold text-slate-900 dark:text-slate-50">
                  ${walletBalance?.toFixed(2) || '0.00'}
                </span>
              </div>
              {walletBalance !== null && walletBalance < coursePrice && (
                <div className="mb-4 rounded-md bg-yellow-50 p-3 text-sm text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-300">
                  Insufficient balance. You need $
                  {(coursePrice - walletBalance).toFixed(2)} more.
                </div>
              )}
              <a
                href="/student/wallet/top-up"
                className="text-sm text-blue-600 hover:underline dark:text-blue-400"
              >
                Top up wallet →
              </a>
            </div>
          )}

          {isFree && (
            <p className="text-slate-600 dark:text-slate-400">
              This course is free. Click below to enroll—no payment required.
            </p>
          )}

          {error && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            onClick={handlePurchase}
            disabled={!canPurchase || processing}
            className="w-full rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {processing ? 'Processing...' : isFree ? 'Enroll for free' : 'Purchase with Wallet'}
          </button>
        </div>
      </div>
    </>
  );
}
