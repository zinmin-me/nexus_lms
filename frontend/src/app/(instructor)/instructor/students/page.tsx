'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  instructorStudentsApi,
  type MyStudent,
  type CourseStudent,
  type StudentProgress,
} from '@/lib/api/instructor-students';
import { coursesApi, type Course } from '@/lib/api/courses';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';

export default function InstructorStudentsPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [viewMode, setViewMode] = useState<'all' | 'course'>('all');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courses, setCourses] = useState<Course[]>([]);
  const [allStudents, setAllStudents] = useState<MyStudent[]>([]);
  const [courseStudents, setCourseStudents] = useState<CourseStudent[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentProgress | null>(
    null,
  );
  const [isProgressModalOpen, setIsProgressModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor') {
      void fetchData();
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (viewMode === 'course' && selectedCourseId) {
      void fetchCourseStudents();
    }
  }, [viewMode, selectedCourseId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [studentsData, coursesData] = await Promise.all([
        instructorStudentsApi.getAllMyStudents(),
        coursesApi.getAll(),
      ]);
      setAllStudents(studentsData);
      // Filter to only instructor's courses
      const myCourses = coursesData.filter(
        (c) => c.instructor.id === user?.id,
      );
      setCourses(myCourses);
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

  const fetchCourseStudents = async () => {
    if (!selectedCourseId) return;

    try {
      setLoading(true);
      const data = await instructorStudentsApi.getCourseStudents(
        selectedCourseId,
      );
      setCourseStudents(data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load course students',
      );
    } finally {
      setLoading(false);
    }
  };

  const openStudentProgress = async (studentId: string, courseId: string) => {
    try {
      const progress = await instructorStudentsApi.getStudentProgress(
        studentId,
        courseId,
      );
      setSelectedStudent(progress);
      setIsProgressModalOpen(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load student progress',
      );
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading students...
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

  if (!user || user.role !== 'instructor') {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Access Denied: Only instructors can view this page.
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
            {t('panel.instructorMyStudents')}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            {t('panel.instructorViewTrackStudents')}
          </p>
        </div>
      </div>

      {/* View Mode Toggle */}
      <div className="mb-6 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:gap-4 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => {
            setViewMode('all');
            setSelectedCourseId('');
          }}
          className={`rounded-md px-4 py-2 text-sm font-semibold ${
            viewMode === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {t('panel.instructorAllStudents')}
        </button>
        <button
          type="button"
          onClick={() => setViewMode('course')}
          className={`rounded-md px-4 py-2 text-sm font-semibold ${
            viewMode === 'course'
              ? 'bg-blue-600 text-white'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {t('panel.instructorByCourse')}
        </button>
        {viewMode === 'course' && (
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
          >
            <option value="">{t('panel.instructorSelectCourse')}</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* All Students View */}
      {viewMode === 'all' && (
        <div className="space-y-4">
          {allStudents.map((student) => (
            <div
              key={student.studentId}
              className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                    {student.studentName}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {student.studentEmail}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    {student.totalEnrollments} {student.totalEnrollments !== 1 ? t('panel.instructorCoursesPlural') : t('panel.instructorCourseSingular')}
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {t('panel.instructorEnrolledCourses')}
                </h4>
                {student.courses.map((course) => (
                  <div
                    key={course.enrollmentId}
                    className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-50">
                        {course.courseTitle}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {t('panel.instructorProgress')} {course.progress}% • {t('panel.instructorEnrolled')}{' '}
                        {format(new Date(course.enrollmentDate), 'MMM d, yyyy')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openStudentProgress(student.studentId, course.courseId)
                      }
                      className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      {t('panel.instructorViewProgress')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {allStudents.length === 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-slate-600 dark:text-slate-400">
                {t('panel.instructorNoStudentsEnrolled')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Course Students View */}
      {viewMode === 'course' && selectedCourseId && (
        <>
          {/* Desktop Table - hidden on mobile */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm lg:block dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorStudent')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorEnrollmentDate')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.progress')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorLastActivity')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {courseStudents.map((student) => (
                  <tr
                    key={student.enrollmentId}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-50">
                          {student.studentName}
                        </div>
                        <div className="text-sm text-slate-500 dark:text-slate-400">
                          {student.studentEmail}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                      {format(new Date(student.enrollmentDate), 'MMM d, yyyy')}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2.5 min-w-24 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-all dark:bg-blue-500"
                            style={{ width: `${student.progress}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-50">
                          {student.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                      {student.lastActivity
                        ? format(new Date(student.lastActivity), 'MMM d, yyyy')
                        : 'Never'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                      <button
                        type="button"
                        onClick={() =>
                          openStudentProgress(student.studentId, selectedCourseId)
                        }
                        className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        {t('panel.instructorViewProgress')}
                      </button>
                    </td>
                  </tr>
                ))}
                {courseStudents.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-sm text-slate-500"
                    >
                      {t('panel.instructorNoStudentsInCourse')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards - visible on smaller screens */}
          <div className="space-y-4 lg:hidden">
            {courseStudents.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-slate-600 dark:text-slate-400">
                  {t('panel.instructorNoStudentsInCourse')}
                </p>
              </div>
            ) : (
              courseStudents.map((student) => (
                <div
                  key={student.enrollmentId}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="mb-3">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-50">
                      {student.studentName}
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {student.studentEmail}
                    </p>
                  </div>
                  <div className="mb-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">
                        {t('panel.progress')}
                      </span>
                      <span className="font-medium text-slate-900 dark:text-slate-50">
                        {student.progress}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all dark:bg-blue-500"
                        style={{ width: `${student.progress}%` }}
                      />
                    </div>
                  </div>
                  <div className="mb-4 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">
                        {t('panel.instructorEnrollmentDate')}:
                      </span>
                      <p className="font-medium text-slate-900 dark:text-slate-50">
                        {format(new Date(student.enrollmentDate), 'MMM d, yyyy')}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">
                        {t('panel.instructorLastActivity')}:
                      </span>
                      <p className="font-medium text-slate-900 dark:text-slate-50">
                        {student.lastActivity
                          ? format(new Date(student.lastActivity), 'MMM d, yyyy')
                          : 'Never'}
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        openStudentProgress(student.studentId, selectedCourseId)
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-blue-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400 dark:hover:bg-slate-700"
                    >
                      {t('panel.instructorViewProgress')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Student Progress Modal */}
      {isProgressModalOpen && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {t('panel.instructorStudentProgress')}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsProgressModalOpen(false);
                  setSelectedStudent(null);
                }}
                className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
                  {selectedStudent.studentName}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {selectedStudent.studentEmail}
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.instructorOverallProgress')}
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {selectedStudent.overallProgress}%
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full bg-blue-600 transition-all dark:bg-blue-500"
                    style={{ width: `${selectedStudent.overallProgress}%` }}
                  />
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
                  {t('panel.instructorLessonProgress')}
                </h3>
                <div className="space-y-2">
                  {selectedStudent.lessonProgress.map((lesson) => (
                    <div
                      key={lesson.lessonId}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <p className="font-medium text-slate-900 dark:text-slate-50">
                          {lesson.lessonTitle}
                        </p>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            lesson.status === 'completed'
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                              : lesson.status === 'in_progress'
                                ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {lesson.status.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                      {lesson.watchPercentage > 0 && (
                        <div className="mb-2">
                          <div className="mb-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                            <span>{t('panel.instructorWatchProgress')}</span>
                            <span>{lesson.watchPercentage}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                            <div
                              className="h-full bg-blue-600 transition-all dark:bg-blue-500"
                              style={{ width: `${lesson.watchPercentage}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {lesson.completedAt && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {t('panel.instructorCompleted')}{' '}
                          {format(new Date(lesson.completedAt), 'MMM d, yyyy')}
                        </p>
                      )}
                    </div>
                  ))}
                  {selectedStudent.lessonProgress.length === 0 && (
                    <p className="text-sm text-slate-500">
                      {t('panel.instructorNoLessonProgress')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
