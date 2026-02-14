'use client';

import { useEffect, useState } from 'react';
import { sectionsApi, type Section } from '@/lib/api/sections';
import { coursesApi, type Course } from '@/lib/api/courses';
import { useAuth } from '@/contexts/auth-context';

export default function AdminSectionsPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [sections, setSections] = useState<Section[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseId, setCourseId] = useState('');
  const [order, setOrder] = useState<number | ''>('');
  const [filterCourseId, setFilterCourseId] = useState('');

  useEffect(() => {
    // Wait for auth to be ready before fetching
    if (authLoading || !isAuthenticated) {
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        const [sectionsData, coursesData] = await Promise.all([
          sectionsApi.getAllSections(),
          coursesApi.getAll(),
        ]);
        setSections(sectionsData);
        setCourses(coursesData);
        setError(null);
      } catch (err) {
        if (err instanceof Error && err.message.includes('Session expired')) {
          return;
        }
        setError(
          err instanceof Error ? err.message : 'Failed to load sections',
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [isAuthenticated, authLoading, filterCourseId]);

  const openAddModal = () => {
    setEditingSection(null);
    setTitle('');
    setDescription('');
    setCourseId('');
    setOrder('');
    setIsAddModalOpen(true);
  };

  const openEditModal = (section: Section) => {
    setEditingSection(section);
    setTitle(section.title);
    setDescription(section.description ?? '');
    setCourseId(section.courseId);
    setOrder(section.order);
    setIsEditModalOpen(true);
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCourseId('');
    setOrder('');
    setEditingSection(null);
  };

  const handleCreate = async () => {
    if (!title.trim() || !courseId.trim()) return;
    try {
      setUpdatingId('new');
      const created = await sectionsApi.createSection(courseId.trim(), {
        title: title.trim(),
        description: description.trim() || undefined,
        order: order === '' ? undefined : Number(order),
      });
      setSections((prev) => [created, ...prev]);
      setIsAddModalOpen(false);
      resetForm();
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdate = async () => {
    if (!editingSection || !title.trim()) return;
    try {
      setUpdatingId(editingSection.id);
      const updated = await sectionsApi.overrideSection(editingSection.id, {
        isPublished: editingSection.isPublished,
      });
      setSections((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s)),
      );
      setIsEditModalOpen(false);
      resetForm();
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (section: Section) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete section "${section.title}"?`,
    );
    if (!confirmed) return;

    try {
      setUpdatingId(section.id);
      await sectionsApi.deleteSection(section.courseId, section.id);
      setSections((prev) => prev.filter((s) => s.id !== section.id));
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
            Sections Management
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Organize lessons into sections within courses.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + Add Section
        </button>
      </div>

      {/* Filter by Course */}
      <div className="mb-4">
        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Filter by Course
        </label>
        <select
          value={filterCourseId}
          onChange={(e) => setFilterCourseId(e.target.value)}
          className="w-full max-w-xs rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
        >
          <option value="">All Courses</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
            </option>
          ))}
        </select>
      </div>

      <div
        className={`rounded-xl border p-6 shadow-sm ${
          loading
            ? 'border-blue-200 bg-blue-50/30 dark:border-blue-800 dark:bg-blue-900/10'
            : error
              ? 'border-red-200 bg-red-50/30 dark:border-red-800 dark:bg-red-900/10'
              : sections.length === 0
                ? 'border-amber-200 bg-amber-50/30 dark:border-amber-800 dark:bg-amber-900/10'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
        }`}
      >
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-12">
            <svg
              className="h-6 w-6 animate-spin text-blue-600 dark:text-blue-400"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span className="text-slate-600 dark:text-slate-400">Loading...</span>
          </div>
        ) : error ? (
          <p className="py-6 text-center text-red-600 dark:text-red-400">
            Error: {error}
          </p>
        ) : sections.length === 0 ? (
          <p className="py-6 text-center text-slate-600 dark:text-slate-400">
            No sections created yet.
          </p>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 rounded-xl">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60">
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Title
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Course
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Description
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Order
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Created At
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {sections.map((section) => (
                    <tr
                      key={section.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                        {section.title}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                        {(section as any).course?.title || section.courseId}
                      </td>
                      <td className="px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                        {section.description || '-'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                        {section.order}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                        {new Date(section.createdAt).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right text-sm">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(section)}
                            className="rounded-md bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(section)}
                            disabled={updatingId === section.id}
                            className="rounded-md bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50 disabled:opacity-60"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile cards */}
            <div className="space-y-3 lg:hidden">
              {sections.map((section) => (
                <div
                  key={section.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-medium text-slate-900 dark:text-slate-50">
                      {section.title}
                    </h3>
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      #{section.order}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {(section as any).course?.title || section.courseId}
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {section.description || '-'}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Created {new Date(section.createdAt).toLocaleDateString()}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(section)}
                      className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(section)}
                      disabled={updatingId === section.id}
                      className="rounded-md bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Add Section Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              Add Section
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Create a new section for a course.
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Course
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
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
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder="e.g. Introduction"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder="Short description for this section"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Order (optional)
                </label>
                <input
                  type="number"
                  value={order}
                  onChange={(e) =>
                    setOrder(
                      e.target.value === '' ? '' : Number(e.target.value) || '',
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  min={1}
                  placeholder="Auto-assigned if not specified"
                />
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
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={
                  !title.trim() || !courseId.trim() || updatingId === 'new'
                }
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Section Modal */}
      {isEditModalOpen && editingSection && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              Edit Section
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Update the section details.
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Course
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  disabled
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                >
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Course cannot be changed after creation
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Order
                </label>
                <input
                  type="number"
                  value={order}
                  onChange={(e) =>
                    setOrder(
                      e.target.value === '' ? '' : Number(e.target.value) || '',
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  min={1}
                />
              </div>
            </div>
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
                disabled={!title.trim() || updatingId === editingSection.id}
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
