'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import { sectionsApi, type Section } from '@/lib/api/sections';
import { coursesApi, type Course } from '@/lib/api/courses';
import { toast } from 'sonner';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { RichTextRenderer } from '@/components/editor/rich-text-renderer';
import { sanitizeHtml } from '@/lib/utils/sanitize';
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

interface SortableSectionItemProps {
  section: Section;
  onEdit: (section: Section) => void;
  onDelete: (section: Section) => void;
  onTogglePublish: (section: Section) => void;
}

function SortableSectionItem({
  section,
  onEdit,
  onDelete,
  onTogglePublish,
}: SortableSectionItemProps) {
  const { t } = useTranslation();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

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
            {section.title}
          </h3>
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
              section.isPublished
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
            }`}
          >
            {section.isPublished ? 'Published' : 'Draft'}
          </span>
          {section.isLocked && (
            <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
              🔒 Locked
            </span>
          )}
        </div>
        {section.description && (
          <div className="mt-1 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
            <RichTextRenderer content={section.description} />
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2 sm:gap-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Order: {section.order} • Lessons: {section.lessonCount || 0}
          </p>
          <Link
            href={`/admin/courses/${section.courseId}/sections/${section.id}/lessons`}
            className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            {t('panel.manageLessons')} →
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
        <button
          onClick={() => onTogglePublish(section)}
          className={`rounded-md px-3 py-2 text-sm font-medium sm:py-1.5 ${
            section.isPublished
              ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300'
              : 'bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-300'
          }`}
        >
          {section.isPublished ? 'Unpublish' : 'Publish'}
        </button>
        <button
          onClick={() => onEdit(section)}
          className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:py-1.5"
        >
          Edit
        </button>
        <button
          onClick={() => onDelete(section)}
          className="rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 sm:py-1.5"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

export default function AdminCourseSectionsPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useTranslation();
  const courseId = params.courseId as string;
  const { user, isLoading: authLoading } = useAuth();
  const [sections, setSections] = useState<Section[]>([]);
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [unlockAt, setUnlockAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);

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
    if (
      !authLoading &&
      (user?.role === 'admin' || user?.role === 'super_admin') &&
      courseId
    ) {
      void fetchData();
    }
  }, [user, authLoading, courseId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [sectionsData, courseData] = await Promise.all([
        sectionsApi.getInstructorSections(courseId),
        coursesApi.getById(courseId),
      ]);
      setSections(sectionsData.sort((a, b) => a.order - b.order));
      setCourse(courseData);
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load sections';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingSection(null);
    setTitle('');
    setDescription('');
    setIsPublished(false);
    setIsLocked(false);
    setUnlockAt('');
    setIsModalOpen(true);
  };

  const openEditModal = (section: Section) => {
    setEditingSection(section);
    setTitle(section.title);
    setDescription(section.description || '');
    setIsPublished(section.isPublished);
    setIsLocked(section.isLocked);
    setUnlockAt(
      section.unlockAt
        ? new Date(section.unlockAt).toISOString().slice(0, 16)
        : ''
    );
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingSection(null);
    resetForm();
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setIsPublished(false);
    setIsLocked(false);
    setUnlockAt('');
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error('Title is required');
      return;
    }

    try {
      setSaving(true);
      if (editingSection) {
        await sectionsApi.updateSection(courseId, editingSection.id, {
          title: title.trim(),
          description: sanitizeHtml(description) || undefined,
          isPublished,
          isLocked,
          unlockAt: isLocked && unlockAt ? unlockAt : null,
        });
        toast.success('Section updated successfully!');
      } else {
        await sectionsApi.createSection(courseId, {
          title: title.trim(),
          description: sanitizeHtml(description) || undefined,
          isPublished,
          isLocked,
          unlockAt: isLocked && unlockAt ? unlockAt : undefined,
        });
        toast.success('Section created successfully!');
      }
      closeModal();
      await fetchData();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to save section';
      toast.error(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (section: Section) => {
    if (
      !window.confirm(
        `Are you sure you want to delete "${section.title}"? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await sectionsApi.deleteSection(courseId, section.id);
      toast.success('Section deleted successfully!');
      await fetchData();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to delete section';
      toast.error(errorMessage);
    }
  };

  const handleTogglePublish = async (section: Section) => {
    try {
      await sectionsApi.updateSection(courseId, section.id, {
        isPublished: !section.isPublished,
      });
      toast.success(
        `Section ${
          !section.isPublished ? 'published' : 'unpublished'
        } successfully!`,
      );
      await fetchData();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to update section';
      toast.error(errorMessage);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = sections.findIndex((s) => s.id === active.id);
    const newIndex = sections.findIndex((s) => s.id === over.id);

    const newSections = arrayMove(sections, oldIndex, newIndex);

    // Update order numbers
    const reorderedSections = newSections.map((section, index) => ({
      sectionId: section.id,
      order: index + 1,
    }));

    try {
      setReordering(true);
      await sectionsApi.reorderSections(courseId, reorderedSections);
      setSections(newSections);
      toast.success('Sections reordered successfully!');
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to reorder sections';
      toast.error(errorMessage);
      await fetchData(); // Revert on error
    } finally {
      setReordering(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading sections...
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
        Access Denied: Only admins can view this page.
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <button
            onClick={() => router.push('/admin/courses')}
            className="mb-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            ← Back to Courses
          </button>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
            {t('panel.manageSections')}
          </h1>
          {course && (
            <p className="mt-1 truncate text-sm text-slate-600 dark:text-slate-400 sm:mt-2 sm:text-base">
              Course: {course.title}
            </p>
          )}
        </div>
        <button
          onClick={openCreateModal}
          className="w-full shrink-0 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
        >
          + Add Section
        </button>
      </div>

      {sections.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-slate-600 dark:text-slate-400">
            No sections yet. Create your first section to organize your course
            content.
          </p>
          <button
            onClick={openCreateModal}
            className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Create First Section
          </button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={sections.map((s) => s.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-4">
              {sections.map((section) => (
                <SortableSectionItem
                  key={section.id}
                  section={section}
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
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-2xl font-bold text-slate-900 dark:text-slate-50">
              {editingSection ? t('panel.editSection') : t('panel.createSection')}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.sectionTitle')} *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  placeholder={t('panel.sectionTitle')}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.description')}
                </label>
                <RichTextEditor
                  content={description}
                  onChange={setDescription}
                  placeholder={t('panel.sectionDescription')}
                />
              </div>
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
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isLocked}
                    onChange={(e) => setIsLocked(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.locked')}
                  </span>
                </label>
              </div>
              {isLocked && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.unlockDateAndTime')}
                  </label>
                  <input
                    type="datetime-local"
                    value={unlockAt}
                    onChange={(e) => setUnlockAt(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  />
                </div>
              )}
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
                disabled={saving || !title.trim()}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? t('panel.saving') : editingSection ? t('panel.updateSectionButton') : t('panel.createSectionButton')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

