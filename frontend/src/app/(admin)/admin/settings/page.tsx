'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminSettingsApi, type SettingsMap } from '@/lib/api/admin-settings';
import { uploadCourseImage } from '@/lib/api/courses';
import { clearPlatformSettingsCache, getLogoUrl } from '@/hooks/use-platform-settings';
import { toast } from 'sonner';

const CATEGORIES = [
  'platform',
  'payment',
  'commission',
  'ai',
] as const;

type Category = (typeof CATEGORIES)[number];

export default function AdminSettingsPage() {
  const { t } = useTranslation();
  const [activeCategory, setActiveCategory] = useState<Category>('platform');
  const [values, setValues] = useState<SettingsMap>({});
  const [loading, setLoading] = useState(true);
  const [initialValues, setInitialValues] = useState<SettingsMap>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);

  useEffect(() => {
    void loadCategory(activeCategory);
  }, [activeCategory]);

  const loadCategory = async (category: Category) => {
    try {
      setLoading(true);
      const data = await adminSettingsApi.getCategory(category);
      setValues(data);
      setInitialValues(data);
      setDirty(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('panel.failedToLoadSettings'),
      );
    } finally {
      setLoading(false);
    }
  };

  const setFieldValue = (key: string, value: any) => {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      // Mark as dirty if any key differs from initial
      const changed = Object.keys(next).some(
        (k) => next[k] !== initialValues[k],
      );
      setDirty(changed);
      return next;
    });
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const changes = Object.keys(values).map((key) => ({
        key,
        value: values[key],
      }));
      const res = await adminSettingsApi.bulkUpdate(changes);
      const newValues: SettingsMap = {};
      for (const item of res as any[]) {
        newValues[item.key] = item.newValue;
      }
      setInitialValues(newValues);
      setValues(newValues);
      setDirty(false);
      // Clear platform settings cache so sidebars update
      if (activeCategory === 'platform') {
        clearPlatformSettingsCache();
      }
      toast.success(t('panel.settingsSaved'));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('panel.failedToSaveSettings'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = (key: string, value: any) => {
    setFieldValue(key, value);
  };

  const handleLogoUpload = async (file: File) => {
    try {
      setLogoUploading(true);
      const uploaded = await uploadCourseImage(file);
      handleUpdate('platform.logoUrl', uploaded.url);
      toast.success(t('panel.logoUploaded'));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('panel.failedToUploadLogo'),
      );
    } finally {
      setLogoUploading(false);
    }
  };

  const renderPlatform = () => (
    <div className="space-y-6">
      {/* Platform name */}
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('panel.platformName')}
        </label>
        <input
          type="text"
          value={values['platform.name'] ?? ''}
          onChange={(e) => handleUpdate('platform.name', e.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
        />
      </div>

      {/* Logo & branding */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('panel.logo')}
          </label>
          <input
            type="file"
            accept="image/*"
            disabled={logoUploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleLogoUpload(file);
              }
            }}
            className="mt-1 block w-full text-sm text-slate-500 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed dark:file:bg-blue-900/30 dark:file:text-blue-300"
          />
          {logoUploading && (
            <p className="mt-1 text-xs text-slate-500">{t('panel.uploading')}</p>
          )}
          {values['platform.logoUrl'] && !logoUploading && (
            <div className="mt-2">
              <img
                src={getLogoUrl(values['platform.logoUrl'] as string) || ''}
                alt={t('panel.platformLogo')}
                className="h-20 rounded-md border border-slate-300 object-contain dark:border-slate-700"
              />
            </div>
          )}
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('panel.brandPrimaryColor')}
          </label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={values['platform.brandPrimaryColor'] ?? '#0f172a'}
              onChange={(e) =>
                handleUpdate('platform.brandPrimaryColor', e.target.value)
              }
              className="h-10 w-10 rounded-md border border-slate-300 bg-transparent p-1 dark:border-slate-700"
            />
            <input
              type="text"
              value={values['platform.brandPrimaryColor'] ?? '#0f172a'}
              onChange={(e) =>
                handleUpdate('platform.brandPrimaryColor', e.target.value)
              }
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            />
          </div>
        </div>
      </div>

      {/* Language & timezone */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('panel.defaultLanguage')}
          </label>
          <select
            value={values['platform.language'] ?? 'en'}
            onChange={(e) => handleUpdate('platform.language', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          >
            <option value="en">{t('panel.languageEnglish')}</option>
            <option value="my">{t('panel.languageBurmese')}</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('panel.timezone')}
          </label>
          <input
            type="text"
            placeholder="e.g. Asia/Yangon"
            value={values['platform.timezone'] ?? 'Asia/Yangon'}
            onChange={(e) => handleUpdate('platform.timezone', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          />
        </div>
      </div>

      {/* Maintenance & environment */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('panel.maintenanceMode')}
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={!!values['platform.maintenanceMode']}
              onChange={(e) =>
                handleUpdate('platform.maintenanceMode', e.target.checked)
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900"
            />
            <span>{t('panel.enableMaintenanceMode')}</span>
          </label>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('panel.environment')}
          </label>
          <select
            value={values['platform.environment'] ?? 'prod'}
            onChange={(e) =>
              handleUpdate('platform.environment', e.target.value)
            }
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          >
            <option value="prod">{t('panel.environmentProduction')}</option>
            <option value="staging">{t('panel.environmentStaging')}</option>
          </select>
        </div>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('panel.googleOAuth')}
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={!!values['platform.googleOAuthEnabled']}
            onChange={(e) =>
              handleUpdate('platform.googleOAuthEnabled', e.target.checked)
            }
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900"
          />
          <span>{t('panel.enableGoogleOAuth')}</span>
        </label>
      </div>
    </div>
  );

  const renderPayment = () => (
    <div className="space-y-6">
      <div>
        <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-50">
          {t('panel.currencySettings')}
        </h3>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('panel.defaultCurrency')}
            </label>
            <select
              value={values['payment.currency.default'] ?? 'MMK'}
              onChange={(e) =>
                handleUpdate('payment.currency.default', e.target.value)
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            >
              <option value="MMK">MMK (Myanmar Kyat)</option>
              <option value="THB">THB (Thai Baht)</option>
              <option value="USDT">USDT (Tether)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('panel.decimalPrecision')}
            </label>
            <input
              type="number"
              min={0}
              max={6}
              value={values['payment.currency.decimalPrecision'] ?? 2}
              onChange={(e) =>
                handleUpdate(
                  'payment.currency.decimalPrecision',
                  Number(e.target.value || 0),
                )
              }
              className="w-32 rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('panel.decimalPrecisionHelp')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderAi = () => (
    <div className="space-y-6">
      <div>
        <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-50">
          {t('panel.aiAssistant')}
        </h3>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('panel.aiGeminiApiKey')}
            </label>
            <input
              type="password"
              autoComplete="off"
              placeholder={t('panel.aiGeminiApiKeyPlaceholder')}
              value={values['ai.geminiApiKey'] ?? ''}
              onChange={(e) => handleUpdate('ai.geminiApiKey', e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('panel.aiGeminiApiKeyHelp')}
            </p>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('panel.aiCourseCreationLimitPerInstructor')}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={values['ai.courseCreationLimitPerInstructor'] ?? 3}
              onChange={(e) =>
                handleUpdate(
                  'ai.courseCreationLimitPerInstructor',
                  Number(e.target.value) >= 0 ? Number(e.target.value) : 0,
                )
              }
              className="w-32 rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('panel.aiCourseCreationLimitHelp')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderCommission = () => (
    <div className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('panel.defaultPlatformCommission')}
        </label>
        <input
          type="number"
          min={0}
          max={100}
          step={0.1}
          value={values['commission.platform.defaultPercent'] ?? 30}
          onChange={(e) =>
            handleUpdate(
              'commission.platform.defaultPercent',
              Number(e.target.value || 0),
            )
          }
          className="w-32 rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('panel.allowPerInstructorOverride')}
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={!!values['commission.platform.allowOverride']}
            onChange={(e) =>
              handleUpdate(
                'commission.platform.allowOverride',
                e.target.checked,
              )
            }
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900"
          />
          <span>{t('panel.allowCustomCommission')}</span>
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('panel.earningsHoldPeriod')}
          </label>
          <input
            type="number"
            min={0}
            value={values['commission.earnings.holdDays'] ?? 7}
            onChange={(e) =>
              handleUpdate(
                'commission.earnings.holdDays',
                Number(e.target.value || 0),
              )
            }
            className="w-32 rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('panel.minimumPayoutAmount')}
          </label>
          <input
            type="number"
            min={0}
            value={values['commission.payout.minAmount'] ?? 50}
            onChange={(e) =>
              handleUpdate(
                'commission.payout.minAmount',
                Number(e.target.value || 0),
              )
            }
            className="w-32 rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
          />
        </div>
      </div>
    </div>
  );

  const renderContent = () => {
    if (loading) {
      return (
        <p className="text-slate-600 dark:text-slate-400">{t('panel.loadingSettings')}</p>
      );
    }

    switch (activeCategory) {
      case 'platform':
        return renderPlatform();
      case 'payment':
        return renderPayment();
      case 'commission':
        return renderCommission();
      case 'ai':
        return renderAi();
      default:
        return (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t('panel.settingsNotImplemented')}
          </p>
        );
    }
  };

  return (
    <div>
      <div className="mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
            {t('panel.settings')}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 sm:text-base">
            {t('panel.configureSettings')}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 md:flex-row">
        {/* Category tabs (horizontal on mobile, vertical sidebar on md+) */}
        <div className="flex gap-2 overflow-x-auto pb-2 md:w-48 md:flex-col md:gap-1 md:overflow-x-visible md:pb-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm font-medium ${
                activeCategory === cat
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat === 'platform' ? t('panel.categoryPlatform') :
               cat === 'payment' ? t('panel.categoryPayment') :
               cat === 'commission' ? t('panel.categoryCommission') :
               t('panel.categoryAi')}
            </button>
          ))}
        </div>

        {/* Settings panel */}
        <div className="flex-1 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              {activeCategory === 'platform' ? t('panel.categoryPlatform') :
               activeCategory === 'payment' ? t('panel.categoryPayment') :
               activeCategory === 'commission' ? t('panel.categoryCommission') :
               t('panel.categoryAi')}{' '}
              {t('panel.settings')}
            </h2>
            <button
              type="button"
              onClick={handleSave}
              disabled={!dirty || saving}
              className="w-full shrink-0 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving ? t('panel.saving') : t('common.save')}
            </button>
          </div>
          {renderContent()}
        </div>
      </div>
    </div>
  );
}

