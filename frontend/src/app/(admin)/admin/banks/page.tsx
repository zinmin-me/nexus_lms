'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import { banksApi, type Bank, type CreateBankDto, type UpdateBankDto } from '@/lib/api/banks';

export default function AdminBanksPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [banks, setBanks] = useState<Bank[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<Bank | null>(null);
  const [formData, setFormData] = useState<CreateBankDto>({
    name: '',
    accountNumber: '',
    accountHolder: '',
    network: '',
    description: '',
    logoUrl: '',
    currency: 'USDT',
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');

  useEffect(() => {
    if (authLoading || !user) return;

    // Only super_admin can access banks
    if (user.role !== 'super_admin') {
      return;
    }

    const fetchBanks = async () => {
      try {
        setLoading(true);
        const data = await banksApi.getAll();
        setBanks(data);
      } catch (err) {
        console.error('Failed to fetch banks:', err);
      } finally {
        setLoading(false);
      }
    };

    void fetchBanks();
  }, [user, authLoading]);

  const handleOpenModal = () => {
    setFormData({
      name: '',
      accountNumber: '',
      accountHolder: '',
      network: '',
      description: '',
      logoUrl: '',
      currency: 'USDT',
    });
    setLogoFile(null);
    setLogoPreview('');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormData({
      name: '',
      accountNumber: '',
      accountHolder: '',
      network: '',
      description: '',
      logoUrl: '',
      currency: 'USDT',
    });
    setLogoFile(null);
    setLogoPreview('');
  };

  const handleOpenEditModal = (bank: Bank) => {
    setEditingBank(bank);
    setFormData({
      name: bank.name,
      accountNumber: bank.accountNumber,
      accountHolder: bank.accountHolder,
      network: bank.network || '',
      description: bank.description || '',
      logoUrl: bank.logoUrl || '',
      currency: bank.currency || 'USDT',
    });
    setLogoFile(null);
    setLogoPreview(bank.logoUrl ? `http://localhost:3001${bank.logoUrl}` : '');
    setIsEditModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setEditingBank(null);
    setFormData({
      name: '',
      accountNumber: '',
      accountHolder: '',
      network: '',
      description: '',
      logoUrl: '',
      currency: 'USDT',
    });
    setLogoFile(null);
    setLogoPreview('');
  };

  const handleLogoUpload = async (file: File): Promise<string> => {
    try {
      const result = await banksApi.uploadLogo(file);
      return result.url;
    } catch (err) {
      console.error('Failed to upload logo:', err);
      throw err;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Upload logo if a new file was selected
      let logoUrl = formData.logoUrl;
      if (logoFile) {
        logoUrl = await handleLogoUpload(logoFile);
      }
      
      // Prepare data based on currency
      const createData: CreateBankDto = {
        accountNumber: formData.accountNumber,
        description: formData.description,
        logoUrl: logoUrl,
        currency: formData.currency,
      };
      
      if (formData.currency === 'USDT') {
        // For USDT, only include network (not name or accountHolder)
        if (formData.network) {
          createData.network = formData.network;
        }
      } else {
        // For MMK and Baht, include name and accountHolder (not network)
        if (formData.name) {
          createData.name = formData.name;
        }
        if (formData.accountHolder) {
          createData.accountHolder = formData.accountHolder;
        }
      }
      
      await banksApi.create(createData);
      handleCloseModal();
      const data = await banksApi.getAll();
      setBanks(data);
    } catch (err) {
      console.error('Failed to create bank:', err);
      alert(err instanceof Error ? err.message : 'Failed to create bank');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBank) return;

    try {
      // Upload logo if a new file was selected
      let logoUrl = formData.logoUrl;
      if (logoFile) {
        logoUrl = await handleLogoUpload(logoFile);
      }
      
      // Prepare data based on currency
      const updateData: UpdateBankDto = {
        accountNumber: formData.accountNumber,
        description: formData.description,
        logoUrl: logoUrl,
        currency: formData.currency,
      };
      
      if (formData.currency === 'USDT') {
        // For USDT, only include network (not name or accountHolder)
        if (formData.network) {
          updateData.network = formData.network;
        }
      } else {
        // For MMK and Baht, include name and accountHolder (not network)
        if (formData.name) {
          updateData.name = formData.name;
        }
        if (formData.accountHolder) {
          updateData.accountHolder = formData.accountHolder;
        }
      }
      
      await banksApi.update(editingBank.id, updateData);
      handleCloseEditModal();
      const data = await banksApi.getAll();
      setBanks(data);
    } catch (err) {
      console.error('Failed to update bank:', err);
      alert(err instanceof Error ? err.message : 'Failed to update bank');
    }
  };

  const handleToggleActive = async (bank: Bank) => {
    try {
      await banksApi.update(bank.id, { isActive: !bank.isActive });
      const data = await banksApi.getAll();
      setBanks(data);
    } catch (err) {
      console.error('Failed to toggle bank status:', err);
      alert(err instanceof Error ? err.message : 'Failed to update bank');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this bank?')) return;

    try {
      await banksApi.remove(id);
      const data = await banksApi.getAll();
      setBanks(data);
    } catch (err) {
      console.error('Failed to delete bank:', err);
      alert(err instanceof Error ? err.message : 'Failed to delete bank');
    }
  };

  if (authLoading || loading) {
    return <div className="p-6">Loading banks...</div>;
  }

  // Only super_admin can access banks
  if (!user || user.role !== 'super_admin') {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
          <h2 className="text-lg font-semibold text-red-800 dark:text-red-300">
            Access Denied
          </h2>
          <p className="mt-1 text-sm text-red-600 dark:text-red-400">
            Only Super Admin can manage banks.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">
          {t('panel.paymentBanks')}
        </h1>
        <button
          onClick={handleOpenModal}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          {t('panel.addBank')}
        </button>
      </div>

      {/* Desktop table */}
      {banks.length > 0 && (
        <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block">
          <table className="min-w-full">
            <thead className="bg-slate-50 dark:bg-slate-900">
              <tr>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.bankName')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.accountNumber')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.accountHolder')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Currency
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.status')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {banks.map((bank) => (
                <tr key={bank.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm font-medium text-slate-900 dark:text-slate-50">
                    <div className="flex items-center gap-3">
                      {bank.logoUrl ? (
                        <img
                          src={`http://localhost:3001${bank.logoUrl}`}
                          alt={bank.name}
                          className="h-10 w-10 rounded object-contain"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded bg-slate-200 text-xs font-semibold text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                          {bank.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <span>{bank.name}</span>
                        {bank.currency === 'USDT' && bank.network && (
                          <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                            ({bank.network})
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                    {bank.accountNumber}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                    {bank.accountHolder}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                      {bank.currency || 'USDT'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        bank.isActive
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                          : 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${bank.isActive ? 'bg-emerald-500' : 'bg-red-500'}`} />
                      {bank.isActive ? t('panel.active') : t('panel.inactive')}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleToggleActive(bank)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          bank.isActive
                            ? 'border-yellow-300 bg-yellow-50 text-yellow-800 hover:bg-yellow-100 dark:border-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300 dark:hover:bg-yellow-900/50'
                            : 'border-green-300 bg-green-50 text-green-800 hover:bg-green-100 dark:border-green-700 dark:bg-green-900/30 dark:text-green-300 dark:hover:bg-green-900/50'
                        }`}
                      >
                        {bank.isActive ? t('panel.deactivate') : t('panel.activate')}
                      </button>
                      <button
                        onClick={() => handleOpenEditModal(bank)}
                        className="rounded-md border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50"
                      >
                        {t('panel.edit')}
                      </button>
                      <button
                        onClick={() => handleDelete(bank.id)}
                        className="rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 dark:border-red-700 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50"
                      >
                        {t('panel.delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile cards */}
      {banks.length > 0 && (
        <div className="space-y-4 lg:hidden">
          {banks.map((bank) => (
            <div
              key={bank.id}
              className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {bank.logoUrl ? (
                    <img
                      src={`http://localhost:3001${bank.logoUrl}`}
                      alt={bank.name}
                      className="h-10 w-10 shrink-0 rounded object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-slate-200 text-xs font-semibold text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                      {bank.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-900 dark:text-slate-50">
                      {bank.name}
                      {bank.currency === 'USDT' && bank.network && (
                        <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                          ({bank.network})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    bank.isActive
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${bank.isActive ? 'bg-emerald-500' : 'bg-red-500'}`} />
                  {bank.isActive ? t('panel.active') : t('panel.inactive')}
                </span>
              </div>
              <div className="space-y-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{t('panel.accountNumber')}</div>
                  <div className="break-all text-sm font-medium text-slate-900 dark:text-slate-50">{bank.accountNumber}</div>
                </div>
                {bank.accountHolder && (
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{t('panel.accountHolder')}</div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-50">{bank.accountHolder}</div>
                  </div>
                )}
                <div>
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                    {bank.currency || 'USDT'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-slate-200 p-4 dark:border-slate-800">
                <button
                  onClick={() => handleToggleActive(bank)}
                  className={`flex-1 rounded-md border px-3 py-2 text-xs font-semibold transition-colors sm:flex-none ${
                    bank.isActive
                      ? 'border-yellow-300 bg-yellow-50 text-yellow-800 hover:bg-yellow-100 dark:border-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                      : 'border-green-300 bg-green-50 text-green-800 hover:bg-green-100 dark:border-green-700 dark:bg-green-900/30 dark:text-green-300'
                  }`}
                >
                  {bank.isActive ? t('panel.deactivate') : t('panel.activate')}
                </button>
                <button
                  onClick={() => handleOpenEditModal(bank)}
                  className="flex-1 rounded-md border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-900/30 dark:text-blue-300 sm:flex-none"
                >
                  {t('panel.edit')}
                </button>
                <button
                  onClick={() => handleDelete(bank.id)}
                  className="flex-1 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 dark:border-red-700 dark:bg-red-900/30 dark:text-red-300 sm:flex-none"
                >
                  {t('panel.delete')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {banks.length === 0 && (
        <div className="py-12 text-center text-slate-600 dark:text-slate-400">
          {t('panel.noBanksFoundMessage')}
        </div>
      )}

      {/* Add Bank Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              {t('panel.addBank')}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Currency *
                </label>
                <select
                  required
                  value={formData.currency || 'USDT'}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      currency: e.target.value as 'MMK' | 'Baht' | 'USDT',
                      // Reset fields when currency changes
                      name: e.target.value === 'USDT' ? '' : prev.name,
                      accountHolder: e.target.value === 'USDT' ? '' : prev.accountHolder,
                      network: e.target.value !== 'USDT' ? '' : prev.network,
                    }))
                  }
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                >
                  <option value="MMK">MMK (Myanmar Kyat)</option>
                  <option value="Baht">Baht (Thai Baht)</option>
                  <option value="USDT">USDT (Tether)</option>
                </select>
              </div>
              
              {formData.currency === 'USDT' ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Network *
                    </label>
                    <select
                      required
                      value={formData.network || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          network: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    >
                      <option value="">Select Network</option>
                      <option value="TRC20">TRC20 (Tron)</option>
                      <option value="ERC20">ERC20 (Ethereum)</option>
                      <option value="BEP20">BEP20 (Binance Smart Chain)</option>
                      <option value="Polygon">Polygon</option>
                      <option value="Solana">Solana</option>
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      {t('panel.bankNameRequired')}
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, name: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      {t('panel.accountHolderRequired')}
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.accountHolder || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          accountHolder: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    />
                  </div>
                </>
              )}
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.accountNumberRequired')}
                </label>
                <input
                  type="text"
                  required
                  value={formData.accountNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      accountNumber: e.target.value,
                    }))
                  }
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.descriptionOptional')}
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  rows={3}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.logoOptional')}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setLogoFile(file);
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setLogoPreview(reader.result as string);
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="mt-1 block w-full text-sm text-slate-500 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900/30 dark:file:text-blue-300"
                />
                {logoPreview && (
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="mt-2 h-20 w-20 rounded-md border border-slate-300 object-contain dark:border-slate-700"
                  />
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {t('panel.createBank')}
                </button>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 rounded-md bg-slate-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Bank Modal */}
      {isEditModalOpen && editingBank && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              {t('panel.editBank')}
            </h2>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Currency *
                </label>
                <select
                  required
                  value={formData.currency || 'USDT'}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      currency: e.target.value as 'MMK' | 'Baht' | 'USDT',
                      // Reset fields when currency changes
                      name: e.target.value === 'USDT' ? '' : prev.name,
                      accountHolder: e.target.value === 'USDT' ? '' : prev.accountHolder,
                      network: e.target.value !== 'USDT' ? '' : prev.network,
                    }))
                  }
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                >
                  <option value="MMK">MMK (Myanmar Kyat)</option>
                  <option value="Baht">Baht (Thai Baht)</option>
                  <option value="USDT">USDT (Tether)</option>
                </select>
              </div>
              
              {formData.currency === 'USDT' ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Network *
                    </label>
                    <select
                      required
                      value={formData.network || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          network: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    >
                      <option value="">Select Network</option>
                      <option value="TRC20">TRC20 (Tron)</option>
                      <option value="ERC20">ERC20 (Ethereum)</option>
                      <option value="BEP20">BEP20 (Binance Smart Chain)</option>
                      <option value="Polygon">Polygon</option>
                      <option value="Solana">Solana</option>
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      {t('panel.bankNameRequired')}
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, name: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      {t('panel.accountHolderRequired')}
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.accountHolder || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          accountHolder: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                    />
                  </div>
                </>
              )}
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.accountNumberRequired')}
                </label>
                <input
                  type="text"
                  required
                  value={formData.accountNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      accountNumber: e.target.value,
                    }))
                  }
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.descriptionOptional')}
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  rows={3}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.logoOptional')}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setLogoFile(file);
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setLogoPreview(reader.result as string);
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="mt-1 block w-full text-sm text-slate-500 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900/30 dark:file:text-blue-300"
                />
                {logoPreview && (
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="mt-2 h-20 w-20 rounded-md border border-slate-300 object-contain dark:border-slate-700"
                  />
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {t('panel.updateBank')}
                </button>
                <button
                  type="button"
                  onClick={handleCloseEditModal}
                  className="flex-1 rounded-md bg-slate-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
