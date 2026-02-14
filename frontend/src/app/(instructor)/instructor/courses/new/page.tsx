'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { coursesApi, uploadCourseImage, type CreateCourseDto } from '@/lib/api/courses';
import { categoriesApi, type Category } from '@/lib/api/categories';
import { useAuth } from '@/contexts/auth-context';
import { toast } from 'sonner';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { sanitizeHtml } from '@/lib/utils/sanitize';
import { useTranslation } from 'react-i18next';
import { AiCourseAssistant } from '@/components/ai/ai-course-assistant';
import type { CourseGenerationResponse } from '@/lib/api/ai';

type CourseStatus = 'draft' | 'published' | 'archived';

export default function CreateCoursePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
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
    if (!authLoading) {
      if (!user || user.role !== 'instructor') {
        router.push('/instructor/courses');
        return;
      }
      void fetchCategories();
    }
  }, [user, authLoading, router]);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const categoriesData = await categoriesApi.getAll();
      setCategories(categoriesData);
    } catch (err) {
      toast.error('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const handleAIGenerate = async (aiResponse: CourseGenerationResponse) => {
    try {
      setSaving(true);

      console.log('🎯 ========== AI COURSE GENERATION STARTED ==========');
      console.log('📦 Full AI Response:', JSON.stringify(aiResponse, null, 2));

      if (!user || user.role !== 'instructor') {
        toast.error('You must be logged in as an instructor to create courses');
        return;
      }

      const totalDuration = aiResponse.sections.reduce(
        (total, section) =>
          total +
          section.lessons.reduce(
            (sectionTotal, lesson) => sectionTotal + (lesson.estimated_duration || 0),
            0,
          ),
        0,
      );

      const maxDescriptionLength = 50000;
      const truncatedDescription = 
        aiResponse.course_description.length > maxDescriptionLength
          ? aiResponse.course_description.substring(0, maxDescriptionLength - 3) + '...'
          : aiResponse.course_description;

      // Match suggested category with existing categories
      let matchedCategoryId = categoryId || undefined;
      if (aiResponse.suggested_category && categories.length > 0) {
        // Try to find a matching category (case-insensitive)
        const matchedCategory = categories.find(
          (cat) => cat.name.toLowerCase() === aiResponse.suggested_category!.toLowerCase()
        );
        if (matchedCategory) {
          matchedCategoryId = matchedCategory.id;
          console.log('Matched AI suggested category:', aiResponse.suggested_category, '->', matchedCategory.id);
        } else {
          console.log('AI suggested category not found:', aiResponse.suggested_category, 'Available categories:', categories.map(c => c.name));
        }
      }
      
      const courseData: CreateCourseDto = {
        title: aiResponse.course_title,
        description: sanitizeHtml(truncatedDescription),
        shortDescription: aiResponse.learning_outcomes.join('. ').substring(0, 500),
        status: 'draft',
        categoryId: matchedCategoryId,
        durationMinutes: totalDuration,
        aiGenerated: true,
      };

      console.log('📤 ========== SENDING COURSE DATA TO BACKEND ==========');
      console.log('📋 Course data being sent:', { 
        ...courseData, 
        description: '[truncated]'
      });

      const createdCourse = await coursesApi.create(courseData);
      
      console.log('📥 ========== BACKEND RESPONSE ==========');
      console.log('📦 Created course:', {
        id: createdCourse.id,
        title: createdCourse.title,
      });

      // Create sections and lessons
      const { sectionsApi } = await import('@/lib/api/sections');
      const { lessonsApi } = await import('@/lib/api/lessons');

      for (let sectionIndex = 0; sectionIndex < aiResponse.sections.length; sectionIndex++) {
        const sectionData = aiResponse.sections[sectionIndex];
        
        const createdSection = await sectionsApi.createSection(createdCourse.id, {
          title: sectionData.section_title,
          description: sectionData.section_description,
          order: sectionIndex + 1,
          isPublished: false,
        });

        for (let lessonIndex = 0; lessonIndex < sectionData.lessons.length; lessonIndex++) {
          const lessonData = sectionData.lessons[lessonIndex];
          
          const lessonContent = lessonData.lesson_objective 
            ? `<h3>${lessonData.lesson_title}</h3><p>${lessonData.lesson_objective}</p><p><em>This is AI-generated content. Please edit and add your lesson material.</em></p>`
            : `<h3>${lessonData.lesson_title}</h3><p><em>AI-generated lesson. Please add content.</em></p>`;
          
          await lessonsApi.create({
            title: lessonData.lesson_title,
            description: lessonData.lesson_objective?.substring(0, 200) || undefined,
            content: sanitizeHtml(lessonContent),
            type: 'text',
            order: lessonIndex + 1,
            duration: lessonData.estimated_duration,
            sectionId: createdSection.id,
            isPublished: false,
            isPreview: false,
          });
        }
      }

      toast.success('AI-generated course created successfully! Please review and edit before publishing.');
      router.push('/instructor/courses');
    } catch (err: any) {
      let errorMessage = 'Failed to create AI-generated course';
      
      if (err instanceof Error) {
        errorMessage = err.message;
        if (errorMessage.includes('Session expired') || errorMessage.includes('Authentication required') || errorMessage.includes('401')) {
          errorMessage = 'Your session has expired. Please refresh the page and try again.';
        }
      } else if (err?.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err?.response?.data?.error) {
        errorMessage = err.response.data.error;
      } else if (typeof err === 'string') {
        errorMessage = err;
      }
      
      console.error('AI course generation error:', err);
      toast.error(errorMessage, { duration: 10000 });
    } finally {
      setSaving(false);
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

      const courseData: CreateCourseDto = {
        title: title.trim(),
        description: sanitizeHtml(description),
        status,
        thumbnailUrl: finalThumbnailUrl || undefined,
        categoryId: categoryId || undefined,
        durationMinutes: durationMinutes === '' ? undefined : Number(durationMinutes),
      };

      await coursesApi.create(courseData);
      toast.success('Course created successfully!');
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
        Access Denied: Only instructors can create courses.
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
          {t('panel.createCourse')}
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          {t('panel.instructorConfigureCourseDetails')}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* AI Assistant */}
        <div className="mb-6">
          <AiCourseAssistant
            onGenerate={handleAIGenerate}
            existingContent={
              title || description
                ? JSON.stringify({
                    title,
                    description,
                    sections: [],
                  })
                : undefined
            }
          />
        </div>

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
              >
                <option value="draft">{t('panel.draft')}</option>
                <option value="archived">{t('panel.archived')}</option>
              </select>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t('panel.instructorNotePublishApproval')}
              </p>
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
            {saving ? t('panel.saving') : t('panel.createCourse')}
          </button>
        </div>
      </div>
    </div>
  );
}
