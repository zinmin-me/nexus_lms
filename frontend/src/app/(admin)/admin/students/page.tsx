'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import {
  adminStudentsApi,
  type StudentSummary,
  type StudentDetails,
} from '@/lib/api/admin-students';
import { coursesApi, type Course } from '@/lib/api/courses';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils/currency';

export default function AdminStudentsPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<
    'active' | 'suspended' | 'banned' | undefined
  >(undefined);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [selectedStudent, setSelectedStudent] = useState<StudentDetails | null>(
    null,
  );
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);

  // Form states
  const [suspendReason, setSuspendReason] = useState('');
  const [walletAmount, setWalletAmount] = useState<number | ''>('');
  const [walletReason, setWalletReason] = useState('');
  const [walletCurrency, setWalletCurrency] = useState<'MMK' | 'Baht' | 'USDT'>('USDT');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [freeAccess, setFreeAccess] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [processing, setProcessing] = useState(false);
  const [isRevokeModalOpen, setIsRevokeModalOpen] = useState(false);
  const [revokeEnrollmentId, setRevokeEnrollmentId] = useState<string | null>(null);
  const [revokeEnrollmentCourseTitle, setRevokeEnrollmentCourseTitle] = useState<string>('');
  const [isForceLogoutModalOpen, setIsForceLogoutModalOpen] = useState(false);
  const [forceLogoutStudentId, setForceLogoutStudentId] = useState<string | null>(null);

  const renderWalletBalances = (
    walletBalanceByCurrency: { MMK: number; Baht: number; USDT: number } | undefined,
  ) => {
    if (!walletBalanceByCurrency) return '$0.00';
    const entries = [
      { key: 'MMK' as const, value: walletBalanceByCurrency.MMK, precision: 0 },
      { key: 'Baht' as const, value: walletBalanceByCurrency.Baht, precision: 2 },
      { key: 'USDT' as const, value: walletBalanceByCurrency.USDT, precision: 2 },
    ].filter((c) => c.value > 0);

    if (entries.length === 0) {
      return '$0.00';
    }

    return (
      <div className="space-y-0.5">
        {entries.map((c) => (
          <div key={c.key}>
            {c.key}: {formatCurrency(c.value, c.key, c.precision)}
          </div>
        ))}
      </div>
    );
  };

  useEffect(() => {
    if (
      !authLoading &&
      (user?.role === 'admin' || user?.role === 'super_admin')
    ) {
      void fetchStudents();
      void fetchCourses();
    }
  }, [user, authLoading, statusFilter, searchQuery]);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const data = await adminStudentsApi.getAll({
        status: statusFilter,
        search: searchQuery || undefined,
      });
      setStudents(data);
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load students';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const fetchCourses = async () => {
    try {
      const data = await coursesApi.getAll();
      setCourses(data);
    } catch (err) {
      console.error('Failed to load courses:', err);
    }
  };

  const openStudentDetails = async (studentId: string) => {
    try {
      const details = await adminStudentsApi.getById(studentId);
      setSelectedStudent(details);
      setIsDetailsModalOpen(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load student details',
      );
    }
  };

  const handleSuspend = async () => {
    if (!selectedStudent) return;

    setProcessing(true);
    try {
      await adminStudentsApi.suspend(selectedStudent.id, {
        isActive: !selectedStudent.isActive,
        reason: suspendReason || undefined,
      });
      toast.success(
        selectedStudent.isActive ? t('panel.studentSuspended') : t('panel.studentActivated'),
      );
      setIsSuspendModalOpen(false);
      setSuspendReason('');
      await fetchStudents();
      if (isDetailsModalOpen) {
        const updated = await adminStudentsApi.getById(selectedStudent.id);
        setSelectedStudent(updated);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update student status',
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleWalletAdjust = async () => {
    if (!selectedStudent || walletAmount === '' || !walletReason.trim()) {
      toast.error('Please fill all required fields');
      return;
    }

    setProcessing(true);
    try {
      await adminStudentsApi.adjustWallet(selectedStudent.id, {
        amount: Number(walletAmount),
        reason: walletReason,
        currency: walletCurrency,
      });
      toast.success(t('panel.walletAdjusted'));
      setIsWalletModalOpen(false);
      setWalletAmount('');
      setWalletReason('');
      setWalletCurrency('USDT');
      await fetchStudents();
      if (isDetailsModalOpen && selectedStudent) {
        const updated = await adminStudentsApi.getById(selectedStudent.id);
        setSelectedStudent(updated);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to adjust wallet',
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleEnroll = async () => {
    if (!selectedStudent || !selectedCourseId) {
      toast.error('Please select a course');
      return;
    }

    setProcessing(true);
    try {
      await adminStudentsApi.enroll(selectedStudent.id, {
        courseId: selectedCourseId,
        freeAccess,
      });
      toast.success('Student enrolled successfully');
      setIsEnrollModalOpen(false);
      setSelectedCourseId('');
      setFreeAccess(false);
      await fetchStudents();
      if (isDetailsModalOpen && selectedStudent) {
        const updated = await adminStudentsApi.getById(selectedStudent.id);
        setSelectedStudent(updated);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to enroll student',
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleRevokeEnrollment = async (enrollmentId: string) => {
    setRevokeEnrollmentId(enrollmentId);
    // Try to find course title from selectedStudent.enrollments for nicer UX
    const enrollment = selectedStudent?.enrollments.find((e) => e.id === enrollmentId);
    setRevokeEnrollmentCourseTitle(enrollment?.courseTitle || '');
    setIsRevokeModalOpen(true);
  };

  const confirmRevokeEnrollment = async () => {
    if (!revokeEnrollmentId) return;
    try {
      await adminStudentsApi.revokeEnrollment(revokeEnrollmentId, {});
      toast.success('Enrollment revoked successfully');
      if (isDetailsModalOpen && selectedStudent) {
        const updated = await adminStudentsApi.getById(selectedStudent.id);
        setSelectedStudent(updated);
      }
      await fetchStudents();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to revoke enrollment',
      );
    } finally {
      setIsRevokeModalOpen(false);
      setRevokeEnrollmentId(null);
      setRevokeEnrollmentCourseTitle('');
    }
  };

  const handleForceLogout = async (studentId: string) => {
    setForceLogoutStudentId(studentId);
    setIsForceLogoutModalOpen(true);
  };

  const confirmForceLogout = async () => {
    if (!forceLogoutStudentId) return;
    try {
      await adminStudentsApi.forceLogout(forceLogoutStudentId);
      toast.success(t('panel.studentLoggedOut'));
      if (isDetailsModalOpen && selectedStudent) {
        const updated = await adminStudentsApi.getById(selectedStudent.id);
        setSelectedStudent(updated);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to force logout',
      );
    } finally {
      setIsForceLogoutModalOpen(false);
      setForceLogoutStudentId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        {t('panel.loadingStudents')}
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

  if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        {t('panel.accessDenied')}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
            {t('panel.studentsManagement')}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            {t('panel.studentsManagementDesc')}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1">
          <input
            type="text"
            placeholder={t('panel.searchByNameOrEmail')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
          />
        </div>
        <select
          value={statusFilter || ''}
          onChange={(e) =>
            setStatusFilter(
              e.target.value
                ? (e.target.value as 'active' | 'suspended' | 'banned')
                : undefined,
            )
          }
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
        >
          <option value="">{t('panel.allStatus')}</option>
          <option value="active">{t('panel.active')}</option>
          <option value="suspended">{t('panel.suspended')}</option>
        </select>
      </div>

      {/* Students Table */}
      {/* Desktop: Table */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:block dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-900">
            <tr>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.student')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.status')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.walletBalance')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.enrollments')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.lastLogin')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
            {students.map((student) => (
              <tr
                key={student.id}
                className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <td className="whitespace-nowrap px-5 py-3.5">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-50">
                      {student.fullName || t('panel.noName')}
                    </div>
                    <div className="text-sm text-slate-500 dark:text-slate-400">
                      {student.email}
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap px-5 py-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      student.isActive
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${
                        student.isActive ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                    />
                    {student.isActive ? t('panel.active') : t('panel.suspended')}
                  </span>
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                  {renderWalletBalances(student.walletBalanceByCurrency)}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                  {student.enrollmentCount}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                  {student.lastLogin
                    ? format(new Date(student.lastLogin), 'MMM d, yyyy')
                    : t('panel.never')}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                  <button
                    type="button"
                    onClick={() => openStudentDetails(student.id)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {t('panel.viewDetails')}
                  </button>
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                  {t('panel.noStudentsFound')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile/Tablet: Cards */}
      <div className="space-y-3 lg:hidden">
        {students.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {t('panel.noStudentsFound')}
          </div>
        ) : (
          students.map((student) => (
            <div
              key={student.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-50">
                    {student.fullName || t('panel.noName')}
                  </div>
                  <div className="truncate text-sm text-slate-500 dark:text-slate-400">
                    {student.email}
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    student.isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                  }`}
                >
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      student.isActive ? 'bg-emerald-500' : 'bg-red-500'
                    }`}
                  />
                  {student.isActive ? t('panel.active') : t('panel.suspended')}
                </span>
              </div>
              <div className="mb-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    {t('panel.walletBalance')}:
                  </span>
                  <div className="font-medium text-slate-900 dark:text-slate-50">
                    {renderWalletBalances(student.walletBalanceByCurrency)}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    {t('panel.enrollments')}:
                  </span>
                  <span className="font-medium text-slate-900 dark:text-slate-50">
                    {student.enrollmentCount}
                  </span>
                </div>
              </div>
              <div className="mb-4 text-sm text-slate-600 dark:text-slate-400">
                <span className="text-slate-500 dark:text-slate-400">
                  {t('panel.lastLogin')}:
                </span>{' '}
                {student.lastLogin
                  ? format(new Date(student.lastLogin), 'MMM d, yyyy')
                  : t('panel.never')}
              </div>
              <button
                type="button"
                onClick={() => openStudentDetails(student.id)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('panel.viewDetails')}
              </button>
            </div>
          ))
        )}
      </div>

      {/* Student Details Modal */}
      {isDetailsModalOpen && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-4xl rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {t('panel.studentDetails')}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsDetailsModalOpen(false);
                  setSelectedStudent(null);
                }}
                className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              {/* Basic Info */}
              <div>
                <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Basic Information
                </h3>
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-800">
                  <div>
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      Name:
                    </span>
                    <p className="font-medium text-slate-900 dark:text-slate-50">
                      {selectedStudent.fullName || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      Email:
                    </span>
                    <p className="font-medium text-slate-900 dark:text-slate-50">
                      {selectedStudent.email}
                    </p>
                  </div>
                  <div>
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      Status:
                    </span>
                    <p className="font-medium text-slate-900 dark:text-slate-50">
                      {selectedStudent.isActive ? t('panel.active') : t('panel.suspended')}
                    </p>
                  </div>
                  <div>
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      {t('panel.walletBalance')}:
                    </span>
                    <div className="font-medium text-slate-900 dark:text-slate-50">
                      {renderWalletBalances(selectedStudent.walletBalanceByCurrency)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div>
                <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Actions
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSuspendModalOpen(true);
                    }}
                    className={`rounded-md px-4 py-2 text-sm font-semibold text-white ${
                      selectedStudent.isActive
                        ? 'bg-red-600 hover:bg-red-700'
                        : 'bg-green-600 hover:bg-green-700'
                    }`}
                  >
                    {selectedStudent.isActive ? t('panel.suspendStudent') : t('panel.activateStudent')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsWalletModalOpen(true);
                    }}
                    className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    {t('panel.adjustWallet')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEnrollModalOpen(true);
                    }}
                    className="rounded-md bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700"
                  >
                    Enroll in Course
                  </button>
                  <button
                    type="button"
                    onClick={() => handleForceLogout(selectedStudent.id)}
                    className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
                  >
                    {t('panel.forceLogout')}
                  </button>
                </div>
              </div>

              {/* Enrollments */}
              <div>
                <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Enrollments ({selectedStudent.enrollments.length})
                </h3>
                <div className="space-y-2">
                  {selectedStudent.enrollments.map((enrollment) => (
                    <div
                      key={enrollment.id}
                      className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-800"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900 dark:text-slate-50">
                          {enrollment.courseTitle}
                        </p>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          Progress: {enrollment.progress}% • Status:{' '}
                          {enrollment.status}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevokeEnrollment(enrollment.id)}
                        className="w-full shrink-0 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 sm:w-auto sm:py-1"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                  {selectedStudent.enrollments.length === 0 && (
                    <p className="text-sm text-slate-500">
                      No enrollments yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Wallet Transactions */}
              <div>
                <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Recent Wallet Transactions
                </h3>
                {/* Mobile transaction cards */}
                <div className="space-y-2 sm:hidden">
                  {selectedStudent.walletTransactions.length === 0 ? (
                    <p className="py-4 text-center text-sm text-slate-500">No transactions yet.</p>
                  ) : (
                    selectedStudent.walletTransactions.slice(0, 10).map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                                tx.type === 'credit'
                                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                                  : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                              }`}
                            >
                              {tx.type.toUpperCase()}
                            </span>
                            <span className="text-sm font-medium text-slate-900 dark:text-slate-50">
                              {formatCurrency(
                                Number(tx.amount),
                                (tx.currency as 'MMK' | 'Baht' | 'USDT') ?? 'USDT',
                                tx.currency === 'MMK' ? 0 : 2,
                              )}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                            {tx.description || tx.source}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                          {format(new Date(tx.createdAt), 'MMM d')}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                {/* Desktop transaction table */}
                <div className="hidden overflow-x-auto sm:block">
                  <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-slate-900">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
                          Type
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
                          Amount
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
                          Description
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                      {selectedStudent.walletTransactions
                        .slice(0, 10)
                        .map((tx) => (
                          <tr key={tx.id}>
                            <td className="whitespace-nowrap px-4 py-2 text-sm">
                              <span
                                className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                                  tx.type === 'credit'
                                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                                    : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                                }`}
                              >
                                {tx.type.toUpperCase()}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2 text-sm font-medium text-slate-900 dark:text-slate-50">
                              {formatCurrency(
                                Number(tx.amount),
                                (tx.currency as 'MMK' | 'Baht' | 'USDT') ?? 'USDT',
                                tx.currency === 'MMK' ? 0 : 2,
                              )}
                            </td>
                            <td className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400">
                              {tx.description || tx.source}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2 text-sm text-slate-600 dark:text-slate-400">
                              {format(new Date(tx.createdAt), 'MMM d, yyyy')}
                            </td>
                          </tr>
                        ))}
                      {selectedStudent.walletTransactions.length === 0 && (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-4 text-center text-sm text-slate-500"
                          >
                            No transactions yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Suspend Modal */}
      {isSuspendModalOpen && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              {selectedStudent.isActive ? 'Suspend' : 'Activate'} Student
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Reason (optional)
                </label>
                <textarea
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  placeholder="Enter reason for suspension/activation..."
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSuspendModalOpen(false);
                    setSuspendReason('');
                  }}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSuspend}
                  disabled={processing}
                  className={`rounded-md px-4 py-2 text-sm font-semibold text-white ${
                    selectedStudent.isActive
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-green-600 hover:bg-green-700'
                  } disabled:opacity-50`}
                >
                  {processing
                    ? 'Processing...'
                    : selectedStudent.isActive
                      ? 'Suspend'
                      : 'Activate'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Wallet Adjust Modal */}
      {isWalletModalOpen && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              Adjust Wallet Balance
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Currency *
                </label>
                <select
                  value={walletCurrency}
                  onChange={(e) =>
                    setWalletCurrency(e.target.value as 'MMK' | 'Baht' | 'USDT')
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                >
                  <option value="MMK">MMK</option>
                  <option value="Baht">Baht</option>
                  <option value="USDT">USDT</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Amount (positive to credit, negative to debit)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={walletAmount}
                  onChange={(e) =>
                    setWalletAmount(
                      e.target.value === '' ? '' : Number(e.target.value),
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  placeholder="e.g., 100 or -50"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Reason *
                </label>
                <textarea
                  value={walletReason}
                  onChange={(e) => setWalletReason(e.target.value)}
                  rows={3}
                  required
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  placeholder="Enter reason for adjustment..."
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsWalletModalOpen(false);
                    setWalletAmount('');
                    setWalletReason('');
                  }}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleWalletAdjust}
                  disabled={processing || walletAmount === '' || !walletReason.trim()}
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {processing ? 'Processing...' : 'Adjust Wallet'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Enroll Modal */}
      {isEnrollModalOpen && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              Enroll Student in Course
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Select Course *
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                >
                  <option value="">Select a course...</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="freeAccess"
                  checked={freeAccess}
                  onChange={(e) => setFreeAccess(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <label
                  htmlFor="freeAccess"
                  className="text-sm text-slate-700 dark:text-slate-300"
                >
                  Grant free access (no payment required)
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEnrollModalOpen(false);
                    setSelectedCourseId('');
                    setFreeAccess(false);
                  }}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleEnroll}
                  disabled={processing || !selectedCourseId}
                  className="rounded-md bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                >
                  {processing ? 'Processing...' : 'Enroll Student'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Force Logout Confirm Modal */}
      {isForceLogoutModalOpen && forceLogoutStudentId && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              {t('panel.forceLogout')}
            </h2>
            <p className="mb-3 text-sm text-slate-700 dark:text-slate-300">
              {t('panel.areYouSureForceLogout')}
            </p>
            <p className="mb-4 text-sm text-red-600 dark:text-red-400">
              {t('panel.thisActionCannotBeUndone', 'This action cannot be undone.')}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsForceLogoutModalOpen(false);
                  setForceLogoutStudentId(null);
                }}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={confirmForceLogout}
                className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
              >
                {t('panel.forceLogout')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Enrollment Confirm Modal */}
      {isRevokeModalOpen && revokeEnrollmentId && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              Revoke Enrollment
            </h2>
            <p className="mb-3 text-sm text-slate-700 dark:text-slate-300">
              Are you sure you want to revoke this enrollment
              {revokeEnrollmentCourseTitle ? ` for "${revokeEnrollmentCourseTitle}"` : ''}?
            </p>
            <p className="mb-4 text-sm text-red-600 dark:text-red-400">
              This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsRevokeModalOpen(false);
                  setRevokeEnrollmentId(null);
                  setRevokeEnrollmentCourseTitle('');
                }}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRevokeEnrollment}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Revoke
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
