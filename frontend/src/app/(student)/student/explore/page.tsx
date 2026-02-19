'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { coursesApi, type Course } from '@/lib/api/courses';
import { enrollmentsApi } from '@/lib/api/enrollments';
import { walletApi } from '@/lib/api/wallet';
import { API_BASE_URL } from '@/lib/api/api';
import Link from 'next/link';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency, getCoursePrice } from '@/lib/utils/currency';
import { useTranslation } from 'react-i18next';
import { StarRating } from '@/components/rating/star-rating';
import { RichTextRenderer } from '@/components/editor/rich-text-renderer';

export default function StudentExplorePage() {
    const { t } = useTranslation();
    const { user, isLoading: authLoading } = useAuth();
    const router = useRouter();
    const { currency, precision } = useCurrency();
    const [courses, setCourses] = useState<Course[]>([]);
    const [enrolledCourseIds, setEnrolledCourseIds] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Checkout modal state
    const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
    const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
    const [walletBalances, setWalletBalances] = useState<{ MMK: number; Baht: number; USDT: number } | null>(null);
    const [processing, setProcessing] = useState(false);
    const [checkoutError, setCheckoutError] = useState<string | null>(null);

    // View Details modal state (no longer used – view details navigates to page)
    const [detailCourse, setDetailCourse] = useState<Course | null>(null);

    useEffect(() => {
        if (!authLoading && user?.role === 'student') {
            const fetchData = async () => {
                try {
                    setLoading(true);
                    const [coursesData, enrollmentsData] = await Promise.all([
                        coursesApi.getPublished(),
                        enrollmentsApi.getMyEnrollments(),
                    ]);
                    setCourses(coursesData);
                    // Create a Set of enrolled course IDs for quick lookup
                    const enrolledIds = new Set(enrollmentsData.map((e) => e.courseId));
                    setEnrolledCourseIds(enrolledIds);
                    setError(null);
                } catch (err) {
                    const errorMessage =
                        err instanceof Error ? err.message : t('panel.studentFailedToLoadCourses');
                    setError(errorMessage);
                    toast.error(errorMessage);
                } finally {
                    setLoading(false);
                }
            };

            void fetchData();
        }
    }, [user, authLoading]);

    // Fetch wallet balance when checkout modal opens
    useEffect(() => {
        if (isCheckoutModalOpen && selectedCourse && user?.role === 'student') {
            const fetchWalletBalance = async () => {
                try {
                    const balances = await walletApi.getAllBalances();
                    setWalletBalances(balances);
                } catch (err) {
                    console.error('Failed to fetch wallet balance:', err);
                    setWalletBalances({ MMK: 0, Baht: 0, USDT: 0 });
                }
            };
            void fetchWalletBalance();
        }
    }, [isCheckoutModalOpen, selectedCourse, user]);

    const openCheckoutModal = (course: Course) => {
        setSelectedCourse(course);
        setIsCheckoutModalOpen(true);
        setCheckoutError(null);
    };

    const closeCheckoutModal = () => {
        setIsCheckoutModalOpen(false);
        setSelectedCourse(null);
        setCheckoutError(null);
        setProcessing(false);
    };

    const openDetailModal = (course: Course) => {
        setDetailCourse(course);
    };

    const closeDetailModal = () => {
        setDetailCourse(null);
    };

    const handlePurchase = async () => {
        if (!selectedCourse || !walletBalances || !user) return;

        const studentCurrency = user.preferredCurrency || 'USDT';
        const walletBalance = walletBalances[studentCurrency] || 0;
        const coursePrice = getCoursePrice(selectedCourse, studentCurrency);
        const priceValue = Number(coursePrice) || 0;
        if (priceValue > 0 && walletBalance < priceValue) {
            setCheckoutError('Insufficient wallet balance');
            return;
        }

        setProcessing(true);
        setCheckoutError(null);

        try {
            await enrollmentsApi.purchase(selectedCourse.id);
            toast.success(t('panel.studentSuccessfullyEnrolled'));
            closeCheckoutModal();
            // Update enrolled courses set
            setEnrolledCourseIds((prev) => new Set([...prev, selectedCourse.id]));
            // Refresh courses list
            const data = await coursesApi.getPublished();
            setCourses(data);
            // Navigate to course sections (student course content)
            router.push(`/student/courses/${selectedCourse.id}/sections`);
        } catch (err) {
            const errorMessage =
                err instanceof Error ? err.message : t('panel.studentFailedToEnroll');
            setCheckoutError(errorMessage);
            toast.error(errorMessage);
        } finally {
            setProcessing(false);
        }
    };

    if (authLoading || loading) {
        return (
            <div className="p-6">
                <div className="text-center text-slate-600 dark:text-slate-400">
                    {t('panel.studentLoadingCourses')}
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-6">
                <div className="text-center text-red-600 dark:text-red-400">
                    Error: {error}
                </div>
            </div>
        );
    }

    if (!user || user.role !== 'student') {
        return (
            <div className="p-6">
                <div className="text-center text-red-600 dark:text-red-400">
                    {t('panel.studentAccessDenied')}
                </div>
            </div>
        );
    }

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
                    {t('panel.studentExploreCourses')}
                </h1>
                <p className="mt-2 text-slate-600 dark:text-slate-400">
                    {t('panel.studentDiscoverCourses')}
                </p>
            </div>

            {courses.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-slate-600 dark:text-slate-400">
                        {t('panel.studentNoCoursesAvailable')}
                    </p>
                </div>
            ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {courses.map((course) => (
                        <div
                            key={course.id}
                            className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
                        >
                            {/* Thumbnail */}
                            <div className="relative h-48 w-full overflow-hidden bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20">
                                {course.thumbnailUrl ? (
                                    <img
                                        src={
                                            course.thumbnailUrl.startsWith('http')
                                                ? course.thumbnailUrl
                                                : `${API_BASE_URL}${course.thumbnailUrl}`
                                        }
                                        alt={course.title}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full items-center justify-center">
                                        <span className="text-6xl opacity-20">📚</span>
                                    </div>
                                )}
                            </div>

                            {/* Content */}
                            <div className="flex flex-1 flex-col p-5">
                                <Link
                                    href={`/student/explore/${course.id}`}
                                    className="mb-2 block w-full text-left line-clamp-2 text-lg font-semibold text-slate-900 dark:text-slate-50 hover:text-blue-600 dark:hover:text-blue-400"
                                >
                                    {course.title}
                                </Link>
                                {course.shortDescription && (
                                    <p className="mb-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                                        {course.shortDescription}
                                    </p>
                                )}

                                {/* Course Meta */}
                                <div className="mb-4 flex-1 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium">{t('panel.studentInstructor')}</span>
                                        <span>
                                            {course.instructor.fullName || course.instructor.email}
                                        </span>
                                    </div>
                                    {course.category && (
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium">{t('panel.studentCategory')}</span>
                                            <span>{course.category.name}</span>
                                        </div>
                                    )}
                                    <div className="flex items-center gap-4">
                                        {(() => {
                                            const coursePrice = getCoursePrice(course, currency);
                                            return coursePrice !== undefined && coursePrice > 0 ? (
                                                <div className="flex items-center gap-1">
                                                    <span className="font-medium">{t('panel.studentPrice')}</span>
                                                    <span className="font-semibold text-slate-900 dark:text-slate-50">
                                                        {formatCurrency(coursePrice, currency, precision)}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="font-semibold text-green-600 dark:text-green-400">
                                                    {t('panel.studentFree')}
                                                </span>
                                            );
                                        })()}
                                        {course.durationMinutes > 0 && (
                                            <div className="flex items-center gap-1">
                                                <span className="font-medium">{t('panel.studentDuration')}</span>
                                                <span>{course.durationMinutes} min</span>
                                            </div>
                                        )}
                                    </div>
                                    {course.rating && course.reviewCount > 0 && (
                                        <div className="flex items-center gap-2">
                                            <StarRating rating={Number(course.rating)} readonly size="sm" />
                                            <span className="text-xs text-slate-600 dark:text-slate-400">
                                                {Number(course.rating).toFixed(1)} ({course.reviewCount})
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="mt-auto flex gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                                    <Link
                                        href={`/student/explore/${course.id}`}
                                        className="flex-1 rounded-md bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                    >
                                        {t('panel.studentViewDetails')}
                                    </Link>
                                    {enrolledCourseIds.has(course.id) ? (
                                        <button
                                            type="button"
                                            disabled
                                            className="flex-1 rounded-md bg-green-100 px-3 py-2 text-center text-xs font-semibold text-green-700 cursor-not-allowed dark:bg-green-900/30 dark:text-green-300"
                                        >
                                            {t('panel.studentEnrolled')}
                                        </button>
                                    ) : (() => {
                                        const coursePrice = getCoursePrice(course, currency);
                                        return coursePrice !== undefined && Number(coursePrice) > 0;
                                    })() ? (
                                        <button
                                            type="button"
                                            onClick={() => openCheckoutModal(course)}
                                            className="flex-1 rounded-md bg-blue-600 px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                                        >
                                            {t('panel.studentEnroll')}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => openCheckoutModal(course)}
                                            className="flex-1 rounded-md bg-green-600 px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-green-700"
                                        >
                                            {t('panel.studentEnrollFree')}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Checkout Modal */}
            {isCheckoutModalOpen && selectedCourse && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
                    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
                        <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
                            {t('panel.studentEnrollInCourse')}
                        </h2>

                        {/* Course Info */}
                        <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                            <h3 className="mb-2 font-semibold text-slate-900 dark:text-slate-50">
                                {selectedCourse.title}
                            </h3>
                            {selectedCourse.shortDescription && (
                                <p className="text-sm text-slate-600 dark:text-slate-400">
                                    {selectedCourse.shortDescription}
                                </p>
                            )}
                        </div>

                        {/* Price */}
                        {(() => {
                            const coursePrice = getCoursePrice(selectedCourse, currency);
                            const priceValue = Number(coursePrice) || 0;
                            return priceValue > 0 ? (
                                <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
                                    <span className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                                        {t('panel.price')}
                                    </span>
                                    <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                                        {formatCurrency(priceValue, currency, precision)}
                                    </span>
                                </div>
                            ) : null;
                        })()}

                        {/* Wallet Balance */}
                        {walletBalances && user && (
                            <div className="mb-4">
                                {(() => {
                                    const studentCurrency = user.preferredCurrency || 'USDT';
                                    const walletBalance = walletBalances[studentCurrency] || 0;
                                    const coursePrice = getCoursePrice(selectedCourse, studentCurrency);
                                    const priceValue = Number(coursePrice) || 0;
                                    return (
                                        <>
                                            <div className="mb-2 flex items-center justify-between">
                                                <span className="text-slate-600 dark:text-slate-400">
                                                    {t('panel.studentWalletBalance')} ({studentCurrency})
                                                </span>
                                                <span className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                                                    {formatCurrency(walletBalance, studentCurrency, studentCurrency === 'MMK' ? 0 : 2)}
                                                </span>
                                            </div>
                                            {priceValue > 0 && walletBalance < priceValue && (
                                                <div className="mb-2 rounded-md bg-yellow-50 p-3 text-sm text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-300">
                                                    {t('panel.studentInsufficientBalance', { amount: formatCurrency(priceValue - walletBalance, studentCurrency, studentCurrency === 'MMK' ? 0 : 2) })}
                                                </div>
                                            )}
                                            <Link
                                                href="/student/wallet"
                                                className="text-sm text-blue-600 hover:underline dark:text-blue-400"
                                            >
                                                {t('panel.studentTopUpWallet')}
                                            </Link>
                                        </>
                                    );
                                })()}
                            </div>
                        )}

                        {/* Error */}
                        {checkoutError && (
                            <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-300">
                                {checkoutError}
                            </div>
                        )}

                        {/* Actions */}
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={closeCheckoutModal}
                                disabled={processing}
                                className="flex-1 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 disabled:opacity-50"
                            >
                                {t('common.cancel')}
                            </button>
                            <button
                                type="button"
                                onClick={handlePurchase}
                                disabled={
                                    processing ||
                                    !!(
                                        walletBalances &&
                                        user &&
                                        (() => {
                                            const studentCurrency = user.preferredCurrency || 'USDT';
                                            const walletBalance = walletBalances[studentCurrency] || 0;
                                            const coursePrice = getCoursePrice(selectedCourse, studentCurrency);
                                            return Number(coursePrice) > 0 && walletBalance < Number(coursePrice);
                                        })()
                                    )
                                }
                                className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {processing
                                    ? t('panel.studentProcessing')
                                    : (() => {
                                        if (!user) return t('panel.studentEnrollFree');
                                        const studentCurrency = user.preferredCurrency || 'USDT';
                                        const coursePrice = getCoursePrice(selectedCourse, studentCurrency);
                                        return Number(coursePrice) > 0
                                            ? t('panel.studentPurchaseWithWallet')
                                            : t('panel.studentEnrollFree');
                                    })()}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* View Details now navigates to a full page (/student/courses/[courseId]/sections) instead of a modal */}
        </div>
    );
}
