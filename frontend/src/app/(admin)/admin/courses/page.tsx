'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { coursesApi, type Course, uploadCourseImage } from '@/lib/api/courses';
import {
  categoriesApi,
  type Category,
} from '@/lib/api/categories';
import { usersApi, type AdminUser } from '@/lib/api/users';
import { sectionsApi } from '@/lib/api/sections';
import { useAuth } from '@/contexts/auth-context';
import { API_BASE_URL } from '@/lib/api/api';
import { toast } from 'sonner';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { sanitizeHtml } from '@/lib/utils/sanitize';
import { useCurrency } from '@/hooks/use-currency';
import { StarRating } from '@/components/rating/star-rating';
import { formatCurrency } from '@/lib/utils/currency';
import { quizApi } from '@/lib/api/quiz';

type CourseStatus = 'draft' | 'published' | 'archived';

export default function AdminCoursesPage() {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { currency, precision } = useCurrency();
  const searchParams = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [instructors, setInstructors] = useState<AdminUser[]>([]);
  const [courseSectionCounts, setCourseSectionCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [courseHasQuiz, setCourseHasQuiz] = useState<Record<string, boolean>>({});

  const [statusTab, setStatusTab] = useState<'all' | 'published' | 'draft'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<CourseStatus>('draft');
  const [priceMMK, setPriceMMK] = useState<number | ''>('');
  const [priceBaht, setPriceBaht] = useState<number | ''>('');
  const [priceUSDT, setPriceUSDT] = useState<number | ''>('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number | ''>('');
  const [instructorId, setInstructorId] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [featured, setFeatured] = useState(false);

  useEffect(() => {
    // Wait for auth to be ready before fetching
    if (authLoading || !isAuthenticated) {
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        const [coursesData, categoriesData, usersData] = await Promise.all([
          coursesApi.getAll(),
          categoriesApi.getAll(),
          usersApi.getAll(),
        ]);
        setCourses(coursesData);
        setCategories(categoriesData);
        // Filter to only instructors and admins (including super admins)
        const instructorsData = usersData.filter(
          (user) =>
            user.role === 'instructor' ||
            user.role === 'admin' ||
            user.role === 'super_admin',
        );
        setInstructors(instructorsData);

        // Fetch section counts for all courses
        const sectionCounts: Record<string, number> = {};
        await Promise.all(
          coursesData.map(async (course) => {
            try {
              const sections = await sectionsApi.getInstructorSections(course.id);
              sectionCounts[course.id] = sections.length;
            } catch {
              sectionCounts[course.id] = 0;
            }
          }),
        );
        setCourseSectionCounts(sectionCounts);

        // Determine which courses already have a course-level quiz
        const quizMap: Record<string, boolean> = {};
        await Promise.all(
          coursesData
            .filter((course) => course.status === 'published')
            .map(async (course) => {
              try {
                const res = await quizApi.getByCourse(course.id);
                quizMap[course.id] = !!res.quiz;
              } catch {
                quizMap[course.id] = false;
              }
            }),
        );
        setCourseHasQuiz(quizMap);

        setError(null);
      } catch (err) {
        // Don't set error if it's an auth redirect (session expired)
        if (err instanceof Error && err.message.includes('Session expired')) {
          return; // Redirect is handled by API client
        }
        setError(
          err instanceof Error ? err.message : 'Failed to load courses',
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [isAuthenticated, authLoading]);

  // Check if we should open the create modal from query params
  useEffect(() => {
    if (searchParams.get('create') === 'true' && !loading && !isModalOpen) {
      openCreateModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, loading, isModalOpen]);

  const resetForm = () => {
    setEditingCourse(null);
    setTitle('');
    setCategoryId('');
    setStatus('draft');
    setPriceMMK('');
    setPriceBaht('');
    setPriceUSDT('');
    setThumbnailUrl('');
    setDescription('');
    setDurationMinutes('');
    setInstructorId('');
    setImageFile(null);
    setFeatured(false);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (course: Course) => {
    setEditingCourse(course);
    setTitle(course.title);
    setCategoryId(course.category?.id ?? '');
    setStatus(course.status as CourseStatus);
    setPriceMMK(course.priceMMK ?? '');
    setPriceBaht(course.priceBaht ?? '');
    setPriceUSDT(course.priceUSDT ?? '');
    setThumbnailUrl(course.thumbnailUrl ?? '');
    setDescription(course.description);
    setDurationMinutes(course.durationMinutes ?? '');
    setInstructorId(course.instructor.id);
    setImageFile(null);
    setFeatured(course.featured ?? false);
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error('Please enter a course title');
      return;
    }
    let finalThumbnailUrl = thumbnailUrl.trim() || undefined;

    if (imageFile) {
      try {
        const uploaded = await uploadCourseImage(imageFile);
        finalThumbnailUrl = uploaded.url;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to upload image');
        return;
      }
    }

    const dto: any = {
      title: title.trim(),
      description: sanitizeHtml(description),
      status,
      thumbnailUrl: finalThumbnailUrl,
      priceMMK: priceMMK === '' ? undefined : Number(priceMMK),
      priceBaht: priceBaht === '' ? undefined : Number(priceBaht),
      priceUSDT: priceUSDT === '' ? undefined : Number(priceUSDT),
      categoryId: categoryId || undefined,
      durationMinutes:
        durationMinutes === '' ? undefined : Number(durationMinutes),
      featured,
    };

    // Always include instructorId when editing (for admin assignment)
    // This ensures the instructor can be changed
    if (editingCourse && instructorId && instructorId.trim() !== '') {
      dto.instructorId = instructorId;
    }

    try {
      setUpdatingId(editingCourse ? editingCourse.id : 'new');
      if (editingCourse) {
        const updated = await coursesApi.update(editingCourse.id, dto);

        // Force a complete refresh by fetching all courses again to ensure instructor is updated
        try {
          const refreshedCourses = await coursesApi.getAll();
          setCourses(refreshedCourses);
        } catch (refreshErr) {
          // Fallback to just updating the single course
          setCourses((prev) =>
            prev.map((c) => (c.id === updated.id ? updated : c)),
          );
        }

        toast.success('Course updated successfully!');
      } else {
        const created = await coursesApi.create(dto);
        setCourses((prev) => [created, ...prev]);
        toast.success('Course created successfully!');
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error('Failed to save course:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to save course');
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePublishToggle = async (course: Course) => {
    try {
      setUpdatingId(course.id);
      const updated =
        course.status === 'published'
          ? await coursesApi.unpublish(course.id)
          : await coursesApi.publish(course.id);
      setCourses((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c)),
      );
      toast.success(
        course.status === 'published'
          ? 'Course unpublished successfully!'
          : 'Course published successfully!',
      );
    } catch (err) {
      console.error('Failed to toggle publish status:', err);
      toast.error(
        err instanceof Error
          ? err.message
          : 'Failed to update course status',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (course: Course) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete course "${course.title}"?`,
    );
    if (!confirmed) return;

    try {
      setUpdatingId(course.id);
      await coursesApi.delete(course.id);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      toast.success('Course deleted successfully!');
    } catch (err) {
      console.error('Failed to delete course:', err);
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete course',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredCourses =
    statusTab === 'all'
      ? courses
      : courses.filter((c) => c.status === statusTab);

  const publishedCourses = courses.filter((c) => c.status === 'published');
  const draftCourses = courses.filter((c) => c.status === 'draft');

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
          {t('panel.coursesManagement')}
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Manage all courses on the platform.
        </p>
      </div>

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('panel.instructorTotalCourses')}</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            {courses.length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('panel.published')}</p>
          <p className="text-2xl font-bold text-green-600 dark:text-green-400">
            {publishedCourses.length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('panel.draft')}</p>
          <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
            {draftCourses.length}
          </p>
        </div>
      </div>

      {/* Tabs: All, Published, Draft */}
      <div className="mb-4 inline-flex rounded-md border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setStatusTab('all')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            statusTab === 'all'
              ? 'bg-white text-slate-900 shadow dark:bg-slate-800 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          {t('panel.coursesTabAll')}
        </button>
        <button
          type="button"
          onClick={() => setStatusTab('published')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            statusTab === 'published'
              ? 'bg-white text-slate-900 shadow dark:bg-slate-800 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          {t('panel.published')}
        </button>
        <button
          type="button"
          onClick={() => setStatusTab('draft')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            statusTab === 'draft'
              ? 'bg-white text-slate-900 shadow dark:bg-slate-800 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          {t('panel.draft')}
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-red-600 dark:text-red-400">Error: {error}</p>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-slate-600 dark:text-slate-400">
            {statusTab === 'all'
              ? t('panel.noCoursesFound')
              : statusTab === 'published'
                ? t('panel.noPublishedCourses')
                : t('panel.noDraftCourses')}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => (
            <div
              key={course.id}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Thumbnail */}
              <div className="relative h-48 w-full overflow-hidden bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20">
                {course.thumbnailUrl ? (
                  <img
                    src={course.thumbnailUrl.startsWith('http') ? course.thumbnailUrl : `${API_BASE_URL}${course.thumbnailUrl}`}
                    alt={course.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <span className="text-6xl opacity-20">📚</span>
                  </div>
                )}
                {/* Status Badge */}
                <div className="absolute right-3 top-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm ${course.status === 'published'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : course.status === 'archived'
                        ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                      }`}
                  >
                    {course.status.charAt(0).toUpperCase() +
                      course.status.slice(1)}
                  </span>
                </div>
              </div>

              {/* Content */}
              <div className="flex flex-1 flex-col p-5">
                <div className="mb-2 flex items-start gap-2">
                  <h3 className="line-clamp-2 flex-1 text-lg font-semibold text-slate-900 dark:text-slate-50">
                    {course.title}
                  </h3>
                  {course.aiGenerated && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                      <svg
                        className="h-3 w-3"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                        />
                      </svg>
                      AI
                    </span>
                  )}
                </div>
                {course.shortDescription && (
                  <p className="mb-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                    {course.shortDescription}
                  </p>
                )}

                {/* Course Meta */}
                <div className="mb-4 flex-1 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Instructor:</span>
                    <span>
                      {course.instructor.fullName || course.instructor.email}
                    </span>
                  </div>
                  {course.category && (
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Category:</span>
                      <span>{course.category.name}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-4">
                    {(course.priceMMK || course.priceBaht || course.priceUSDT) && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">Prices:</span>
                        {course.priceMMK && (
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            {formatCurrency(course.priceMMK, 'MMK', 0)} MMK
                          </span>
                        )}
                        {course.priceBaht && (
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            {formatCurrency(course.priceBaht, 'Baht', 2)} Baht
                          </span>
                        )}
                        {course.priceUSDT && (
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            {formatCurrency(course.priceUSDT, 'USDT', 2)} USDT
                          </span>
                        )}
                      </div>
                    )}
                    {course.durationMinutes > 0 && (
                      <div className="flex items-center gap-1">
                        <span className="font-medium">Duration:</span>
                        <span>{course.durationMinutes} min</span>
                      </div>
                    )}
                    {course.rating != null && Number(course.rating) > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Rating:</span>
                        <div className="flex items-center gap-1">
                          <StarRating rating={Number(course.rating)} readonly size="sm" />
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            {Number(course.rating).toFixed(1)}
                            {course.reviewCount > 0 && ` (${course.reviewCount})`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Students:</span>
                    <span>{course.studentCount}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Sections:</span>
                    <span>{courseSectionCounts[course.id] || 0}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-auto border-t border-slate-200 pt-4 dark:border-slate-800">
                  {/* Row 1: Publish, Edit, Quiz Results */}
                  <div className="mb-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handlePublishToggle(course)}
                      disabled={updatingId === course.id}
                      className="flex-1 rounded-md bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50 disabled:opacity-60"
                    >
                      {course.status === 'published'
                        ? t('panel.unpublish')
                        : t('panel.publish')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(course)}
                      className="flex-1 rounded-md bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {t('panel.edit')}
                    </button>
                    {courseHasQuiz[course.id] ? (
                      <Link
                        href={`/admin/courses/${course.id}/quiz-results`}
                        className="flex-1 rounded-md bg-emerald-50 px-3 py-2 text-center text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300 dark:hover:bg-emerald-900/40"
                      >
                        Quiz Results
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="flex-1 cursor-not-allowed rounded-md bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-400 opacity-70 dark:bg-slate-800 dark:text-slate-500"
                      >
                        Quiz Results
                      </button>
                    )}
                  </div>

                  {/* Row 2: Manage Sections, Delete (half & half) */}
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/admin/courses/${course.id}/sections`}
                      className="flex-1 rounded-md bg-indigo-100 px-3 py-2 text-center text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:hover:bg-indigo-900/50"
                    >
                      {t('panel.manageSections')}
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(course)}
                      disabled={updatingId === course.id}
                      className="flex-1 rounded-md bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50 disabled:opacity-60"
                    >
                      {t('panel.delete')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Course Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-2xl rounded-xl bg-white p-4 shadow-2xl dark:bg-slate-900 sm:p-6">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              {editingCourse ? t('panel.editCourse') : t('panel.addCourse')}
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              {t('panel.configureCourseDetails')}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.title')}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder="Course title"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.category')}
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="">{t('panel.selectCategory')}</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.instructor')}
                </label>
                <select
                  value={instructorId}
                  onChange={(e) => setInstructorId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="">{t('panel.selectInstructor')}</option>
                  {instructors.map((instructor) => (
                    <option key={instructor.id} value={instructor.id}>
                      {instructor.fullName || instructor.email} ({instructor.role})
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
                  onChange={(e) => setStatus(e.target.value as CourseStatus)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="draft">{t('panel.draft')}</option>
                  <option value="published">{t('panel.published')}</option>
                  <option value="archived">{t('panel.archived')}</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="featured"
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <label
                  htmlFor="featured"
                  className="text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Show in Featured Courses on landing page
                </label>
              </div>
              <div className="md:col-span-2">
                <label className="mb-2 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Course Prices (optional)
                </label>
                <div className="grid gap-3 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                      Price (MMK)
                    </label>
                    <input
                      type="number"
                      value={priceMMK}
                      onChange={(e) =>
                        setPriceMMK(
                          e.target.value === '' ? '' : Number(e.target.value) || '',
                        )
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                      min={0}
                      step="1"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                      Price (Baht)
                    </label>
                    <input
                      type="number"
                      value={priceBaht}
                      onChange={(e) =>
                        setPriceBaht(
                          e.target.value === '' ? '' : Number(e.target.value) || '',
                        )
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                      min={0}
                      step="0.01"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                      Price (USDT)
                    </label>
                    <input
                      type="number"
                      value={priceUSDT}
                      onChange={(e) =>
                        setPriceUSDT(
                          e.target.value === '' ? '' : Number(e.target.value) || '',
                        )
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                      min={0}
                      step="0.01"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.durationMinutes')} (optional)
                </label>
                <input
                  type="number"
                  value={durationMinutes}
                  onChange={(e) =>
                    setDurationMinutes(
                      e.target.value === ''
                        ? ''
                        : Number(e.target.value) || '',
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  min={0}
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.thumbnail')} (upload)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200 dark:text-slate-200 dark:file:bg-slate-800 dark:file:text-slate-100 dark:hover:file:bg-slate-700"
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Optional. If you upload an image, it will be stored on the
                  server and used as the thumbnail.
                </p>
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.description')} (rich text)
                </label>
                <RichTextEditor
                  content={description}
                  onChange={setDescription}
                  placeholder="Enter course description..."
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSave();
                }}
                disabled={!title.trim() || updatingId !== null}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {editingCourse ? t('panel.updateCourse') : t('panel.createCourse')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
