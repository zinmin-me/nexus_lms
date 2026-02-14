'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  instructorProfilesApi,
  type InstructorProfile,
} from '@/lib/api/instructor-profiles';
import { coursesApi, type Course } from '@/lib/api/courses';
import { API_BASE_URL } from '@/lib/api/api';
import { RichTextRenderer } from '@/components/editor/rich-text-renderer';
import { CourseThumbnail } from '@/components/course-thumbnail';
import { InstructorRatingsSection } from '@/components/rating/instructor-ratings-section';
import Link from 'next/link';
import { format } from 'date-fns';

export default function PublicInstructorProfilePage() {
  const params = useParams();
  const slug = params.slug as string;
  const [profile, setProfile] = useState<InstructorProfile | null>(null);
  const [featuredCourses, setFeaturedCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (slug) {
      void fetchProfile();
    }
  }, [slug]);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const profileData = await instructorProfilesApi.getPublicProfile(slug);
      if (!profileData) {
        setError('Instructor profile not found');
        return;
      }

      setProfile(profileData);

      // Fetch featured courses if any
      if (profileData.featuredCourseIds && profileData.featuredCourseIds.length > 0) {
        try {
          const courses = await Promise.all(
            profileData.featuredCourseIds.map((id) => coursesApi.getById(id)),
          );
          setFeaturedCourses(courses.filter((c) => c.status === 'published'));
        } catch {
          // Ignore errors fetching courses
        }
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load instructor profile';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 text-4xl">👨‍🏫</div>
          <p className="text-slate-600 dark:text-slate-400">Loading instructor profile...</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 text-4xl">❌</div>
          <p className="text-red-600 dark:text-red-400">
            {error || 'Instructor profile not found'}
          </p>
        </div>
      </div>
    );
  }

  const profileImageUrl = profile.profilePhotoUrl
    ? `${API_BASE_URL}${profile.profilePhotoUrl}`
    : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start">
            {/* Profile Photo */}
            <div className="shrink-0">
              {profileImageUrl ? (
                <img
                  src={profileImageUrl}
                  alt={profile.displayName || profile.user?.fullName || 'Instructor'}
                  className="h-32 w-32 rounded-full object-cover border-4 border-white shadow-lg dark:border-slate-800"
                />
              ) : (
                <div className="flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 text-4xl font-bold text-white border-4 border-white shadow-lg dark:border-slate-800">
                  {profile.user?.fullName?.[0]?.toUpperCase() ||
                    profile.user?.email[0]?.toUpperCase()}
                </div>
              )}
            </div>

            {/* Basic Info */}
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
                {profile.displayName || profile.user?.fullName || profile.user?.email}
              </h1>
              {profile.headline && (
                <p className="mt-2 text-lg text-slate-600 dark:text-slate-400">
                  {profile.headline}
                </p>
              )}
              {profile.shortBio && (
                <div className="mt-4 text-slate-700 dark:text-slate-300">
                  <RichTextRenderer content={profile.shortBio} />
                </div>
              )}

              {/* Stats */}
              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                    {profile.coursesCreatedCount}
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Courses</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                    {profile.studentsTaughtCount}
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Students</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                    {profile.averageRating
                      ? profile.averageRating.toFixed(1)
                      : 'N/A'}
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Rating</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                    {profile.totalReviews}
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Reviews</div>
                </div>
              </div>

              {/* Social Links */}
              {(profile.linkedInUrl || profile.twitterUrl || profile.websiteUrl) && (
                <div className="mt-6 flex gap-4">
                  {profile.linkedInUrl && (
                    <a
                      href={profile.linkedInUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
                    >
                      LinkedIn
                    </a>
                  )}
                  {profile.twitterUrl && (
                    <a
                      href={profile.twitterUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-600 hover:text-blue-400 dark:text-slate-400 dark:hover:text-blue-400"
                    >
                      Twitter
                    </a>
                  )}
                  {profile.websiteUrl && (
                    <a
                      href={profile.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
                    >
                      Website
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* About Me */}
            {profile.aboutMe && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
                  About Me
                </h2>
                <div className="prose prose-slate dark:prose-invert max-w-none">
                  <RichTextRenderer content={profile.aboutMe} />
                </div>
              </div>
            )}

            {/* Professional Background */}
            {(profile.yearsOfExperience ||
              profile.skills?.length ||
              profile.industryBackground ||
              profile.education ||
              profile.certifications ||
              profile.teachingFocus) && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
                  Professional Background
                </h2>
                <div className="space-y-4">
                  {profile.yearsOfExperience && (
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Experience:
                      </span>{' '}
                      <span className="text-slate-600 dark:text-slate-400">
                        {profile.yearsOfExperience} years
                      </span>
                    </div>
                  )}
                  {profile.teachingFocus && (
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Teaching Focus:
                      </span>{' '}
                      <span className="text-slate-600 dark:text-slate-400">
                        {profile.teachingFocus}
                      </span>
                    </div>
                  )}
                  {profile.industryBackground && (
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Industry:
                      </span>{' '}
                      <span className="text-slate-600 dark:text-slate-400">
                        {profile.industryBackground}
                      </span>
                    </div>
                  )}
                  {profile.skills && profile.skills.length > 0 && (
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Skills:
                      </span>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {profile.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full bg-indigo-100 px-3 py-1 text-sm text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {profile.education && (
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Education:
                      </span>
                      <p className="mt-1 text-slate-600 dark:text-slate-400">
                        {profile.education}
                      </p>
                    </div>
                  )}
                  {profile.certifications && (
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Certifications:
                      </span>
                      <p className="mt-1 text-slate-600 dark:text-slate-400">
                        {profile.certifications}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Intro Video */}
            {profile.introVideoUrl && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
                  Introduction Video
                </h2>
                <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
                  <video
                    src={profile.introVideoUrl}
                    controls
                    className="h-full w-full"
                    playsInline
                    preload="metadata"
                  >
                    Your browser does not support the video tag.
                  </video>
                </div>
              </div>
            )}

            {/* Featured Courses */}
            {featuredCourses.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
                  Featured Courses
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {featuredCourses.map((course) => (
                    <Link
                      key={course.id}
                      href={`/student/courses/${course.id}/sections`}
                      className="group rounded-lg border border-slate-200 bg-white p-4 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                    >
                      <CourseThumbnail
                        src={course.thumbnailUrl}
                        alt={course.title}
                        size="md"
                        className="mb-3"
                      />
                      <h3 className="mb-1 font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-50 dark:group-hover:text-blue-400">
                        {course.title}
                      </h3>
                      {course.shortDescription && (
                        <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                          {course.shortDescription}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Testimonials */}
            {profile.testimonials && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
                  Testimonials
                </h2>
                <div className="prose prose-slate dark:prose-invert max-w-none">
                  <RichTextRenderer content={profile.testimonials} />
                </div>
              </div>
            )}

            {/* Instructor Ratings */}
            {profile.user?.id && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <InstructorRatingsSection instructorId={profile.user.id} />
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Additional Info */}
            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
                Additional Information
              </h3>
              <div className="space-y-3 text-sm">
                {profile.languages && profile.languages.length > 0 && (
                  <div>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Languages:
                    </span>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">
                      {profile.languages.join(', ')}
                    </p>
                  </div>
                )}
                {profile.location && (
                  <div>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Location:
                    </span>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">
                      {profile.location}
                    </p>
                  </div>
                )}
                {profile.timezone && (
                  <div>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Timezone:
                    </span>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">
                      {profile.timezone}
                    </p>
                  </div>
                )}
                {profile.approvedAt && (
                  <div>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Teaching since:
                    </span>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">
                      {format(new Date(profile.approvedAt), 'MMMM yyyy')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
