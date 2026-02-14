'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { coursesApi, type Course, uploadCourseImage, type UpdateCourseDto } from '@/lib/api/courses';
import { categoriesApi, type Category } from '@/lib/api/categories';
import { useAuth } from '@/contexts/auth-context';
import { toast } from 'sonner';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { sanitizeHtml } from '@/lib/utils/sanitize';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '@/lib/api/api';

type CourseStatus = 'draft' | 'published' | 'archived';

export default function EditCoursePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useParams();
  const courseId = params.courseId as string;
  const { user, isLoading: authLoading } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<Course | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<CourseStatus>('draft');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number | ''>('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor' && courseId) {
      void fetchData();
    }
  }, [user, authLoading, courseId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [courseData, categoriesData] = await Promise.all([
        coursesApi.getById(courseId),
        categoriesApi.getAll(),
      ]);

      // Verify the course belongs to the instructor
      if (courseData.instructor.id !== user?.id && user?.role !== 'admin' && user?.role !== 'super_admin') {
        toast.error('You can only edit your own courses');
        router.push('/instructor/courses');
        return;
      }

      setCourse(courseData);
      setTitle(courseData.title);
      setCategoryId(courseData.category?.id ?? '');
      setStatus(courseData.status as CourseStatus);
      setThumbnailUrl(courseData.thumbnailUrl ?? '');
      setDescription(courseData.description);
      setDurationMinutes(courseData.durationMinutes ?? '');
      setCategories(categoriesData);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load course';
      toast.error(errorMessage);
      router.push('/instructor/courses');
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.match(/^image\/(jpg|jpeg|png|gif|webp)$/)) {
        toast.error('Please select a valid image file (JPG, PNG, GIF, or WebP)');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB');
        return;
      }
      setImageFile(file);
    }
  };

  const handleSave = async () => {
    if (!title.trim() || !description.trim()) {
      toast.error('Title and description are required');
      return;
    }

    try {
      setSaving(true);
      let finalThumbnailUrl = thumbnailUrl;

      if (imageFile) {
        try {
          const uploaded = await uploadCourseImage(imageFile);
          finalThumbnailUrl = uploaded.url;
        } catch (err) {
          toast.error('Failed to upload image');
          return;
        }
      }

      const courseData: UpdateCourseDto = {
        title: title.trim(),
        description: sanitizeHtml(description),
        status,
        thumbnailUrl: finalThumbnailUrl || undefined,
        categoryId: categoryId || undefined,
        durationMinutes: durationMinutes === '' ? undefined : Number(durationMinutes),
      };

      await coursesApi.update(courseId, courseData);
      toast.success('Course updated successfully!');
      router.push('/instructor/courses');
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to save course';
      toast.error(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading...
      </div>
    );
  }

  if (!user || user.role !== 'instructor') {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Access Denied: Only instructors can edit courses.
      </div>
    );
  }

  if (!course) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Course not found.
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
          {t('panel.editCourse')}
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          {t('panel.instructorConfigureCourseDetails')}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-6">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('panel.title')} *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              placeholder={t('panel.instructorCourseTitle')}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t('panel.category')}
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              >
                <option value="">{t('panel.instructorNone')}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t('panel.status')}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CourseStatus)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                disabled={course.status === 'published'}
              >
                <option value="draft">{t('panel.draft')}</option>
                {course.status === 'published' && (
                  <option value="published">{t('panel.published')}</option>
                )}
                <option value="archived">{t('panel.archived')}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('panel.instructorDurationOptional')}
            </label>
            <input
              type="number"
              value={durationMinutes}
              onChange={(e) =>
                setDurationMinutes(
                  e.target.value === '' ? '' : Number(e.target.value) || '',
                )
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              min={0}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('panel.instructorThumbnailUpload')}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200 dark:text-slate-200 dark:file:bg-slate-800 dark:file:text-slate-100 dark:hover:file:bg-slate-700"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('panel.instructorThumbnailHelp')}
            </p>
            {thumbnailUrl && (
              <div className="mt-2">
                <img
                  src={
                    thumbnailUrl.startsWith('http')
                      ? thumbnailUrl
                      : `${API_BASE_URL}${thumbnailUrl}`
                  }
                  alt="Current thumbnail"
                  className="h-32 w-48 rounded-md object-cover"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('panel.instructorDescriptionRichText')} *
            </label>
            <RichTextEditor
              content={description}
              onChange={setDescription}
              placeholder={t('panel.instructorEnterCourseDescription')}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Link
            href="/instructor/courses"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t('common.cancel')}
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={!title.trim() || !description.trim() || saving}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? t('panel.saving') : t('panel.instructorSaveChanges')}
          </button>
        </div>
      </div>
    </div>
  );
}
