'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  coursePublishRequestsApi,
  type CoursePublishRequest,
  PublishRequestStatus,
} from '@/lib/api/course-publish-requests';
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function AdminCoursePublishRequestsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [requests, setRequests] = useState<CoursePublishRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});
  const [showRejectModal, setShowRejectModal] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && (user?.role === 'admin' || user?.role === 'super_admin')) {
      void fetchRequests();
    }
  }, [user, authLoading]);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const data = await coursePublishRequestsApi.getPendingRequests();
      setRequests(data);
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load publish requests';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (requestId: string) => {
    try {
      setProcessingId(requestId);
      await coursePublishRequestsApi.approveRequest(requestId);
      toast.success('Course publish request approved! Course is now published.');
      await fetchRequests();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to approve request';
      toast.error(errorMessage);
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      setProcessingId(requestId);
      const reason = rejectReason[requestId] || undefined;
      await coursePublishRequestsApi.rejectRequest(requestId, reason);
      toast.success('Publish request rejected.');
      setShowRejectModal(null);
      setRejectReason((prev) => {
        const next = { ...prev };
        delete next[requestId];
        return next;
      });
      await fetchRequests();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to reject request';
      toast.error(errorMessage);
    } finally {
      setProcessingId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading publish requests...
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
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
          Course Publish Requests
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Review and approve course publish requests from instructors.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-slate-600 dark:text-slate-400">
            No pending publish requests.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => (
            <div
              key={request.id}
              className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="p-6">
                <div className="mb-4 flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {request.course.title}
                    </h3>
                    <div className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Instructor:</span>
                        <span>
                          {request.instructor.fullName || request.instructor.email}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Requested:</span>
                        <span>{format(new Date(request.createdAt), 'MMM d, yyyy HH:mm')}</span>
                      </div>
                      {request.course.instructor && (
                        <div className="flex items-center gap-2">
                          <span className="font-medium">Course ID:</span>
                          <span className="font-mono text-xs">{request.courseId}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="ml-4 flex gap-2">
                    <button
                      onClick={() => void handleApprove(request.id)}
                      disabled={processingId === request.id}
                      className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {processingId === request.id ? 'Processing...' : 'Approve'}
                    </button>
                    <button
                      onClick={() => setShowRejectModal(request.id)}
                      disabled={processingId === request.id}
                      className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
              Reject Publish Request
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Please provide a reason for rejecting this publish request (optional).
            </p>
            <textarea
              value={rejectReason[showRejectModal] || ''}
              onChange={(e) =>
                setRejectReason((prev) => ({
                  ...prev,
                  [showRejectModal]: e.target.value,
                }))
              }
              placeholder="Reason for rejection..."
              className="mb-4 min-h-[100px] w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowRejectModal(null);
                  setRejectReason((prev) => {
                    const next = { ...prev };
                    delete next[showRejectModal];
                    return next;
                  });
                }}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleReject(showRejectModal)}
                disabled={processingId === showRejectModal}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {processingId === showRejectModal ? 'Rejecting...' : 'Reject Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
