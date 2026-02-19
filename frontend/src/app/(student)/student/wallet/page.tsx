'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/auth-context';
import { manualPaymentsApi } from '@/lib/api/manual-payments';
import { banksApi, type Bank } from '@/lib/api/banks';
import { walletApi } from '@/lib/api/wallet';
import type { ManualPayment } from '@/lib/api/manual-payments';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@/lib/utils/currency';

type TabType = 'top-up' | 'history';

export default function WalletPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('top-up');
  const [walletBalances, setWalletBalances] = useState<{ MMK: number; Baht: number; USDT: number } | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<'MMK' | 'Baht' | 'USDT'>('USDT');
  const [selectedNetwork, setSelectedNetwork] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);

  // Top Up Wallet state
  const [banks, setBanks] = useState<Bank[]>([]);
  const [selectedBank, setSelectedBank] = useState<Bank | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    amount: '',
    currency: 'USDT' as 'MMK' | 'Baht' | 'USDT',
    network: '',
    transactionId: '',
    bankId: '',
    screenshot: null as File | null,
    screenshotUrl: '',
  });
  const [copied, setCopied] = useState(false);

  // Top Up History state
  const [payments, setPayments] = useState<ManualPayment[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [filter, setFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected'
  >('all');

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.push('/login?redirect=/student/wallet');
      return;
    }

    if (user.role !== 'student') {
      router.push('/');
      return;
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (authLoading || !user || user.role !== 'student') return;

    const fetchWalletBalance = async () => {
      try {
        const balances = await walletApi.getAllBalances();
        setWalletBalances(balances);
        // Set selected currency from user preference
        const userCurrency = user.preferredCurrency || 'USDT';
        setSelectedCurrency(userCurrency);
        setFormData((prev) => ({ ...prev, currency: userCurrency }));
      } catch (err) {
        console.error('Failed to load wallet balance:', err);
      }
    };

    void fetchWalletBalance();
  }, [user, authLoading]);

  useEffect(() => {
    if (authLoading || !user || user.role !== 'student') return;
    if (activeTab !== 'top-up') return;
    // For USDT, wait for network selection before fetching banks
    if (selectedCurrency === 'USDT' && !selectedNetwork) {
      setLoading(false);
      setBanks([]);
      setSelectedBank(null);
      setFormData((prev) => ({ ...prev, bankId: '' }));
      return;
    }

    const fetchTopUpData = async () => {
      try {
        // Only show full loading on initial load, otherwise use subtle loading
        if (initialLoad) {
          setLoading(true);
        }
        // Fetch banks for the selected currency and network (if USDT)
        const banksData = await manualPaymentsApi.getBanks(
          selectedCurrency,
          selectedCurrency === 'USDT' ? selectedNetwork : undefined,
        );
        setBanks(banksData);
        if (banksData.length > 0) {
          setSelectedBank(banksData[0]);
          setFormData((prev) => ({ ...prev, bankId: banksData[0].id }));
        } else {
          setSelectedBank(null);
          setFormData((prev) => ({ ...prev, bankId: '' }));
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to load data',
        );
      } finally {
        setLoading(false);
        setInitialLoad(false);
      }
    };

    void fetchTopUpData();
  }, [user, authLoading, activeTab, selectedCurrency, selectedNetwork]);

  useEffect(() => {
    if (authLoading || !user || user.role !== 'student') return;
    if (activeTab !== 'history') return;

    const fetchPayments = async () => {
      try {
        setHistoryLoading(true);
        const data = await manualPaymentsApi.getMyPayments();
        setPayments(data);
      } catch (err) {
        console.error('Failed to fetch payments:', err);
      } finally {
        setHistoryLoading(false);
      }
    };

    void fetchPayments();
  }, [user, authLoading, activeTab]);

  const handleScreenshotUpload = async (file: File) => {
    try {
      const result = await manualPaymentsApi.uploadScreenshot(file);
      setFormData((prev) => ({ ...prev, screenshotUrl: result.url }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('panel.studentFailedToUploadScreenshot'),
      );
    }
  };

  const handleCopyAccountNumber = async (accountNumber: string) => {
    // 1. Try Clipboard API if available (in secure contexts)
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(accountNumber);
        setCopied(true);
        toast.success(t('panel.studentAccountNumberCopied'));
        setTimeout(() => setCopied(false), 2000);
        return;
      } catch (err) {
        console.error('Clipboard API failed, using fallback:', err);
      }
    }

    // 2. Fallback using execCommand('copy')
    try {
      const textArea = document.createElement('textarea');
      textArea.value = accountNumber;
      // Ensure element is not visible but part of DOM
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      textArea.style.top = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      
      if (successful) {
        setCopied(true);
        toast.success(t('panel.studentAccountNumberCopied'));
        setTimeout(() => setCopied(false), 2000);
      } else {
         throw new Error('Copy command failed');
      }
    } catch (err) {
      console.error('Fallback copy failed:', err);
      toast.error(t('panel.studentFailedToCopyAccountNumber'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!formData.screenshot && !formData.screenshotUrl) {
      setError(t('panel.studentPleaseUploadScreenshot'));
      return;
    }

    if (formData.screenshot) {
      await handleScreenshotUpload(formData.screenshot);
    }

    setSubmitting(true);

    if (!formData.bankId) {
      setError(t('panel.studentPleaseSelectBank'));
      return;
    }

    // Validate amount
    const amount = parseFloat(formData.amount);
    if (isNaN(amount) || amount <= 0) {
      setError('Please enter a valid amount');
      setSubmitting(false);
      return;
    }

    // For MMK, ensure it's a whole number
    if (formData.currency === 'MMK' && !Number.isInteger(amount)) {
      setError('MMK amount must be a whole number');
      setSubmitting(false);
      return;
    }

    try {
      await manualPaymentsApi.createRequest({
        amount: amount,
        currency: formData.currency,
        network: formData.network || undefined,
        transactionId: formData.transactionId,
        bankId: formData.bankId,
        screenshotUrl: formData.screenshotUrl,
      });
      setSuccess(true);
      
      // Reset form data
      setFormData({
        amount: '',
        currency: formData.currency, // Keep the selected currency
        network: '',
        transactionId: '',
        bankId: '',
        screenshot: null,
        screenshotUrl: '',
      });
      setSelectedBank(null);
      
      // Switch to history tab after 1.5 seconds
      setTimeout(() => {
        setActiveTab('history');
        // Refresh payments
        manualPaymentsApi.getMyPayments().then(setPayments).catch(console.error);
      }, 1500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t('panel.studentFailedToSubmitPayment'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-50 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      approved: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
      rejected: 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    };
    const dots = {
      pending: 'bg-yellow-500',
      approved: 'bg-emerald-500',
      rejected: 'bg-red-500',
    };
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status as keyof typeof styles] || ''}`}>
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${dots[status as keyof typeof dots] || 'bg-slate-400'}`} />
        {status === 'pending' ? t('panel.pending') : status === 'approved' ? t('panel.approved') : status === 'rejected' ? t('panel.rejected') : status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const filteredPayments =
    filter === 'all'
      ? payments
      : payments.filter((p) => p.status === filter);

  if (authLoading) {
    return <div className="text-center">Loading...</div>;
  }

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50 sm:mb-6 sm:text-2xl md:text-3xl">
        {t('panel.studentWallet')}
      </h1>

      {/* Current Wallet Balances */}
      <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:mb-6 sm:p-6">
        <h2 className="mb-4 text-sm font-medium text-slate-600 dark:text-slate-400">
          {t('panel.studentCurrentWalletBalance')}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">MMK Balance</p>
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400 sm:text-2xl">
              {walletBalances ? formatCurrency(walletBalances.MMK, 'MMK', 0) : '0 K'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Baht Balance</p>
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400 sm:text-2xl">
              {walletBalances ? formatCurrency(walletBalances.Baht, 'Baht', 2) : '฿0.00'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">USDT Balance</p>
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400 sm:text-2xl">
              {walletBalances ? formatCurrency(walletBalances.USDT, 'USDT', 2) : '₮0.00'}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4 border-b border-slate-200 dark:border-slate-800 sm:mb-6">
        <nav className="-mb-px flex space-x-4 sm:space-x-8">
          <button
            onClick={() => setActiveTab('top-up')}
            className={`whitespace-nowrap border-b-2 px-1 py-4 text-sm font-medium ${
              activeTab === 'top-up'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
            }`}
          >
            {t('panel.studentTopUpWalletTab')}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`whitespace-nowrap border-b-2 px-1 py-4 text-sm font-medium ${
              activeTab === 'history'
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
            }`}
          >
            {t('panel.studentTopUpHistory')}
          </button>
        </nav>
      </div>

      {/* Top Up Wallet Tab */}
      {activeTab === 'top-up' && (
        <div>
          {loading && initialLoad && <div className="text-center">Loading...</div>}

          {success && (
            <div className="mb-6 rounded-lg border border-green-200 bg-green-50 p-4 text-green-600 dark:border-green-800 dark:bg-green-900/30 dark:text-green-300">
              <div className="font-semibold mb-2">{t('panel.studentPaymentRequestSubmitted')}</div>
              <div className="text-sm">
                {t('panel.studentTopUpWaitingTime') || 'Please wait 1 to 2 hours for your top-up to be received. You will be notified once it is processed.'}
              </div>
            </div>
          )}

          {/* Waiting Time Information */}
          <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-800 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
            <div className="flex items-start gap-3">
              <svg
                className="h-5 w-5 shrink-0 mt-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <div>
                <div className="font-semibold mb-1">
                  {t('panel.studentTopUpProcessingTime') || 'Processing Time'}
                </div>
                <div className="text-sm">
                  {t('panel.studentTopUpWaitingTime') || 'Please note that it may take 1 to 2 hours for your top-up to be received and processed. You will be notified once your payment is approved.'}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="space-y-6">
            {/* Currency and Bank Selection */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-xl">
                {t('panel.studentSelectBank')}
              </h2>
                  {/* Currency Selection - Tabs */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                      Select Currency *
                    </label>
                    <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-700 sm:gap-2">
                      {(['MMK', 'Baht', 'USDT'] as const).map((currency) => (
                        <button
                          key={currency}
                          type="button"
                          onClick={() => {
                            setSelectedCurrency(currency);
                            setSelectedNetwork('');
                            setFormData((prev) => ({
                              ...prev,
                              currency: currency,
                              network: '',
                              bankId: '', // Reset bank selection when currency changes
                            }));
                            setSelectedBank(null);
                          }}
                          className={`px-2.5 py-2 text-xs font-medium transition-colors border-b-2 sm:px-4 sm:text-sm ${
                            selectedCurrency === currency
                              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                              : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 dark:text-slate-400 dark:hover:text-slate-300'
                          }`}
                        >
                          <span className="sm:hidden">{currency}</span>
                          <span className="hidden sm:inline">{currency === 'MMK' ? 'MMK (Myanmar Kyat)' : currency === 'Baht' ? 'Baht (Thai Baht)' : 'USDT (Tether)'}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Network Selection for USDT */}
                  {selectedCurrency === 'USDT' && (
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                        Select Network *
                      </label>
                      <select
                        required
                        value={selectedNetwork}
                        onChange={(e) => {
                          setSelectedNetwork(e.target.value);
                          setFormData((prev) => ({
                            ...prev,
                            network: e.target.value,
                            bankId: '', // Reset bank selection when network changes
                          }));
                          setSelectedBank(null);
                        }}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                      >
                        <option value="">Select Network</option>
                        <option value="TRC20">TRC20 (Tron)</option>
                        <option value="ERC20">ERC20 (Ethereum)</option>
                        <option value="BEP20">BEP20 (Binance Smart Chain)</option>
                        <option value="Polygon">Polygon</option>
                        <option value="Solana">Solana</option>
                      </select>
                    </div>
                  )}

                  {/* Bank Selection - Only show after currency (and network for USDT) is selected */}
                  {selectedCurrency === 'USDT' && !selectedNetwork ? (
                    <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-600 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                      Please select a network first
                    </div>
                  ) : loading && initialLoad ? (
                    <div className="text-center py-4 text-slate-600 dark:text-slate-400">
                      Loading banks for {selectedCurrency}{selectedCurrency === 'USDT' ? ` (${selectedNetwork})` : ''}...
                    </div>
                  ) : banks.length === 0 ? (
                    <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-yellow-600 dark:border-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300">
                      No banks available for {selectedCurrency}{selectedCurrency === 'USDT' ? ` (${selectedNetwork})` : ''}. Please contact support.
                    </div>
                  ) : (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                        Select Bank for {selectedCurrency} *
                        {loading && !initialLoad && (
                          <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                            (Loading...)
                          </span>
                        )}
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                    </div>
                  )}

                  {selectedBank && (
                    <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                      <div>
                        <span className="text-sm text-slate-600 dark:text-slate-400">
                          {selectedBank.currency === 'USDT' ? 'Network' : t('panel.bankName')}:
                        </span>
                        <p className="font-semibold text-slate-900 dark:text-slate-50">
                          {selectedBank.name}
                          {selectedBank.currency === 'USDT' && selectedBank.network && (
                            <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                              ({selectedBank.network})
                            </span>
                          )}
                        </p>
                      </div>
                      <div>
                        <span className="text-sm text-slate-600 dark:text-slate-400">
                          {t('panel.accountNumber')}:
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
                            title={t('panel.accountNumber')}
                          >
                            {copied ? t('panel.studentCopied') : t('panel.studentCopy')}
                          </button>
                        </div>
                      </div>
                      {selectedBank.currency !== 'USDT' && (
                        <div>
                          <span className="text-sm text-slate-600 dark:text-slate-400">
                            {t('panel.accountHolder')}:
                          </span>
                          <p className="font-semibold text-slate-900 dark:text-slate-50">
                            {selectedBank.accountHolder}
                          </p>
                        </div>
                      )}
                      {selectedBank.description && (
                        <div>
                          <span className="text-sm text-slate-600 dark:text-slate-400">
                            {t('panel.description')}:
                          </span>
                          <p className="text-sm text-slate-700 dark:text-slate-300">
                            {selectedBank.description}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
            </div>

            {/* Payment Form */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-xl">
                Payment Details
              </h2>
              <form onSubmit={handleSubmit} className="space-y-6">

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      {t('panel.amount')}
                    </label>
                    <input
                      type="number"
                      step={formData.currency === 'MMK' ? '1' : '0.01'}
                      min={formData.currency === 'MMK' ? '1' : '0.01'}
                      required
                      value={formData.amount}
                      onChange={(e) => {
                        let value = e.target.value;
                        // For MMK, only allow whole numbers (remove decimal point if entered)
                        if (formData.currency === 'MMK' && value.includes('.')) {
                          value = value.split('.')[0];
                        }
                        setFormData((prev) => ({ ...prev, amount: value }));
                      }}
                      onBlur={(e) => {
                        // Ensure the value is valid on blur
                        const value = parseFloat(e.target.value);
                        if (isNaN(value) || value <= 0) {
                          setFormData((prev) => ({ ...prev, amount: '' }));
                        } else if (formData.currency === 'MMK') {
                          // Round to nearest integer for MMK
                          setFormData((prev) => ({ ...prev, amount: Math.round(value).toString() }));
                        }
                      }}
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      {t('panel.transactionId')} / {t('panel.reference')}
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
                      placeholder={t('panel.transactionId')}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      {t('panel.paymentScreenshot') || 'Payment Screenshot'}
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
                    {submitting ? t('panel.studentSubmitting') : t('panel.studentSubmitPaymentRequest')}
                  </button>
                </form>
              </div>
          </div>
        </div>
      )}

      {/* Top Up History Tab */}
      {activeTab === 'history' && (
        <div>
          {historyLoading && <div className="text-center">Loading...</div>}

          {!historyLoading && (
            <>
              <div className="mb-6 flex flex-wrap gap-2">
                {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`rounded-md px-3 py-1 text-sm font-medium ${
                      filter === f
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {f === 'all' ? t('panel.studentAll') : f === 'pending' ? t('panel.pending') : f === 'approved' ? t('panel.approved') : t('panel.rejected')}
                  </button>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="min-w-full rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <thead className="bg-slate-50 dark:bg-slate-900">
                    <tr>
                      <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t('panel.date')}
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t('panel.bankName')}
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t('panel.amount')}
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t('panel.transactionId')}
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t('panel.status')}
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t('panel.instructorNotes')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                    {filteredPayments.map((payment) => (
                      <tr key={payment.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                          {new Date(payment.createdAt).toLocaleDateString()}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                          {payment.bankName || 'N/A'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                          ${payment.amount.toFixed(2)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-sm font-mono text-slate-600 dark:text-slate-400">
                          {payment.transactionId}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                          {getStatusBadge(payment.status)}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                          {payment.rejectionReason && (
                            <div className="text-red-600 dark:text-red-400">
                              {t('panel.studentRejected')} {payment.rejectionReason}
                            </div>
                          )}
                          {payment.status === 'approved' && (
                            <div className="text-green-600 dark:text-green-400">
                              {t('panel.approved')}
                            </div>
                          )}
                          {payment.status === 'pending' && (
                            <div className="text-yellow-600 dark:text-yellow-400">
                              {t('panel.studentPendingReview')}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-4 lg:hidden">
                {filteredPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        {new Date(payment.createdAt).toLocaleDateString()}
                      </span>
                      {getStatusBadge(payment.status)}
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.bankName')}</span>
                      <span className="text-slate-900 dark:text-slate-50">{payment.bankName || 'N/A'}</span>
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.amount')}</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-50">
                        ${payment.amount.toFixed(2)}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.transactionId')}</span>
                      <span className="font-mono text-slate-600 dark:text-slate-400 truncate">
                        {payment.transactionId}
                      </span>
                    </div>
                    {(payment.rejectionReason || payment.status === 'approved' || payment.status === 'pending') && (
                      <div className="mt-3 border-t border-slate-200 pt-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400">
                        {payment.rejectionReason && (
                          <span className="text-red-600 dark:text-red-400">
                            {t('panel.studentRejected')} {payment.rejectionReason}
                          </span>
                        )}
                        {payment.status === 'approved' && !payment.rejectionReason && (
                          <span className="text-green-600 dark:text-green-400">{t('panel.approved')}</span>
                        )}
                        {payment.status === 'pending' && !payment.rejectionReason && (
                          <span className="text-yellow-600 dark:text-yellow-400">
                            {t('panel.studentPendingReview')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {filteredPayments.length === 0 && (
                <div className="py-12 text-center text-slate-600 dark:text-slate-400">
                  {t('panel.studentNoTopUpRequests')}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
