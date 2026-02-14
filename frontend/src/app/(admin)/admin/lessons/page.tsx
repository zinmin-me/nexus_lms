'use client';

import { useEffect, useState } from 'react';
import { lessonsApi, type Lesson, type LessonType, uploadLessonVideo } from '@/lib/api/lessons';
import { coursesApi, type Course } from '@/lib/api/courses';
import { sectionsApi, type Section } from '@/lib/api/sections';
import { useAuth } from '@/contexts/auth-context';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { sanitizeHtml } from '@/lib/utils/sanitize';

export default function AdminLessonsPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [sections, setSections] = useState<Section[]>([]); // All sections for card display
  const [filteredSections, setFilteredSections] = useState<Section[]>([]); // Sections filtered by course for form
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<LessonType>('text');
  const [content, setContent] = useState('');
  const [order, setOrder] = useState(1);
  const [duration, setDuration] = useState<number | ''>('');
  const [courseId, setCourseId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);

  useEffect(() => {
    // Wait for auth to be ready before fetching
    if (authLoading || !isAuthenticated) {
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        const [lessonsData, coursesData, sectionsData] = await Promise.all([
          lessonsApi.getAll(),
          coursesApi.getAll(),
          sectionsApi.getAllSections(),
        ]);
        setLessons(lessonsData);
        setCourses(coursesData);
        setSections(sectionsData);
        setError(null);
      } catch (err) {
        if (err instanceof Error && err.message.includes('Session expired')) {
          return;
        }
        setError(
          err instanceof Error ? err.message : 'Failed to load lessons',
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [isAuthenticated, authLoading]);

  useEffect(() => {
    // Wait for auth to be ready before fetching filtered sections for form
    if (authLoading || !isAuthenticated) {
      return;
    }

    if (courseId) {
      const fetchSections = async () => {
        try {
          const sectionsData = await sectionsApi.getInstructorSections(courseId);
          setFilteredSections(sectionsData);
        } catch (err) {
          // Don't set error if it's an auth redirect (session expired)
          if (err instanceof Error && err.message.includes('Session expired')) {
            return; // Redirect is handled by API client
          }
          setFilteredSections([]);
        }
      };
      void fetchSections();
    } else {
      setFilteredSections([]);
      setSectionId('');
    }
  }, [courseId, isAuthenticated, authLoading]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setType('text');
    setContent('');
    setOrder(1);
    setDuration('');
    setCourseId('');
    setSectionId('');
    setVideoFile(null);
    setEditingLesson(null);
  };

  const openAddModal = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const openEditModal = async (lesson: Lesson) => {
    setEditingLesson(lesson);
    setTitle(lesson.title);
    setDescription(lesson.description ?? '');
    setType(lesson.type);
    setContent(lesson.content ?? '');
    setOrder(lesson.order);
    setDuration(lesson.duration ?? '');
    setSectionId(lesson.sectionId);
    setVideoFile(null); // Reset video file on edit, user can re-upload

    // Find course ID from the section
    // We need to search through all courses to find which one has this section
    // For now, let's try to find it from the sections we might have loaded
    // Or fetch sections for each course until we find the matching section
    let foundCourseId = '';
    for (const course of courses) {
      try {
        const sectionsData = await sectionsApi.getInstructorSections(course.id);
        const matchingSection = sectionsData.find((s: Section) => s.id === lesson.sectionId);
        if (matchingSection) {
          foundCourseId = course.id;
          setFilteredSections(sectionsData);
          break;
        }
      } catch {
        // Continue to next course
      }
    }
    setCourseId(foundCourseId);

    setIsEditModalOpen(true);
  };

  const handleCreate = async () => {
    if (!title.trim() || !courseId.trim() || !sectionId.trim()) return;

    let finalContent = content.trim() || undefined;

    // Upload video if file is selected and type is video
    if (videoFile && type === 'video') {
      try {
        const uploaded = await uploadLessonVideo(videoFile);
        finalContent = uploaded.url;
      } catch {
        // Silently fail; in real app, surface toast notification
        return;
      }
    }

    try {
      setUpdatingId('new');
      const created = await lessonsApi.create({
        title: title.trim(),
        description: description.trim() || undefined,
        type,
        content: finalContent ? (type === 'video' ? finalContent : sanitizeHtml(finalContent)) : undefined,
        order,
        duration: duration === '' ? undefined : Number(duration),
        sectionId: sectionId.trim(),
      });
      setLessons((prev) => [created, ...prev]);
      setIsAddModalOpen(false);
      resetForm();
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdate = async () => {
    if (!editingLesson || !title.trim()) return;

    let finalContent = content.trim() || undefined;

    // Upload video if file is selected and type is video
    if (videoFile && type === 'video') {
      try {
        const uploaded = await uploadLessonVideo(videoFile);
        finalContent = uploaded.url;
      } catch {
        // Silently fail; in real app, surface toast notification
        return;
      }
    }

    try {
      setUpdatingId(editingLesson.id);
      const updated = await lessonsApi.update(editingLesson.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        type,
        content: finalContent ? (type === 'video' ? finalContent : sanitizeHtml(finalContent)) : undefined,
        order,
        duration: duration === '' ? undefined : Number(duration),
      });
      setLessons((prev) =>
        prev.map((l) => (l.id === updated.id ? updated : l)),
      );
      setIsEditModalOpen(false);
      resetForm();
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (lesson: Lesson) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete lesson "${lesson.title}"?`,
    );
    if (!confirmed) return;

    try {
      setUpdatingId(lesson.id);
      await lessonsApi.remove(lesson.id);
      setLessons((prev) => prev.filter((l) => l.id !== lesson.id));
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
            Lessons Management
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Manage lessons across courses and sections.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + Add Lesson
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
      ) : lessons.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-slate-600 dark:text-slate-400">
            No lessons created yet.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {lessons.map((lesson) => {
            const section = sections.find((s) => s.id === lesson.sectionId);
            const course = section
              ? courses.find((c) => c.id === section.courseId)
              : null;

            const getTypeIcon = (type: LessonType) => {
              switch (type) {
                case 'video':
                  return '🎥';
                case 'quiz':
                  return '❓';
                case 'assignment':
                  return '📝';
                default:
                  return '📄';
              }
            };

            const getTypeColor = (type: LessonType) => {
              switch (type) {
                case 'video':
                  return 'from-red-100 to-pink-100 dark:from-red-900/20 dark:to-pink-900/20';
                case 'quiz':
                  return 'from-yellow-100 to-orange-100 dark:from-yellow-900/20 dark:to-orange-900/20';
                case 'assignment':
                  return 'from-purple-100 to-indigo-100 dark:from-purple-900/20 dark:to-indigo-900/20';
                default:
                  return 'from-blue-100 to-cyan-100 dark:from-blue-900/20 dark:to-cyan-900/20';
              }
            };

            return (
              <div
                key={lesson.id}
                className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Header with Type Icon */}
                <div
                  className={`relative h-32 w-full overflow-hidden bg-gradient-to-br ${getTypeColor(lesson.type)}`}
                >
                  <div className="flex h-full items-center justify-center">
                    <span className="text-5xl opacity-30">
                      {getTypeIcon(lesson.type)}
                    </span>
                  </div>
                  {/* Type Badge */}
                  <div className="absolute right-3 top-3">
                    <span className="inline-flex rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm dark:bg-slate-800/90 dark:text-slate-300">
                      {lesson.type.charAt(0).toUpperCase() +
                        lesson.type.slice(1)}
                    </span>
                  </div>
                  {/* Published/Preview Badges */}
                  <div className="absolute left-3 top-3 flex flex-col gap-1">
                    {lesson.isPublished && (
                      <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                        Published
                      </span>
                    )}
                    {lesson.isPreview && (
                      <span className="inline-flex rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                        Preview
                      </span>
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className="p-5">
                  <h3 className="mb-2 line-clamp-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
                    {lesson.title}
                  </h3>
                  {lesson.description && (
                    <p className="mb-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                      {lesson.description}
                    </p>
                  )}

                  {/* Lesson Meta */}
                  <div className="mb-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                    {course && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Course:</span>
                        <span className="truncate">{course.title}</span>
                      </div>
                    )}
                    {section && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Section:</span>
                        <span className="truncate">{section.title}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1">
                        <span className="font-medium">Order:</span>
                        <span>{lesson.order}</span>
                      </div>
                      {lesson.duration && (
                        <div className="flex items-center gap-1">
                          <span className="font-medium">Duration:</span>
                          <span>{lesson.duration} min</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => openEditModal(lesson)}
                      className="flex-1 rounded-md bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(lesson)}
                      disabled={updatingId === lesson.id}
                      className="rounded-md bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Lesson Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              Add Lesson
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Create a new lesson for a section.
            </p>
            <LessonForm
              title={title}
              description={description}
              type={type}
              content={content}
              order={order}
              duration={duration}
              courseId={courseId}
              sectionId={sectionId}
              videoFile={videoFile}
              courses={courses}
              sections={filteredSections}
              setTitle={setTitle}
              setDescription={setDescription}
              setType={setType}
              setContent={setContent}
              setOrder={setOrder}
              setDuration={setDuration}
              setCourseId={setCourseId}
              setSectionId={setSectionId}
              setVideoFile={setVideoFile}
            />
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsAddModalOpen(false);
                  resetForm();
                }}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={
                  !title.trim() ||
                  !courseId.trim() ||
                  !sectionId.trim() ||
                  updatingId === 'new'
                }
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Lesson Modal */}
      {isEditModalOpen && editingLesson && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              Edit Lesson
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Update lesson details.
            </p>
            <LessonForm
              title={title}
              description={description}
              type={type}
              content={content}
              order={order}
              duration={duration}
              courseId={courseId}
              sectionId={sectionId}
              videoFile={videoFile}
              courses={courses}
              sections={filteredSections}
              setTitle={setTitle}
              setDescription={setDescription}
              setType={setType}
              setContent={setContent}
              setOrder={setOrder}
              setDuration={setDuration}
              setCourseId={setCourseId}
              setSectionId={setSectionId}
              setVideoFile={setVideoFile}
              disableSection
            />
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  resetForm();
                }}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdate}
                disabled={
                  !title.trim() || updatingId === editingLesson.id
                }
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

interface LessonFormProps {
  title: string;
  description: string;
  type: LessonType;
  content: string;
  order: number;
  duration: number | '';
  courseId: string;
  sectionId: string;
  videoFile: File | null;
  courses: Course[];
  sections: Section[];
  setTitle: (v: string) => void;
  setDescription: (v: string) => void;
  setType: (v: LessonType) => void;
  setContent: (v: string) => void;
  setOrder: (v: number) => void;
  setDuration: (v: number | '') => void;
  setCourseId: (v: string) => void;
  setSectionId: (v: string) => void;
  setVideoFile: (v: File | null) => void;
  disableSection?: boolean;
}

function LessonForm({
  title,
  description,
  type,
  content,
  order,
  duration,
  courseId,
  sectionId,
  videoFile,
  courses,
  sections,
  setTitle,
  setDescription,
  setType,
  setContent,
  setOrder,
  setDuration,
  setCourseId,
  setSectionId,
  setVideoFile,
  disableSection,
}: LessonFormProps) {
  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Title
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          placeholder="Lesson title"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Description (optional)
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="h-20 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
        />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Type
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as LessonType)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          >
            <option value="text">Text</option>
            <option value="video">Video</option>
            <option value="quiz">Quiz</option>
            <option value="assignment">Assignment</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Order
          </label>
          <input
            type="number"
            value={order}
            onChange={(e) => setOrder(Number(e.target.value) || 1)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            min={1}
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Course
        </label>
        <select
          value={courseId}
          onChange={(e) => {
            setCourseId(e.target.value);
            setSectionId(''); // Reset section when course changes
          }}
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
        >
          <option value="">Select a course</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Section
        </label>
        <select
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          disabled={disableSection || !courseId}
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
        >
          <option value="">{courseId ? 'Select a section' : 'Select a course first'}</option>
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.title}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Duration (minutes, optional)
          </label>
          <input
            type="number"
            value={duration}
            onChange={(e) =>
              setDuration(
                e.target.value === '' ? '' : Number(e.target.value) || '',
              )
            }
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            min={0}
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Video File (upload) {type === 'video' && '(recommended)'}
        </label>
        <input
          type="file"
          accept="video/*"
          onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-slate-500
            file:mr-4 file:rounded-md file:border-0
            file:bg-blue-50 file:px-4 file:py-2
            file:text-sm file:font-semibold file:text-blue-700
            hover:file:bg-blue-100 dark:file:bg-blue-900/30 dark:file:text-blue-300 dark:hover:file:bg-blue-900/50"
        />
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Optional. If you upload a video, it will be stored on the server and used as the lesson content.
        </p>
        {videoFile && (
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Selected: {videoFile.name} ({(videoFile.size / 1024 / 1024).toFixed(2)} MB)
          </p>
        )}
      </div>
      {(type === 'text' || type === 'quiz' || type === 'assignment') && (
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Content (optional)
          </label>
          <RichTextEditor
            content={content}
            onChange={setContent}
            placeholder="Enter lesson content..."
          />
        </div>
      )}
      {type === 'video' && (
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Video URL (if not uploading a file)
          </label>
          <input
            type="text"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            placeholder="Video URL"
          />
        </div>
      )}
    </div>
  );
}

