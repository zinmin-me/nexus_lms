'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { lessonsApi, type Lesson, type LessonType } from '@/lib/api/lessons';
import { sectionsApi, type Section } from '@/lib/api/sections';
import { coursesApi, type Course } from '@/lib/api/courses';
import { toast } from 'sonner';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { sanitizeHtml } from '@/lib/utils/sanitize';
import { API_BASE_URL } from '@/lib/api/api';
import { VideoUpload } from '@/components/common/video-upload';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { getAccessToken } from '@/lib/utils/token';

interface SortableLessonItemProps {
  lesson: Lesson;
  onEdit: (lesson: Lesson) => void;
  onDelete: (lesson: Lesson) => void;
  onTogglePublish: (lesson: Lesson) => void;
}

function SortableLessonItem({
  lesson,
  onEdit,
  onDelete,
  onTogglePublish,
}: SortableLessonItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lesson.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:gap-4"
    >
      <div
        {...attributes}
        {...listeners}
        className="hidden cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300 sm:block"
      >
        <svg
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 8h16M4 16h16"
          />
        </svg>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile drag handle */}
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300 sm:hidden"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 8h16M4 16h16"
              />
            </svg>
          </div>
          <h3 className="font-semibold text-slate-900 dark:text-slate-50">
            {lesson.title}
          </h3>
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
              lesson.isPublished
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
            }`}
          >
            {lesson.isPublished ? 'Published' : 'Draft'}
          </span>
          <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
            {lesson.type.charAt(0).toUpperCase() + lesson.type.slice(1)}
          </span>
          {lesson.isPreview && (
            <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
              Preview
            </span>
          )}
        </div>
        {lesson.description && (
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
            {lesson.description}
          </p>
        )}
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Order: {lesson.order}
          {lesson.duration && ` • Duration: ${lesson.duration} min`}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
        <button
          onClick={() => onTogglePublish(lesson)}
          className={`rounded-md px-3 py-2 text-sm font-medium sm:py-1.5 ${
            lesson.isPublished
              ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300'
              : 'bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-300'
          }`}
        >
          {lesson.isPublished ? 'Unpublish' : 'Publish'}
        </button>
        <button
          onClick={() => onEdit(lesson)}
          className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:py-1.5"
        >
          Edit
        </button>
        <button
          onClick={() => onDelete(lesson)}
          className="rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 sm:py-1.5"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

export default function InstructorLessonsPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.courseId as string;
  const sectionId = params.sectionId as string;
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [section, setSection] = useState<Section | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<LessonType>('text');
  const [content, setContent] = useState('');
  const [order, setOrder] = useState<number | ''>('');
  const [duration, setDuration] = useState<number | ''>('');
  const [isPublished, setIsPublished] = useState(false);
  const [isPreview, setIsPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor' && courseId && sectionId) {
      void fetchData();
    }
  }, [user, authLoading, courseId, sectionId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [lessonsData, sectionsData, courseData] = await Promise.all([
        lessonsApi.getAll({ sectionId }),
        sectionsApi.getInstructorSections(courseId),
        coursesApi.getById(courseId),
      ]);
      const currentSection = sectionsData.find((s) => s.id === sectionId);
      setLessons(lessonsData.sort((a, b) => a.order - b.order));
      setSection(currentSection || null);
      setCourse(courseData);
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load lessons';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingLesson(null);
    setTitle('');
    setDescription('');
    setType('text');
    setContent('');
    setOrder(lessons.length > 0 ? Math.max(...lessons.map((l) => l.order)) + 1 : 1);
    setDuration('');
    setIsPublished(false);
    setIsPreview(false);
    setPreviewUrl(null);
    setIsModalOpen(true);
  };

  const openEditModal = async (lesson: Lesson) => {
    setEditingLesson(lesson);
    setTitle(lesson.title);
    setDescription(lesson.description || '');
    setType(lesson.type);
    setContent(lesson.content || '');
    setOrder(lesson.order);
    setDuration(lesson.duration || '');
    setIsPublished(lesson.isPublished);
    setIsPreview(lesson.isPreview);
    setEditorKey((prev) => prev + 1); // Force editor remount
    setPreviewUrl(null);

    // If it's a video lesson, try to get the preview URL
    if (lesson.type === 'video' && lesson.content) {
        // Check if content is a UUID (approximate check)
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lesson.content);
        if (isUuid) {
            try {
                const token = getAccessToken();
                const response = await fetch(`${API_BASE_URL}/videos/${lesson.content}/access-url`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (response.ok) {
                    const data = await response.json();
                    setPreviewUrl(data.url);
                }
            } catch (e) {
                console.error("Failed to load video preview", e);
            }
        } else {
             // Backward compatibility for old uploads
             setPreviewUrl(`${API_BASE_URL}${lesson.content}`);
        }
    }

    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingLesson(null);
    resetForm();
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setType('text');
    setContent('');
    setOrder('');
    setDuration('');
    setIsPublished(false);
    setIsPreview(false);
    setPreviewUrl(null);
  };

  const handleVideoUploadComplete = (videoId: string, filename: string) => {
      setContent(videoId);
       // Auto fill title if empty
      if (!title) {
          setTitle(filename.replace(/\.[^/.]+$/, ""));
      }
      // Fetch preview for the newly uploaded video
      const loadPreview = async () => {
        try {
            const token = getAccessToken();
            const response = await fetch(`${API_BASE_URL}/videos/${videoId}/access-url`, {
                 headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                const data = await response.json();
                setPreviewUrl(data.url);
            }
        } catch (e) { console.error(e); }
      };
      void loadPreview();
  };

  const handleSave = async () => {
    if (!title.trim() || order === '') {
      toast.error('Title and order are required');
      return;
    }

    try {
      setSaving(true);
      let finalContent = content.trim() || undefined;

      if (editingLesson) {
        await lessonsApi.update(editingLesson.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          type,
          content: finalContent ? (type === 'video' ? finalContent : sanitizeHtml(finalContent)) : undefined,
          order: Number(order),
          duration: duration === '' ? undefined : Number(duration),
          isPublished,
          isPreview,
        });
        toast.success('Lesson updated successfully!');
      } else {
        await lessonsApi.create({
          title: title.trim(),
          description: description.trim() || undefined,
          type,
          content: finalContent ? (type === 'video' ? finalContent : sanitizeHtml(finalContent)) : undefined,
          order: Number(order),
          duration: duration === '' ? undefined : Number(duration),
          sectionId: sectionId,
          isPublished,
          isPreview,
        });
        toast.success('Lesson created successfully!');
      }
      closeModal();
      await fetchData();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to save lesson';
      toast.error(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lesson: Lesson) => {
    if (
      !window.confirm(
        `Are you sure you want to delete "${lesson.title}"? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await lessonsApi.remove(lesson.id);
      toast.success('Lesson deleted successfully!');
      await fetchData();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to delete lesson';
      toast.error(errorMessage);
    }
  };

  const handleTogglePublish = async (lesson: Lesson) => {
    try {
      await lessonsApi.update(lesson.id, {
        isPublished: !lesson.isPublished,
      });
      toast.success(
        `Lesson ${!lesson.isPublished ? 'published' : 'unpublished'} successfully!`,
      );
      await fetchData();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to update lesson';
      toast.error(errorMessage);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = lessons.findIndex((l) => l.id === active.id);
    const newIndex = lessons.findIndex((l) => l.id === over.id);

    const newLessons = arrayMove(lessons, oldIndex, newIndex);

    // Update order numbers
    const reorderedLessons = newLessons.map((lesson, index) => ({
      ...lesson,
      order: index + 1,
    }));

    try {
      setReordering(true);
      // Update each lesson's order
      await Promise.all(
        reorderedLessons.map((lesson) =>
          lessonsApi.update(lesson.id, { order: lesson.order }),
        ),
      );
      setLessons(newLessons);
      toast.success('Lessons reordered successfully!');
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to reorder lessons';
      toast.error(errorMessage);
      await fetchData(); // Revert on error
    } finally {
      setReordering(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading lessons...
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
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <button
            onClick={() => router.back()}
            className="mb-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            {t('panel.instructorBackToSections')}
          </button>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
            {t('panel.instructorManageLessons')}
          </h1>
          {section && course && (
            <p className="mt-1 truncate text-sm text-slate-600 dark:text-slate-400 sm:mt-2 sm:text-base">
              {t('panel.instructorCourse')} {course.title} • {t('panel.instructorSection')} {section.title}
            </p>
          )}
        </div>
        <button
          onClick={openCreateModal}
          className="w-full shrink-0 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
        >
          {t('panel.instructorAddLesson')}
        </button>
      </div>

      {lessons.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-slate-600 dark:text-slate-400">
            {t('panel.instructorNoLessonsYet')}
          </p>
          <button
            onClick={openCreateModal}
            className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {t('panel.instructorCreateFirstLesson')}
          </button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={lessons.map((l) => l.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-4">
              {lessons.map((lesson) => (
                <SortableLessonItem
                  key={lesson.id}
                  lesson={lesson}
                  onEdit={openEditModal}
                  onDelete={handleDelete}
                  onTogglePublish={handleTogglePublish}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4">
          <div className="my-auto w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-2xl font-bold text-slate-900 dark:text-slate-50">
              {editingLesson ? t('panel.editLesson') : t('panel.createLesson')}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.lessonTitle')} *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  placeholder={t('panel.instructorLessonTitle')}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.description')}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  placeholder={t('panel.lessonDescription')}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.type')} *
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as LessonType)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  >
                    <option value="text">{t('panel.text')}</option>
                    <option value="video">{t('panel.video')}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.order')} *
                  </label>
                  <input
                    type="number"
                    value={order}
                    onChange={(e) =>
                      setOrder(
                        e.target.value === '' ? '' : Number(e.target.value) || '',
                      )
                    }
                    min={1}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  />
                </div>
              </div>
              
              {type === 'video' && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.videoFile')}
                  </label>
                  
                  <div className="mb-4">
                      <VideoUpload onUploadComplete={handleVideoUploadComplete} />
                  </div>
                  
                  {/* Video Preview */}
                  {previewUrl && (
                    <div className="mt-4">
                      <label className="mb-2 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Video Preview
                      </label>
                      <div className="relative rounded-lg border border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                        <video
                          src={previewUrl}
                          controls
                          className="w-full rounded-lg"
                          style={{ maxHeight: '400px' }}
                        >
                          Your browser does not support the video tag.
                        </video>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {type === 'text' && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.content')} ({t('panel.lessonContent')})
                  </label>
                  <RichTextEditor
                    key={`${editingLesson?.id || 'new'}-${type}-${editorKey}`}
                    content={content}
                    onChange={setContent}
                    placeholder={t('panel.lessonContent')}
                  />
                </div>
              )}
              {type === 'video' && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Duration (minutes, optional)
                  </label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) =>
                      setDuration(
                        e.target.value === ''
                          ? ''
                          : Number(e.target.value) || '',
                      )
                    }
                    min={0}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  />
                </div>
              )}
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.published')}
                  </span>
                </label>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !title.trim() || order === ''}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? t('panel.saving') : editingLesson ? t('panel.updateLessonButton') : t('panel.createLessonButton')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
