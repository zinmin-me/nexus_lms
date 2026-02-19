'use client';

import { useEffect, useState, useRef, useCallback, memo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import {
  lessonsApi,
  type StudentLessonResponse,
  type CourseStructureItem,
  type NavigationLessons,
  type Lesson,
} from '@/lib/api/lessons';
import { coursesApi, type Course } from '@/lib/api/courses';
import { API_BASE_URL } from '@/lib/api/api';
import { RichTextRenderer } from '@/components/editor/rich-text-renderer';
import { toast } from 'sonner';
import Link from 'next/link';
import { studentNotesApi, type StudentNote } from '@/lib/api/student-notes';
import { AskAIButton } from '@/components/student/ask-ai-panel';

// Uncontrolled notes: no re-renders on typing. Value read only when Save is clicked.
const NotesSection = memo(function NotesSection({
  initialContent,
  note,
  noteSaving,
  onSave,
  minimized,
  onToggleMinimize,
}: {
  initialContent: string;
  note: StudentNote | null;
  noteSaving: boolean;
  onSave: (content: string) => void;
  minimized: boolean;
  onToggleMinimize: () => void;
}) {
  const { t } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSave = () => {
    const content = textareaRef.current?.value ?? '';
    onSave(content);
  };

  return (
    <div className="mb-2 rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMinimize}
              className="shrink-0 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={minimized ? t('panel.expandNotes', 'Expand notes') : t('panel.minimizeNotes', 'Minimize notes')}
            >
              <span aria-hidden>{minimized ? '▴' : '▾'}</span>
            </button>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              {t('panel.myNotes')}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={noteSaving}
            className="shrink-0 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {noteSaving ? t('panel.saving') : t('common.save')}
          </button>
        </div>
      </div>
      {!minimized && (
        <div className="p-4">
          <textarea
            ref={textareaRef}
            defaultValue={initialContent}
            placeholder={t('panel.takeNotesPlaceholder')}
            className="min-h-[180px] w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50 dark:placeholder-slate-500"
          />
          {note && (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {t('panel.lastSaved')} {new Date(note.updatedAt).toLocaleString()}
            </p>
          )}
        </div>
      )}
    </div>
  );
});

export default function StudentLessonPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useTranslation();
  const courseId = params.courseId as string;
  const lessonId = params.lessonId as string;
  const { user, isLoading: authLoading } = useAuth();

  const [lessonData, setLessonData] = useState<StudentLessonResponse | null>(null);
  const [courseStructure, setCourseStructure] = useState<CourseStructureItem[]>([]);
  const [navigation, setNavigation] = useState<NavigationLessons | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  // Video progress tracking
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoSrcRef = useRef<string | null>(null);
  const progressSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [videoProgress, setVideoProgress] = useState(0);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  // Notes state
  const [note, setNote] = useState<StudentNote | null>(null);
  const [noteSaving, setNoteSaving] = useState(false);

  // Mark complete state
  const [completing, setCompleting] = useState(false);
  const [notesMinimized, setNotesMinimized] = useState(false);

  useEffect(() => {
    if (!authLoading && user?.role === 'student' && courseId && lessonId) {
      void fetchData();
      void fetchNote();
    }
  }, [user, authLoading, courseId, lessonId]);

  // Fetch note for this lesson
  const fetchNote = async () => {
    try {
      const noteData = await studentNotesApi.getLessonNote(lessonId);
      if (noteData) {
        setNote(noteData);
      } else {
        setNote(null);
      }
    } catch (err) {
      console.error('Failed to load note:', err);
      setNote(null);
    }
  };

  const saveNote = useCallback(async (content: string) => {
    if (!lessonId) return;
    try {
      setNoteSaving(true);
      const saved = await studentNotesApi.saveLessonNote(lessonId, content);
      setNote(saved);
      toast.success('Note saved');
    } catch (err) {
      console.error('Failed to save note:', err);
      toast.error('Failed to save note');
    } finally {
      setNoteSaving(false);
    }
  }, [lessonId]);

  // Auto-save progress for video lessons
  useEffect(() => {
    setVideoError(null);
    if (lessonData?.lesson.type === 'video' && videoRef.current) {
      const video = videoRef.current;
      const videoUrl = lessonData.lesson.content;

      if (videoUrl) {
        const isR2VideoId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(videoUrl);

        if (isR2VideoId) {
          (async () => {
            try {
              console.log('[VideoDebug] Fetching watch URL for courseId:', courseId, 'videoId:', videoUrl);
              const { url } = await lessonsApi.getVideoWatchUrl(courseId, videoUrl);
              console.log('[VideoDebug] Got signed URL:', url?.substring(0, 80) + '...');
              if (videoSrcRef.current !== url) {
                videoSrcRef.current = url;
                video.src = url;
                video.load();
                console.log('[VideoDebug] Set video.src and called load()');
              }
            } catch (e) {
              console.error('[VideoDebug] Error fetching watch URL:', e);
              setVideoError(e instanceof Error ? e.message : 'Video failed to load');
            }
          })();
        } else {
          const fullUrl = videoUrl.startsWith('http') ? videoUrl : `${API_BASE_URL}${videoUrl}`;
          if (videoSrcRef.current !== fullUrl) {
            videoSrcRef.current = fullUrl;
            video.src = fullUrl;
          }
        }

        const watchPct = lessonData.progress?.watchPercentage ?? 0;

        const handleLoadedMetadata = () => {
          if (video.duration && watchPct > 0) {
            const resumeTime = (video.duration * watchPct) / 100;
            video.currentTime = Math.min(resumeTime, video.duration - 0.5);
          }
        };

        if (video.readyState >= 1) {
          handleLoadedMetadata();
        }

        const handleTimeUpdate = () => {
          if (video.duration) {
            const percentage = Math.round((video.currentTime / video.duration) * 100);
            setVideoProgress(percentage);

            if (progressSaveTimeoutRef.current) {
              clearTimeout(progressSaveTimeoutRef.current);
            }

            progressSaveTimeoutRef.current = setTimeout(() => {
              void saveProgress({
                watchPercentage: percentage,
                watchDurationSeconds: Math.round(video.currentTime),
                status: percentage >= 90 ? 'completed' : 'in_progress',
              });
            }, 5000);
          }
        };

        const handlePlay = () => {
          setIsVideoPlaying(true);
          void saveProgress({ status: 'in_progress' });
        };

        const handlePause = () => {
          setIsVideoPlaying(false);
        };

        const handleEnded = () => {
          void saveProgress({ status: 'completed', watchPercentage: 100 });
        };

        const handleError = () => {
          const msg = video.error?.message ?? 'Video failed to load';
          setVideoError(msg);
        };

        video.addEventListener('timeupdate', handleTimeUpdate);
        video.addEventListener('play', handlePlay);
        video.addEventListener('pause', handlePause);
        video.addEventListener('ended', handleEnded);
        video.addEventListener('error', handleError);
        if (video.readyState < 1) {
          video.addEventListener('loadedmetadata', handleLoadedMetadata);
        }

        return () => {
          video.removeEventListener('timeupdate', handleTimeUpdate);
          video.removeEventListener('play', handlePlay);
          video.removeEventListener('pause', handlePause);
          video.removeEventListener('ended', handleEnded);
          video.removeEventListener('error', handleError);
          video.removeEventListener('loadedmetadata', handleLoadedMetadata);
          if (progressSaveTimeoutRef.current) {
            clearTimeout(progressSaveTimeoutRef.current);
          }
        };
      } else {
        setVideoError('No video URL available');
        videoSrcRef.current = null;
        video.removeAttribute('src');
        video.load();
      }
    } else {
      videoSrcRef.current = null;
    }
  }, [lessonData, courseId, lessonId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [lessonResponse, structureData, navData, courseData] = await Promise.all([
        lessonsApi.getStudentLesson(courseId, lessonId),
        lessonsApi.getCourseStructure(courseId),
        lessonsApi.getNavigation(courseId, lessonId),
        coursesApi.getById(courseId),
      ]);

      setLessonData(lessonResponse);
      setCourseStructure(structureData);
      setNavigation(navData);
      setCourse(courseData);

      // Set initial video progress
      if (lessonResponse.lesson.type === 'video' && lessonResponse.progress) {
        setVideoProgress(lessonResponse.progress.watchPercentage);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load lesson';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const saveProgress = useCallback(
    async (data: {
      status?: 'not_started' | 'in_progress' | 'completed';
      watchPercentage?: number;
      watchDurationSeconds?: number;
    }) => {
      try {
        await lessonsApi.updateProgress(courseId, lessonId, data);
        // Refresh lesson data to get updated progress
        const updated = await lessonsApi.getStudentLesson(courseId, lessonId);
        setLessonData(updated);
      } catch (err) {
        console.error('Failed to save progress:', err);
        // Don't show error toast for background saves
      }
    },
    [courseId, lessonId],
  );

  const handleMarkComplete = useCallback(async () => {
    try {
      setCompleting(true);
      await lessonsApi.updateProgress(courseId, lessonId, { status: 'completed' });
      const [lessonResponse, structureData, navData] = await Promise.all([
        lessonsApi.getStudentLesson(courseId, lessonId),
        lessonsApi.getCourseStructure(courseId),
        lessonsApi.getNavigation(courseId, lessonId),
      ]);
      setLessonData(lessonResponse);
      setCourseStructure(structureData);
      setNavigation(navData);
      toast.success('Lesson marked as complete!');
    } catch (err) {
      console.error('Failed to mark complete:', err);
      toast.error('Failed to mark lesson as complete');
    } finally {
      setCompleting(false);
    }
  }, [courseId, lessonId]);

  const toggleSectionCollapse = (sectionId: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  // Mark text lesson as completed when scrolled to bottom
  useEffect(() => {
    if (lessonData?.lesson.type === 'text' && lessonData.progress?.status !== 'completed') {
      const handleScroll = () => {
        const windowHeight = window.innerHeight;
        const documentHeight = document.documentElement.scrollHeight;
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const scrollPercentage = (scrollTop / (documentHeight - windowHeight)) * 100;

        if (scrollPercentage >= 90) {
          void saveProgress({ status: 'completed' });
        }
      };

      window.addEventListener('scroll', handleScroll);
      return () => window.removeEventListener('scroll', handleScroll);
    }
  }, [lessonData, saveProgress]);

  if (authLoading || loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 text-4xl">📚</div>
          <p className="text-slate-600 dark:text-slate-400">Loading lesson...</p>
        </div>
      </div>
    );
  }

  if (error || !lessonData || !course) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        {error || 'Failed to load lesson'}
      </div>
    );
  }

  const { lesson, progress } = lessonData;
  const isCompleted = progress?.status === 'completed';

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Floating Ask Assistant button (student Q&A) */}
      <AskAIButton courseId={courseId} lessonId={lessonId} />

      {/* Sidebar backdrop on mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } ${
          sidebarOpen ? 'w-72 sm:w-80' : 'md:w-0'
        } fixed inset-y-0 left-0 z-40 shrink-0 border-r border-slate-200 bg-white transition-all duration-300 dark:border-slate-800 dark:bg-slate-900 md:relative md:z-auto ${
          sidebarOpen ? 'overflow-y-auto' : 'overflow-hidden'
        }`}
      >
        {sidebarOpen && (
          <div className="px-4 pt-4 pb-4 sm:px-5">
            <div className="mb-4 space-y-4 sm:mb-6 sm:space-y-6">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    router.push(`/student/courses/${courseId}/sections`)
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-50"
                >
                  <span aria-hidden className="text-slate-500 dark:text-slate-400">←</span>
                  <span>{t('panel.backToCourse', 'Back to Course')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 md:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label="Close sidebar"
                >
                  <span className="text-lg leading-none" aria-hidden>✕</span>
                </button>
              </div>
              <Link
                href={`/student/courses/${courseId}/sections`}
                className="block text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-50 dark:hover:text-blue-400"
              >
                <span className="line-clamp-2" title={course.title}>
                  {course.title}
                </span>
              </Link>
            </div>

            <div className="space-y-2">
              {courseStructure.map((item) => (
                <div key={item.section.id} className="mb-4">
                  <button
                    type="button"
                    onClick={() => toggleSectionCollapse(item.section.id)}
                    className="mb-2 flex w-full items-center justify-between text-left text-sm font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50"
                  >
                    <span>
                      {item.section.order}. {item.section.title}
                      {item.section.isLocked && (
                        <span className="ml-2 text-xs">🔒</span>
                      )}
                    </span>
                    <span className="ml-2 text-xs">
                      {collapsedSections[item.section.id] ? '▸' : '▾'}
                    </span>
                  </button>
                  {!collapsedSections[item.section.id] && (
                    <div className="space-y-1">
                      {item.lessons.map((l) => {
                        const isCurrent = l.id === lessonId;
                        const isLessonCompleted = l.progress?.status === 'completed';

                        return (
                          <Link
                            key={l.id}
                            href={`/student/courses/${courseId}/lessons/${l.id}`}
                            className={`block rounded-md px-3 py-2 text-sm transition-colors ${isCurrent
                              ? 'bg-blue-100 font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                              : l.isLocked
                                ? 'cursor-not-allowed text-slate-400 dark:text-slate-600'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                              }`}
                            onClick={(e) => {
                              if (l.isLocked) {
                                e.preventDefault();
                              } else {
                                setSidebarOpen(false);
                              }
                            }}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xs">
                                {isLessonCompleted ? '✓' : l.isLocked ? '🔒' : '○'}
                              </span>
                              <span className="flex-1">
                                {l.order}. {l.title}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header: Back to Dashboard and lesson title on same row; close sidebar in front of title */}
        <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-3 dark:border-slate-800 dark:bg-slate-900 sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
              className="shrink-0 rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label={sidebarOpen ? t('panel.closeSidebar', 'Close sidebar') : t('panel.openSidebar', 'Open sidebar')}
            >
              {sidebarOpen ? (
                <span className="text-lg leading-none" aria-hidden>✕</span>
              ) : (
                <span className="text-lg leading-none" aria-hidden>☰</span>
              )}
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-bold leading-snug text-slate-900 dark:text-slate-50 sm:text-xl">
                {lesson.title}
              </h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {progress && (
              isCompleted ? (
                <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                  ✓ {t('panel.completed')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleMarkComplete()}
                  disabled={completing}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 sm:py-2 sm:text-sm"
                >
                  {completing ? (
                    <>
                      <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      {t('panel.markingComplete')}
                    </>
                  ) : (
                    <>
                      <span>✓</span>
                      {t('panel.markAsComplete')}
                    </>
                  )}
                </button>
              )
            )}
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
          {/* Scrollable lesson content + notes + navigation */}
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-8">
              {/* Lesson Content */}
              {lesson.type === 'video' ? (
                <div className="mb-8">
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
                    <video
                      ref={videoRef}
                      controls
                      playsInline
                      preload="auto"
                      className="h-full w-full"
                      onPlay={() => setIsVideoPlaying(true)}
                      onPause={() => setIsVideoPlaying(false)}
                    >
                      {t('panel.videoNotSupported')}
                    </video>
                  </div>
                  {videoError && (
                    <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                      {videoError}
                    </p>
                  )}
                  {progress && (
                    <div className="mt-4">
                      <div className="mb-2 flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                        <span>{t('panel.progress')}</span>
                        <span>{videoProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          className="h-full bg-blue-600 transition-all dark:bg-blue-500"
                          style={{ width: `${videoProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mb-6 rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:mb-8 sm:p-6">
                  {lesson.content ? (
                    <RichTextRenderer content={lesson.content} />
                  ) : (
                    <p className="text-slate-600 dark:text-slate-400">
                      {t('panel.noContentAvailable')}
                    </p>
                  )}
                </div>
              )}

              {/* Notes Section */}
              <div className="mb-6">
                <NotesSection
                  key={`notes-${lessonId}-${note ? 'loaded' : 'init'}`}
                  initialContent={note?.content ?? ''}
                  note={note}
                  noteSaving={noteSaving}
                  onSave={(content) => void saveNote(content)}
                  minimized={notesMinimized}
                  onToggleMinimize={() => setNotesMinimized((prev) => !prev)}
                />
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center justify-between gap-3 pb-6 sm:gap-4 sm:pb-8">
                <div className="min-w-0">
                  {navigation?.previous ? (
                    <Link
                      href={`/student/courses/${courseId}/lessons/${navigation.previous.id}`}
                      className="inline-flex w-full items-center gap-2 truncate rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:w-auto sm:px-4 sm:text-sm"
                    >
                      <span>←</span>
                      <span className="hidden truncate sm:inline">{navigation.previous.title}</span>
                      <span className="sm:hidden">Previous Lesson</span>
                    </Link>
                  ) : (
                    <div className="px-3 py-2 text-xs text-slate-400 sm:px-4 sm:text-sm">
                      {t('panel.noPreviousLesson')}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  {navigation?.next ? (
                    <Link
                      href={`/student/courses/${courseId}/lessons/${navigation.next.id}`}
                      className="inline-flex w-full items-center gap-2 truncate rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 sm:w-auto sm:px-4 sm:text-sm"
                    >
                      <span className="hidden truncate sm:inline">{navigation.next.title}</span>
                      <span className="sm:hidden">Next Lesson</span>
                      <span>→</span>
                    </Link>
                  ) : (
                    <div className="px-3 py-2 text-xs text-slate-400 sm:px-4 sm:text-sm">
                      {isCompleted ? t('panel.courseCompleted') : t('panel.noNextLesson')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
