'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  enrollmentsApi,
  type Enrollment,
  type EnrollmentStatus,
  type CreateEnrollmentDto,
  type UpdateEnrollmentDto,
} from '@/lib/api/enrollments';
import { coursesApi, type Course } from '@/lib/api/courses';
import { usersApi, type AdminUser } from '@/lib/api/users';
import { useAuth } from '@/contexts/auth-context';

export default function AdminEnrollmentsPage() {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Filters
  const [filterCourseId, setFilterCourseId] = useState('');
  const [filterStudentId, setFilterStudentId] = useState('');
  const [filterStatus, setFilterStatus] = useState<EnrollmentStatus | ''>('');

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingEnrollment, setEditingEnrollment] = useState<Enrollment | null>(null);

  // Form states
  const [studentId, setStudentId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [status, setStatus] = useState<EnrollmentStatus>('active');
  const [progress, setProgress] = useState<number | ''>('');

  useEffect(() => {
    if (authLoading || !isAuthenticated) {
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        const [enrollmentsData, coursesData, usersData] = await Promise.all([
          enrollmentsApi.getAll({
            courseId: filterCourseId || undefined,
            studentId: filterStudentId || undefined,
            status: filterStatus || undefined,
          }),
          coursesApi.getAll(),
          usersApi.getAll(),
        ]);
        setEnrollments(enrollmentsData);
        setCourses(coursesData);
        // Filter to only students
        const studentsData = usersData.filter((user) => user.role === 'student');
        setStudents(studentsData);
        setError(null);
      } catch (err) {
        if (err instanceof Error && err.message.includes('Session expired')) {
          return;
        }
        setError(
          err instanceof Error ? err.message : 'Failed to load enrollments',
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [isAuthenticated, authLoading, filterCourseId, filterStudentId, filterStatus]);

  const resetForm = () => {
    setStudentId('');
    setCourseId('');
    setStatus('active');
    setProgress('');
  };

  const openAddModal = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const openEditModal = (enrollment: Enrollment) => {
    setEditingEnrollment(enrollment);
    setStatus(enrollment.status);
    setProgress(enrollment.progress);
    setIsEditModalOpen(true);
  };

  const handleCreate = async () => {
    if (!studentId.trim() || !courseId.trim()) return;

    try {
      setUpdatingId('new');
      const created = await enrollmentsApi.create({
        studentId: studentId.trim(),
        courseId: courseId.trim(),
        status,
      });
      setEnrollments((prev) => [created, ...prev]);
      setIsAddModalOpen(false);
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create enrollment');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdate = async () => {
    if (!editingEnrollment) return;

    try {
      setUpdatingId(editingEnrollment.id);
      const updated = await enrollmentsApi.update(editingEnrollment.id, {
        status,
        progress: progress === '' ? undefined : Number(progress),
      });
      setEnrollments((prev) =>
        prev.map((e) => (e.id === updated.id ? updated : e)),
      );
      setIsEditModalOpen(false);
      setEditingEnrollment(null);
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update enrollment');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (enrollment: Enrollment) => {
    const confirmed = window.confirm(
      `Are you sure you want to remove the enrollment for "${enrollment.studentName || enrollment.studentEmail}" in "${enrollment.courseTitle}"?`,
    );
    if (!confirmed) return;

    try {
      setUpdatingId(enrollment.id);
      await enrollmentsApi.remove(enrollment.id);
      setEnrollments((prev) => prev.filter((e) => e.id !== enrollment.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete enrollment');
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusColor = (status: EnrollmentStatus) => {
    switch (status) {
      case 'active':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'cancelled':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      default:
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300';
    }
  };

  const getStatusDotColor = (status: EnrollmentStatus) => {
    switch (status) {
      case 'active':
        return 'bg-blue-500';
      case 'completed':
        return 'bg-green-500';
      case 'cancelled':
        return 'bg-red-500';
      default:
        return 'bg-slate-500';
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
            {t('panel.enrollmentsManagement')}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            View and manage all course enrollments.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="w-full shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
        >
          {t('panel.addEnrollment')}
        </button>
      </div>

      {/* Filters */}
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Filter by Course
          </label>
          <select
            value={filterCourseId}
            onChange={(e) => setFilterCourseId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          >
            <option value="">All Courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Filter by Student
          </label>
          <select
            value={filterStudentId}
            onChange={(e) => setFilterStudentId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          >
            <option value="">All Students</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.fullName || student.email}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Filter by Status
          </label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as EnrollmentStatus | '')}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          >
            <option value="">All Statuses</option>
            <option value="active">{t('panel.active')}</option>
            <option value="completed">{t('panel.completed')}</option>
            <option value="cancelled">{t('panel.cancelled')}</option>
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <p className="text-slate-600 dark:text-slate-400">{t('common.loading')}</p>
        ) : error ? (
          <p className="text-red-600 dark:text-red-400">{t('common.error')}: {error}</p>
        ) : enrollments.length === 0 ? (
          <p className="text-slate-600 dark:text-slate-400">
            {t('panel.noEnrollmentsFound')}
          </p>
        ) : (
          <>
          {/* Mobile/Tablet Card Layout */}
          <div className="space-y-4 md:hidden">
            {enrollments.map((enrollment) => (
              <div
                key={enrollment.id}
                className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-900 dark:text-slate-50">
                      {enrollment.studentName || enrollment.studentEmail}
                    </div>
                    {enrollment.studentName && (
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {enrollment.studentEmail}
                      </div>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusColor(enrollment.status)}`}
                  >
                    {enrollment.status.charAt(0).toUpperCase() +
                      enrollment.status.slice(1)}
                  </span>
                </div>
                <div className="mb-3">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-50">
                    {enrollment.courseTitle}
                  </div>
                  {enrollment.courseInstructor && (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      by {enrollment.courseInstructor}
                    </div>
                  )}
                </div>
                <div className="mb-3">
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>{t('panel.progress')}</span>
                    <span className="font-medium">{enrollment.progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full bg-blue-600 transition-all dark:bg-blue-500"
                      style={{ width: `${enrollment.progress}%` }}
                    />
                  </div>
                </div>
                <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>Enrolled: {new Date(enrollment.createdAt).toLocaleDateString()}</span>
                  <span>
                    Last Accessed:{' '}
                    {enrollment.lastAccessedAt
                      ? new Date(enrollment.lastAccessedAt).toLocaleDateString()
                      : '-'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(enrollment)}
                    className="rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {t('panel.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(enrollment)}
                    disabled={updatingId === enrollment.id}
                    className="rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50 disabled:opacity-60"
                  >
                    {t('panel.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table Layout */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60">
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.student')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.course')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.status')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.progress')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.enrolledAt')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Last Accessed
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {enrollments.map((enrollment) => (
                  <tr key={enrollment.id}>
                    <td className="px-4 py-3 text-sm text-slate-900 dark:text-slate-50">
                      <div>
                        <div className="font-medium">
                          {enrollment.studentName || enrollment.studentEmail}
                        </div>
                        {enrollment.studentName && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {enrollment.studentEmail}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-900 dark:text-slate-50">
                      <div>
                        <div className="font-medium">{enrollment.courseTitle}</div>
                        {enrollment.courseInstructor && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            by {enrollment.courseInstructor}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusColor(enrollment.status)}`}
                      >
                        {enrollment.status.charAt(0).toUpperCase() +
                          enrollment.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-[100px]">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                            <div
                              className="h-full bg-blue-600 transition-all dark:bg-blue-500"
                              style={{ width: `${enrollment.progress}%` }}
                            />
                          </div>
                        </div>
                        <span className="text-xs font-medium">
                          {enrollment.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                      {new Date(enrollment.createdAt).toLocaleDateString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                      {enrollment.lastAccessedAt
                        ? new Date(enrollment.lastAccessedAt).toLocaleDateString()
                        : '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(enrollment)}
                          className="rounded-md bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          {t('panel.edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(enrollment)}
                          disabled={updatingId === enrollment.id}
                          className="rounded-md bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50 disabled:opacity-60"
                        >
                          {t('panel.delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Add Enrollment Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-xl bg-white p-4 shadow-2xl dark:bg-slate-900 sm:p-6">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              {t('panel.addEnrollment')}
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              {t('panel.enrollStudent')}
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.student')}
                </label>
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="">{t('panel.selectStudent')}</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.fullName || student.email}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.course')}
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="">{t('panel.selectCourse')}</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.status')}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EnrollmentStatus)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="active">{t('panel.active')}</option>
                  <option value="completed">{t('panel.completed')}</option>
                  <option value="cancelled">{t('panel.cancelled')}</option>
                </select>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsAddModalOpen(false);
                  resetForm();
                }}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={!studentId.trim() || !courseId.trim() || updatingId === 'new'}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {t('panel.createEnrollment')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Enrollment Modal */}
      {isEditModalOpen && editingEnrollment && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-xl bg-white p-4 shadow-2xl dark:bg-slate-900 sm:p-6">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              {t('panel.editEnrollment')}
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              {t('panel.updateEnrollmentStatus')}
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Student
                </label>
                <input
                  type="text"
                  value={editingEnrollment.studentName || editingEnrollment.studentEmail}
                  disabled
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Course
                </label>
                <input
                  type="text"
                  value={editingEnrollment.courseTitle}
                  disabled
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EnrollmentStatus)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Progress (%)
                </label>
                <input
                  type="number"
                  value={progress}
                  onChange={(e) =>
                    setProgress(
                      e.target.value === ''
                        ? ''
                        : Number(e.target.value) || '',
                    )
                  }
                  min={0}
                  max={100}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Progress percentage (0-100). Setting to 100% will mark as completed.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingEnrollment(null);
                  resetForm();
                }}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdate}
                disabled={updatingId === editingEnrollment.id}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
