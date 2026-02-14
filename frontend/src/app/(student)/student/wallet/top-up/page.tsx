'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/auth-context';
import { manualPaymentsApi } from '@/lib/api/manual-payments';
import { banksApi, type Bank } from '@/lib/api/banks';
import { walletApi } from '@/lib/api/wallet';

export default function WalletTopUpPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [banks, setBanks] = useState<Bank[]>([]);
  const [selectedBank, setSelectedBank] = useState<Bank | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    amount: '',
    transactionId: '',
    bankId: '',
    screenshot: null as File | null,
    screenshotUrl: '',
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.push('/login?redirect=/student/wallet/top-up');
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
        const [banksData, balanceData] = await Promise.all([
          manualPaymentsApi.getBanks(),
          walletApi.getBalance(),
        ]);
        setBanks(banksData);
        if (banksData.length > 0) {
          setSelectedBank(banksData[0]);
          setFormData((prev) => ({ ...prev, bankId: banksData[0].id }));
        }
        setWalletBalance(balanceData.balance);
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

  const handleCopyAccountNumber = async (accountNumber: string) => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      toast.success('Account Number Copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy account number:', err);
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = accountNumber;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        toast.success('Account Number Copied!');
        setTimeout(() => setCopied(false), 2000);
      } catch (fallbackErr) {
        console.error('Fallback copy failed:', fallbackErr);
        toast.error('Failed to copy account number');
      }
      document.body.removeChild(textArea);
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

    if (!formData.bankId) {
      setError('Please select a bank');
      return;
    }

    try {
      await manualPaymentsApi.createRequest({
        amount: parseFloat(formData.amount),
        transactionId: formData.transactionId,
        bankId: formData.bankId,
        screenshotUrl: formData.screenshotUrl,
      });
      setSuccess(true);
      // Redirect to Top Up History page after 1.5 seconds to show success message
      setTimeout(() => {
        router.push('/student/wallet/history');
      }, 1500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to submit payment request',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return <div className="text-center">Loading...</div>;
  }

  if (banks.length === 0) {
    return (
      <div>
        <h1 className="mb-8 text-3xl font-bold text-slate-900 dark:text-slate-50">
          Top Up Wallet
        </h1>
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-yellow-600 dark:border-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300">
          No active banks available. Please contact support.
        </div>
      </div>
    );
  }

  return (
    <div>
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
            Current Wallet Balance
          </h2>
          <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">
            ${walletBalance?.toFixed(2) || '0.00'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
            Select Bank
          </h2>
          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {banks.map((bank) => (
              <button
                key={bank.id}
                type="button"
                onClick={() => {
                  setSelectedBank(bank);
                  setFormData((prev) => ({ ...prev, bankId: bank.id }));
                }}
                className={`flex items-center gap-3 rounded-lg border-2 p-3 text-left transition-colors ${
                  formData.bankId === bank.id
                    ? 'border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-900/30'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                }`}
              >
                {bank.logoUrl && (
                  <img
                    src={`http://localhost:3001${bank.logoUrl}`}
                    alt={bank.name}
                    className="h-12 w-12 rounded object-contain"
                  />
                )}
                <div className="flex-1">
                  <div className="font-semibold text-slate-900 dark:text-slate-50">
                    {bank.name}
                  </div>
                  {bank.description && (
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {bank.description}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>

          {selectedBank && (
            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Bank Name:
                </span>
                <p className="font-semibold text-slate-900 dark:text-slate-50">
                  {selectedBank.name}
                </p>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Account Number:
                </span>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-slate-900 dark:text-slate-50">
                    {selectedBank.accountNumber}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyAccountNumber(selectedBank.accountNumber)}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 ${
                      copied
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600'
                    }`}
                    title="Copy account number"
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
              <div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Account Holder:
                </span>
                <p className="font-semibold text-slate-900 dark:text-slate-50">
                  {selectedBank.accountHolder}
                </p>
              </div>
              {selectedBank.description && (
                <div>
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Description:
                  </span>
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {selectedBank.description}
                  </p>
                </div>
              )}
            </div>
          )}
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
  );
}
