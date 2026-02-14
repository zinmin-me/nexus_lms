'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/auth-context';
import {
  adminInstructorsApi,
  type AdminInstructorDetails,
} from '@/lib/api/admin-instructors';
import {
  instructorProfilesApi,
  type InstructorProfile,
} from '@/lib/api/instructor-profiles';
import { RichTextRenderer } from '@/components/editor/rich-text-renderer';
import { API_BASE_URL } from '@/lib/api/api';

export default function AdminInstructorDetailPage() {
  const { t } = useTranslation();
  const params = useParams();
  const id = params.id as string;
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [data, setData] = useState<AdminInstructorDetails | null>(null);
  const [profile, setProfile] = useState<InstructorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commissionRate, setCommissionRate] = useState<string>('');
  const [updatingCommission, setUpdatingCommission] = useState(false);
  const [statusActionLoading, setStatusActionLoading] = useState(false);
  const [approvingProfile, setApprovingProfile] = useState(false);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !id) return;
    void fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated, id]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [details, profileData] = await Promise.all([
        adminInstructorsApi.getById(id),
        instructorProfilesApi.getProfileByUserId(id).catch(() => null),
      ]);
      setData(details);
      setProfile(profileData);
      setCommissionRate(
        details.commissionOverride != null
          ? String(details.commissionOverride)
          : '',
      );
      setError(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load instructor';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSuspend = async () => {
    if (!data) return;
    const reason = window.prompt('Enter suspension reason:');
    if (!reason || !reason.trim()) {
      toast.error('Suspension reason is required');
      return;
    }
    try {
      setStatusActionLoading(true);
      await adminInstructorsApi.suspend(data.instructor.id, reason.trim());
      toast.success('Instructor suspended');
      await fetchData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to suspend instructor',
      );
    } finally {
      setStatusActionLoading(false);
    }
  };

  const handleActivate = async () => {
    if (!data) return;
    try {
      setStatusActionLoading(true);
      await adminInstructorsApi.activate(data.instructor.id);
      toast.success('Instructor activated');
      await fetchData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to activate instructor',
      );
    } finally {
      setStatusActionLoading(false);
    }
  };

  const handleUpdateCommission = async () => {
    if (!data) return;
    const value = Number(commissionRate);
    if (Number.isNaN(value) || value < 0 || value > 100) {
      toast.error('Commission rate must be between 0 and 100');
      return;
    }
    try {
      setUpdatingCommission(true);
      await adminInstructorsApi.updateCommission(data.instructor.id, value);
      toast.success('Commission updated');
      await fetchData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update commission',
      );
    } finally {
      setUpdatingCommission(false);
    }
  };

  const handleApproveProfile = async () => {
    if (!profile) return;
    try {
      setApprovingProfile(true);
      await instructorProfilesApi.approveInstructor(id);
      toast.success('Instructor profile approved');
      await fetchData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to approve profile',
      );
    } finally {
      setApprovingProfile(false);
    }
  };

  const handleSuspendProfile = async () => {
    if (!profile) return;
    try {
      setApprovingProfile(true);
      await instructorProfilesApi.suspendInstructor(id);
      toast.success('Instructor profile suspended');
      await fetchData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to suspend profile',
      );
    } finally {
      setApprovingProfile(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading instructor...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        {error || 'Instructor not found'}
      </div>
    );
  }

  const { instructor, courses, earningsSummary, payouts, audits } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
            {profile?.displayName || instructor.fullName || instructor.email}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {instructor.email}
          </p>
          {profile?.headline && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {profile.headline}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
            Joined:{' '}
            {format(new Date(instructor.createdAt), 'MMM d, yyyy')}
          </p>
          {profile?.profileSlug && profile?.status === 'approved' && (
            <Link
              href={`/instructors/${profile.profileSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-sm text-blue-600 hover:underline dark:text-blue-400"
            >
              View public profile →
            </Link>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
              instructor.isActive
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
            }`}
          >
            {instructor.isActive ? 'Active' : 'Suspended'}
          </span>
          {!instructor.isActive && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleActivate}
                disabled={statusActionLoading}
                className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Activate
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Instructor Profile */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-50">
          Instructor Profile
        </h2>
        {!profile ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            This instructor has not set up their profile yet.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {profile.phoneNumber && (
                <div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Phone
                  </span>
                  <p className="text-sm text-slate-900 dark:text-slate-50">
                    {profile.phoneNumber}
                  </p>
                </div>
              )}
              {profile.location && (
                <div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Location
                  </span>
                  <p className="text-sm text-slate-900 dark:text-slate-50">
                    {profile.location}
                  </p>
                </div>
              )}
              {profile.profileSlug && (
                <div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Profile slug
                  </span>
                  <p className="text-sm font-mono text-slate-900 dark:text-slate-50">
                    {profile.profileSlug}
                  </p>
                </div>
              )}
              <div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('panel.profileStatus')}
                </span>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      profile.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : profile.status === 'suspended'
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                          : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                    }`}
                  >
                    {profile.status.charAt(0).toUpperCase() + profile.status.slice(1)}
                  </span>
                  {profile.status === 'pending' && (
                    <button
                      type="button"
                      onClick={handleApproveProfile}
                      disabled={approvingProfile}
                      className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {approvingProfile ? t('panel.approving') : t('panel.approve')}
                    </button>
                  )}
                  {profile.status === 'approved' && (
                    <button
                      type="button"
                      onClick={handleSuspendProfile}
                      disabled={approvingProfile}
                      className="rounded-md bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {approvingProfile ? t('panel.suspending') : t('panel.suspendProfile')}
                    </button>
                  )}
                </div>
              </div>
            </div>
            {profile.aboutMe && (
              <div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  About
                </span>
                <div className="mt-1 prose prose-slate prose-sm dark:prose-invert max-w-none">
                  <RichTextRenderer content={profile.aboutMe} />
                </div>
              </div>
            )}
            {(profile.skills?.length ?? 0) > 0 && (
              <div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Skills
                </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {profile.skills!.map((s) => (
                    <span
                      key={s}
                      className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Earnings + Commission */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.earningsSummary')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t('panel.totalEarned')}
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            ${earningsSummary.totalEarned.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
            {earningsSummary.earningsCount} {t('panel.earningRecords')}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.platformCommission')}
          </h2>
          <p className="mb-2 text-xs text-slate-600 dark:text-slate-400">
            {t('panel.setOptionalCommission')}
          </p>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={commissionRate}
              onChange={(e) => setCommissionRate(e.target.value)}
              className="w-24 rounded-md border border-slate-300 px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              min={0}
              max={100}
              step={0.1}
            />
            <span className="text-sm text-slate-600 dark:text-slate-400">
              %
            </span>
            <button
              type="button"
              onClick={handleUpdateCommission}
              disabled={updatingCommission}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {updatingCommission ? t('panel.saving') : t('common.save')}
            </button>
          </div>
        </div>
      </div>

      {/* Courses */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-50">
          {t('panel.courses')} ({courses.length})
        </h2>
        {courses.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t('panel.noCoursesForInstructor')}
          </p>
        ) : (
          <div className="space-y-2">
            {courses.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-50">
                    {c.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Status: {c.status} • Students: {c.studentCount ?? 0}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payout history & audit logs */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-50">
            Payout History
          </h2>
          {payouts.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No payouts recorded.
            </p>
          ) : (
            <div className="space-y-2 text-sm">
              {payouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-50">
                      ${Number(p.amount).toFixed(2)} • {p.status}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Created:{' '}
                      {format(new Date(p.createdAt), 'MMM d, yyyy')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-50">
            Recent Admin Actions
          </h2>
          {audits.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No audit entries yet.
            </p>
          ) : (
            <div className="space-y-2 text-sm">
              {audits.map((a) => (
                <div
                  key={a.id}
                  className="rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <p className="font-medium text-slate-900 dark:text-slate-50">
                    {a.action}
                  </p>
                  {a.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {a.description}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-500">
                    {format(new Date(a.createdAt), 'MMM d, yyyy HH:mm')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

