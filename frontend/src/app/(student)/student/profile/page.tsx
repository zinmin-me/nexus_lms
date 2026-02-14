'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { enrollmentsApi, type Enrollment } from '@/lib/api/enrollments';
import { walletApi } from '@/lib/api/wallet';
import { usersApi } from '@/lib/api/users';
import { formatCurrency } from '@/lib/utils/currency';
import { format } from 'date-fns';
import Link from 'next/link';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '@/lib/api/api';

export default function StudentProfilePage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [walletBalances, setWalletBalances] = useState<{ MMK: number; Baht: number; USDT: number } | null>(null);
  const [updatingCurrency, setUpdatingCurrency] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authLoading && user?.role === 'student') {
      void fetchData();
    }
  }, [user, authLoading]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [enrollmentsData, balancesData] = await Promise.all([
        enrollmentsApi.getMyEnrollments(),
        walletApi.getAllBalances(),
      ]);
      setEnrollments(enrollmentsData);
      setWalletBalances(balancesData);
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load profile data';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading profile...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Error: {error}
      </div>
    );
  }

  if (!user || user.role !== 'student') {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Access Denied: Only students can view this page.
      </div>
    );
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.match(/^image\/(jpg|jpeg|png|gif|webp)$/)) {
      toast.error('Please select a valid image file (JPG, PNG, GIF, or WebP)');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    try {
      setUploadingImage(true);
      const response = await usersApi.uploadProfileImage(file);
      toast.success('Profile image updated successfully!');
      // Refresh user data by reloading the page or updating context
      window.location.reload();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to upload image';
      toast.error(errorMessage);
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const activeEnrollments = enrollments.filter((e) => e.status === 'active');
  const completedEnrollments = enrollments.filter(
    (e) => e.status === 'completed',
  );

  const profileImageUrl = user?.profileImageUrl
    ? `${API_BASE_URL}${user.profileImageUrl}`
    : null;

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold text-slate-900 dark:text-slate-50">
        My Profile
      </h1>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Profile Information */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
            Profile Information
          </h2>

          <div className="flex flex-col sm:flex-row gap-12">
            {/* Profile Image */}
            <div className="flex flex-col items-center sm:items-start">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                onChange={handleImageUpload}
                className="hidden"
                id="profile-image-upload"
                disabled={uploadingImage}
              />
              <div
                className="relative cursor-pointer group"
                onClick={() => {
                  if (!uploadingImage && fileInputRef.current) {
                    fileInputRef.current.click();
                  }
                }}
              >
                {profileImageUrl ? (
                  <img
                    src={profileImageUrl}
                    alt="Profile"
                    className="h-32 w-32 rounded-full object-cover border-4 border-slate-200 dark:border-slate-700 transition-opacity group-hover:opacity-80"
                  />
                ) : (
                  <div className="flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-4xl font-bold text-white border-4 border-slate-200 dark:border-slate-700 transition-opacity group-hover:opacity-80">
                    {user?.fullName?.[0]?.toUpperCase() || user?.email[0]?.toUpperCase()}
                  </div>
                )}
                {uploadingImage && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-white border-t-transparent"></div>
                  </div>
                )}
                {!uploadingImage && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-white text-sm font-semibold">Change</span>
                  </div>
                )}
              </div>
            </div>

            {/* Profile Info */}
            <div className="flex-1 space-y-3">
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Name:
                </span>
                <p className="font-medium text-slate-900 dark:text-slate-50">
                  {user.fullName || 'Not set'}
                </p>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Email:
                </span>
                <p className="font-medium text-slate-900 dark:text-slate-50">
                  {user.email}
                </p>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Role:
                </span>
                <p className="font-medium text-slate-900 dark:text-slate-50">
                  Student
                </p>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Member Since:
                </span>
                <p className="font-medium text-slate-900 dark:text-slate-50">
                  {user.createdAt
                    ? format(new Date(user.createdAt), 'MMMM d, yyyy')
                    : 'N/A'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Wallet Balance & Currency Preference */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
            Wallet Balance
          </h2>
          {walletBalances && (
            <div className="mb-4 space-y-2">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">MMK</p>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                  {formatCurrency(walletBalances.MMK, 'MMK', 0)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Baht</p>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                  {formatCurrency(walletBalances.Baht, 'Baht', 2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">USDT</p>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                  {formatCurrency(walletBalances.USDT, 'USDT', 2)}
                </p>
              </div>
            </div>
          )}
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Preferred Currency
            </label>
            <select
              value={user?.preferredCurrency || 'USDT'}
              onChange={async (e) => {
                const newCurrency = e.target.value as 'MMK' | 'Baht' | 'USDT';
                try {
                  setUpdatingCurrency(true);
                  await usersApi.updatePreferredCurrency(newCurrency);
                  toast.success('Currency preference updated!');
                  window.location.reload(); // Reload to update user context
                } catch (err) {
                  toast.error('Failed to update currency preference');
                } finally {
                  setUpdatingCurrency(false);
                }
              }}
              disabled={updatingCurrency}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
            >
              <option value="MMK">MMK (Myanmar Kyat)</option>
              <option value="Baht">Baht (Thai Baht)</option>
              <option value="USDT">USDT (Tether)</option>
            </select>
          </div>
          <Link
            href="/student/wallet"
            className="inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Manage Wallet
          </Link>
        </div>

        {/* Learning Statistics */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
            Learning Statistics
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Active Courses
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {activeEnrollments.length}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Completed Courses
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {completedEnrollments.length}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Total Enrollments
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {enrollments.length}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Average Progress
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {activeEnrollments.length > 0
                  ? Math.round(
                    activeEnrollments.reduce(
                      (sum, e) => sum + e.progress,
                      0,
                    ) / activeEnrollments.length,
                  )
                  : 0}
                %
              </p>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
            Recent Activity
          </h2>
          <div className="space-y-3">
            {enrollments.slice(0, 5).map((enrollment) => (
              <div
                key={enrollment.id}
                className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-50">
                    {enrollment.courseTitle}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Progress: {enrollment.progress}% • Last accessed:{' '}
                    {enrollment.lastAccessedAt
                      ? format(
                        new Date(enrollment.lastAccessedAt),
                        'MMM d, yyyy',
                      )
                      : 'Never'}
                  </p>
                </div>
                <Link
                  href={`/student/courses/${enrollment.courseId}/sections`}
                  className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Continue
                </Link>
              </div>
            ))}
            {enrollments.length === 0 && (
              <p className="text-sm text-slate-500">
                No recent activity. Start learning by enrolling in a course!
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Course Progress Overview */}
      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
          Course Progress Overview
        </h2>
        <div className="space-y-4">
          {activeEnrollments.map((enrollment) => (
            <div key={enrollment.id}>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <Link
                    href={`/student/courses/${enrollment.courseId}/sections`}
                    className="font-medium text-slate-900 hover:text-blue-600 dark:text-slate-50 dark:hover:text-blue-400"
                  >
                    {enrollment.courseTitle}
                  </Link>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Enrolled:{' '}
                    {format(new Date(enrollment.createdAt), 'MMM d, yyyy')}
                  </p>
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {enrollment.progress}%
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full bg-blue-600 transition-all dark:bg-blue-500"
                  style={{ width: `${enrollment.progress}%` }}
                />
              </div>
            </div>
          ))}
          {activeEnrollments.length === 0 && (
            <p className="text-sm text-slate-500">
              No active courses. <Link href="/student/explore" className="text-blue-600 hover:underline dark:text-blue-400">Explore courses</Link> to get started!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
