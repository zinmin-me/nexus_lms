'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { usersApi } from '@/lib/api/users';
import { coursesApi, type Course } from '@/lib/api/courses';
import { sectionsApi } from '@/lib/api/sections';
import { instructorEarningsApi, type CommissionInfo } from '@/lib/api/instructor-earnings';
import { instructorProfilesApi, type InstructorProfile } from '@/lib/api/instructor-profiles';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { API_BASE_URL } from '@/lib/api/api';
import Link from 'next/link';
import { RichTextRenderer } from '@/components/editor/rich-text-renderer';
import { useTranslation } from 'react-i18next';

export default function InstructorProfilePage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [profile, setProfile] = useState<InstructorProfile | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseSectionCounts, setCourseSectionCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commission, setCommission] = useState<CommissionInfo | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor') {
      void fetchData();
    }
  }, [user, authLoading]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [profileData, coursesData, commissionData] = await Promise.all([
        instructorProfilesApi.getMyProfile(),
        coursesApi.getAll(),
        instructorEarningsApi.getCommission(),
      ]);
      setProfile(profileData);
      // Filter to only show courses where the user is the instructor
      const myCourses = coursesData.filter(
        (course) => course.instructor.id === user?.id,
      );
      setCourses(myCourses);
      setCommission(commissionData);
      
      // Fetch section counts for each course
      const sectionCounts: Record<string, number> = {};
      await Promise.all(
        myCourses.map(async (course) => {
          try {
            const sections = await sectionsApi.getInstructorSections(course.id);
            sectionCounts[course.id] = sections.length;
          } catch {
            sectionCounts[course.id] = 0;
          }
        }),
      );
      setCourseSectionCounts(sectionCounts);
      
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load profile data';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.match(/^image\/(jpg|jpeg|png|gif|webp)$/)) {
      toast.error('Please select a valid image file (JPG, PNG, GIF, or WebP)');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    try {
      setUploadingImage(true);
      const response = await usersApi.uploadProfileImage(file);
      toast.success('Profile image updated successfully!');
      // Refresh user data by reloading the page or updating context
      window.location.reload();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to upload image';
      toast.error(errorMessage);
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading profile...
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

  const publishedCourses = courses.filter((c) => c.status === 'published');
  const draftCourses = courses.filter((c) => c.status === 'draft');

  const profileImageUrl = profile?.profilePhotoUrl
    ? `${API_BASE_URL}${profile.profilePhotoUrl}`
    : user?.profileImageUrl
      ? `${API_BASE_URL}${user.profileImageUrl}`
      : null;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
          My Profile
        </h1>
        <Link
          href="/instructor/profile/edit"
          className="w-full rounded-lg bg-blue-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
        >
          Edit Profile
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Profile Information */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-xl">
            Profile Information
          </h2>
          
          <div className="flex flex-col gap-4 sm:flex-row sm:gap-8">
            {/* Profile Image */}
            <div className="flex flex-col items-center sm:items-start">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                onChange={handleImageUpload}
                className="hidden"
                id="profile-image-upload"
                disabled={uploadingImage}
              />
              <div
                className="relative cursor-pointer group"
                onClick={() => {
                  if (!uploadingImage && fileInputRef.current) {
                    fileInputRef.current.click();
                  }
                }}
              >
                {profileImageUrl ? (
                  <img
                    src={profileImageUrl}
                    alt="Profile"
                    className="h-24 w-24 rounded-full object-cover border-4 border-slate-200 dark:border-slate-700 transition-opacity group-hover:opacity-80 sm:h-32 sm:w-32"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 text-3xl font-bold text-white border-4 border-slate-200 dark:border-slate-700 transition-opacity group-hover:opacity-80 sm:h-32 sm:w-32 sm:text-4xl">
                    {user?.fullName?.[0]?.toUpperCase() || user?.email[0]?.toUpperCase()}
                  </div>
                )}
                {uploadingImage && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-white border-t-transparent"></div>
                  </div>
                )}
                {!uploadingImage && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-white text-sm font-semibold">Change</span>
                  </div>
                )}
              </div>
            </div>

            {/* Profile Info */}
            <div className="flex-1 space-y-3">
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Display Name:
                </span>
                <p className="font-medium text-slate-900 dark:text-slate-50">
                  {profile?.displayName || user.fullName || 'Not set'}
                </p>
              </div>
              {profile?.headline && (
                <div>
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Headline:
                  </span>
                  <p className="font-medium text-slate-900 dark:text-slate-50">
                    {profile.headline}
                  </p>
                </div>
              )}
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Email:
                </span>
                <p className="font-medium text-slate-900 dark:text-slate-50">
                  {user.email}
                </p>
              </div>
              {profile?.phoneNumber && (
                <div>
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Phone:
                  </span>
                  <p className="font-medium text-slate-900 dark:text-slate-50">
                    {profile.phoneNumber}
                  </p>
                </div>
              )}
              {profile?.location && (
                <div>
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Location:
                  </span>
                  <p className="font-medium text-slate-900 dark:text-slate-50">
                    {profile.location}
                  </p>
                </div>
              )}
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Role:
                </span>
                <p className="font-medium text-slate-900 dark:text-slate-50">
                  Instructor
                </p>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Member Since:
                </span>
                <p className="font-medium text-slate-900 dark:text-slate-50">
                  {user.createdAt
                    ? format(new Date(user.createdAt), 'MMMM d, yyyy')
                    : 'N/A'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Teaching Statistics */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-xl">
            Teaching Statistics
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div>
              <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                Total Courses
              </p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">
                {courses.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                Published Courses
              </p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">
                {publishedCourses.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                Draft Courses
              </p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">
                {draftCourses.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                Total Students
              </p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">
                {courses.reduce((sum, course) => sum + (course.studentCount || 0), 0)}
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                Platform Commission
              </p>
              <p className="text-base font-semibold text-slate-900 dark:text-slate-50 sm:text-lg">
                {commission
                  ? commission.commissionRate != null
                    ? `${commission.commissionRate.toFixed(2)}%`
                    : `${commission.defaultCommissionRate.toFixed(2)}% (platform default)`
                  : 'Loading...'}
              </p>
            </div>
          </div>
        </div>

        {/* About Me */}
        {profile?.aboutMe && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:col-span-2 sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-xl">
              About Me
            </h2>
            <div className="prose prose-slate dark:prose-invert max-w-none">
              <RichTextRenderer content={profile.aboutMe} />
            </div>
          </div>
        )}

        {/* Professional Background */}
        {(profile?.yearsOfExperience ||
          profile?.skills?.length ||
          profile?.industryBackground ||
          profile?.education ||
          profile?.certifications ||
          profile?.teachingFocus) && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:col-span-2 sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-xl">
              Professional Background
            </h2>
            <div className="space-y-3">
              {profile.yearsOfExperience && (
                <div>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Experience:
                  </span>{' '}
                  <span className="text-slate-600 dark:text-slate-400">
                    {profile.yearsOfExperience} years
                  </span>
                </div>
              )}
              {profile.teachingFocus && (
                <div>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Teaching Focus:
                  </span>{' '}
                  <span className="text-slate-600 dark:text-slate-400">
                    {profile.teachingFocus}
                  </span>
                </div>
              )}
              {profile.industryBackground && (
                <div>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Industry:
                  </span>{' '}
                  <span className="text-slate-600 dark:text-slate-400">
                    {profile.industryBackground}
                  </span>
                </div>
              )}
              {profile.skills && profile.skills.length > 0 && (
                <div>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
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
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Education:
                  </span>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    {profile.education}
                  </p>
                </div>
              )}
              {profile.certifications && (
                <div>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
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

        {/* My Courses */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:col-span-2 sm:p-6">
          <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-xl">
            {t('panel.instructorMyCourses')} ({courses.length})
          </h2>
          <div className="space-y-3">
            {courses.length === 0 ? (
              <p className="text-sm text-slate-500">
                No courses yet. Create your first course to get started!
              </p>
            ) : (
              courses.map((course) => (
                <div
                  key={course.id}
                  className="flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-50 sm:text-base">
                      {course.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Status: {course.status.charAt(0).toUpperCase() + course.status.slice(1)} • Students: {course.studentCount || 0} • Sections: {courseSectionCounts[course.id] || 0} • Created:{' '}
                      {format(new Date(course.createdAt), 'MMM d, yyyy')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/instructor/courses/${course.id}/sections`}
                      className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                    >
                      {t('panel.manageSections')}
                    </Link>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        course.status === 'published'
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                          : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                      }`}
                    >
                      {course.status.charAt(0).toUpperCase() + course.status.slice(1)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
