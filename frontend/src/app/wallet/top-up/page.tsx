'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { manualPaymentsApi } from '@/lib/api/manual-payments';
import { type Bank } from '@/lib/api/banks';
import { walletApi } from '@/lib/api/wallet';
import { Navbar } from '@/components/layout/navbar';

export default function WalletTopUpPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [bankDetails, setBankDetails] = useState<Bank | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    amount: '',
    transactionId: '',
    transactionDate: new Date().toISOString().split('T')[0],
    screenshot: null as File | null,
    screenshotUrl: '',
  });

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.push('/login?redirect=/wallet/top-up');
      return;
    }

    if (user.role !== 'student') {
      router.push('/');
      return;
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (authLoading || !user || user.role !== 'student') return;

    const fetchData = async () => {
      try {
        setLoading(true);
        const [bankData, balanceData] = await Promise.all([
          manualPaymentsApi.getBanks(),
          walletApi.getBalance(),
        ]);
        setBankDetails(bankData[0] || null);
        setWalletBalance(balanceData.balance || 0);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to load data',
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [user, authLoading]);

  const handleScreenshotUpload = async (file: File) => {
    try {
      const result = await manualPaymentsApi.uploadScreenshot(file);
      setFormData((prev) => ({ ...prev, screenshotUrl: result.url }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to upload screenshot',
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!formData.screenshot && !formData.screenshotUrl) {
      setError('Please upload a payment screenshot');
      return;
    }

    if (formData.screenshot) {
      await handleScreenshotUpload(formData.screenshot);
    }

    setSubmitting(true);

    if (!bankDetails) {
      setError('Bank details not found');
      return;
    }

    try {
      await manualPaymentsApi.createRequest({
        amount: parseFloat(formData.amount),
        transactionId: formData.transactionId,
        transactionDate: new Date(formData.transactionDate).toISOString(),
        bankId: bankDetails.id,
        screenshotUrl: formData.screenshotUrl,
      });
      setSuccess(true);
      setFormData({
        amount: '',
        transactionId: '',
        transactionDate: new Date().toISOString().split('T')[0],
        screenshot: null,
        screenshotUrl: '',
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to submit payment request',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <>
        <Navbar />
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="text-center">Loading...</div>
        </div>
      </>
    );
  }

  if (!bankDetails) return null;

  const referenceNumber = `LMS-${user?.id?.substring(0, 8).toUpperCase()}-${Date.now().toString().slice(-4)}`;

  return (
    <>
      <Navbar />
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-3xl font-bold text-slate-900 dark:text-slate-50">
          Top Up Wallet
        </h1>

        {success && (
          <div className="mb-6 rounded-lg border border-green-200 bg-green-50 p-4 text-green-600 dark:border-green-800 dark:bg-green-900/30 dark:text-green-300">
            Payment request submitted successfully! An admin will review it shortly.
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
              Bank Transfer Details
            </h2>
            <div className="space-y-3">
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Bank Name:
                </span>
                <p className="font-semibold text-slate-900 dark:text-slate-50">
                  {bankDetails.name}
                </p>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Account Number:
                </span>
                <p className="font-semibold text-slate-900 dark:text-slate-50">
                  {bankDetails.accountNumber}
                </p>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Account Holder:
                </span>
                <p className="font-semibold text-slate-900 dark:text-slate-50">
                  {bankDetails.accountHolder}
                </p>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Reference Number:
                </span>
                <p className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                  {referenceNumber}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                  Please include this reference number in your transfer
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
              Current Wallet Balance
            </h2>
            <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">
              ${walletBalance?.toFixed(2) || '0.00'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formData.amount}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, amount: e.target.value }))
                }
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Transaction ID / Reference Number
              </label>
              <input
                type="text"
                required
                value={formData.transactionId}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    transactionId: e.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                placeholder="Enter the transaction ID from your bank"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Transaction Date
              </label>
              <input
                type="date"
                required
                value={formData.transactionDate}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    transactionDate: e.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Payment Screenshot
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setFormData((prev) => ({ ...prev, screenshot: file }));
                    void handleScreenshotUpload(file);
                  }
                }}
                className="mt-1 block w-full text-sm text-slate-500 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900/30 dark:file:text-blue-300"
              />
              {formData.screenshotUrl && (
                <img
                  src={`http://localhost:3001${formData.screenshotUrl}`}
                  alt="Screenshot preview"
                  className="mt-2 max-h-48 rounded-md border border-slate-300 dark:border-slate-700"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Submitting...' : 'Submit Payment Request'}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
