'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usersApi, type AdminUser } from '@/lib/api/users';
import { UserRole } from '@/lib/types/auth';

export default function AdminUsersPage() {
  const { t } = useTranslation();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [reasonModalUser, setReasonModalUser] = useState<AdminUser | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>(UserRole.STUDENT);
  const [newIsActive, setNewIsActive] = useState(true);
  const [newReason, setNewReason] = useState('');

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const data = await usersApi.getAll();
        setUsers(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('panel.failedToLoadSettings'));
      } finally {
        setLoading(false);
      }
    };

    void fetchUsers();
  }, []);

  const handleRoleChange = async (id: string, role: AdminUser['role']) => {
    try {
      setUpdatingId(id);
      const updated = await usersApi.updateRole(id, role);
      setUsers((prev) =>
        prev.map((u) => (u.id === id ? { ...u, role: updated.role } : u)),
      );
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleActive = (user: AdminUser) => {
    // If activating, do it immediately without modal
    if (!user.isActive) {
      void performStatusUpdate(user, true);
      return;
    }
    // If deactivating, open modern modal to collect reason
    setReasonModalUser(user);
    setReasonText('');
  };

  const performStatusUpdate = async (user: AdminUser, isActive: boolean, reason?: string) => {
    try {
      setUpdatingId(user.id);
      const updated = await usersApi.updateStatus(user.id, isActive, reason);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === user.id
            ? {
                ...u,
                isActive: updated.isActive,
                deactivationReason: updated.deactivationReason,
              }
            : u,
        ),
      );
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDeactivation = async () => {
    if (!reasonModalUser) return;
    const trimmed = reasonText.trim();
    if (!trimmed) {
      return;
    }
    await performStatusUpdate(reasonModalUser, false, trimmed);
    setReasonModalUser(null);
    setReasonText('');
  };

  const handleCancelDeactivation = () => {
    setReasonModalUser(null);
    setReasonText('');
  };

  const resetAddForm = () => {
    setNewEmail('');
    setNewPassword('');
    setNewFullName('');
    setNewRole(UserRole.STUDENT);
    setNewIsActive(true);
    setNewReason('');
  };

  const handleCreateUser = async () => {
    if (!newEmail.trim() || !newPassword.trim()) return;
    if (!newIsActive && !newReason.trim()) return;

    try {
      setUpdatingId('new');
      const created = await usersApi.create({
        email: newEmail.trim(),
        password: newPassword,
        fullName: newFullName.trim() || undefined,
        role: newRole,
        isActive: newIsActive,
        reason: newIsActive ? undefined : newReason.trim(),
      });
      setUsers((prev) => [created, ...prev]);
      setIsAddModalOpen(false);
      resetAddForm();
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  const openEditModal = (user: AdminUser) => {
    setEditingUser(user);
    setEditEmail(user.email);
    setEditFullName(user.fullName || '');
    setEditPassword('');
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditingUser(null);
    setEditEmail('');
    setEditFullName('');
    setEditPassword('');
  };

  const handleUpdateUser = async () => {
    if (!editingUser || !editEmail.trim()) return;

    try {
      setUpdatingId(editingUser.id);
      const updateData: {
        email: string;
        fullName?: string;
        password?: string;
      } = {
        email: editEmail.trim(),
        fullName: editFullName.trim() || undefined,
      };
      // Only include password if it's been entered
      if (editPassword.trim()) {
        updateData.password = editPassword.trim();
      }
      const updated = await usersApi.update(editingUser.id, updateData);
      setUsers((prev) =>
        prev.map((u) => (u.id === editingUser.id ? updated : u)),
      );
      closeEditModal();
    } catch {
      // Silently fail; in real app, surface toast notification
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
            {t('panel.usersManagement')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 sm:mt-2 sm:text-base dark:text-slate-400">
            {t('panel.usersManagementDesc')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 sm:w-auto"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14" /><path d="M5 12h14" /></svg>
          {t('panel.addUser')}
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('panel.loadingUsers')}</p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/50 dark:bg-red-900/20">
          <p className="text-sm text-red-600 dark:text-red-400">{t('common.error')}: {error}</p>
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('panel.noUsersFound')}</p>
        </div>
      ) : (
        <>
          {/* ── Desktop table (hidden on mobile) ── */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:block dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60">
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('panel.email')}
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('panel.name')}
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('panel.role')}
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('panel.status')}
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('panel.reason')}
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('panel.createdAt')}
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('panel.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((user) => (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm font-medium text-slate-900 dark:text-slate-50">
                        {user.email}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-300">
                        {user.fullName || '—'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                        <select
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          value={user.role}
                          onChange={(e) =>
                            handleRoleChange(user.id, e.target.value as AdminUser['role'])
                          }
                          disabled={updatingId === user.id}
                        >
                          <option value={UserRole.ADMIN}>{t('sidebar.roleAdmin')}</option>
                          <option value={UserRole.INSTRUCTOR}>{t('sidebar.roleInstructor')}</option>
                          <option value={UserRole.STUDENT}>{t('sidebar.roleStudent')}</option>
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            user.isActive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          <span className={`inline-block h-1.5 w-1.5 rounded-full ${user.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                          {user.isActive ? t('panel.active') : t('panel.inactive')}
                        </span>
                      </td>
                      <td className="max-w-[200px] truncate px-5 py-3.5 text-sm text-slate-600 dark:text-slate-300" title={user.deactivationReason || ''}>
                        {user.deactivationReason || '—'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-300">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right text-sm">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(user)}
                            disabled={updatingId === user.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /></svg>
                            {t('panel.edit')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(user)}
                            disabled={updatingId === user.id}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                              user.isActive
                                ? 'border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40'
                                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-400 dark:hover:bg-emerald-900/40'
                            }`}
                          >
                            {user.isActive ? t('panel.deactivate') : t('panel.activate')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ── Mobile / Tablet card list (hidden on lg+) ── */}
          <div className="space-y-3 lg:hidden">
            {users.map((user) => (
              <div
                key={user.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Header: email + status badge */}
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {user.email}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {user.fullName || '—'}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      user.isActive
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <span className={`inline-block h-1.5 w-1.5 rounded-full ${user.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                    {user.isActive ? t('panel.active') : t('panel.inactive')}
                  </span>
                </div>

                {/* Details grid */}
                <div className="mb-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      {t('panel.role')}
                    </p>
                    <select
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      value={user.role}
                      onChange={(e) =>
                        handleRoleChange(user.id, e.target.value as AdminUser['role'])
                      }
                      disabled={updatingId === user.id}
                    >
                      <option value={UserRole.ADMIN}>{t('sidebar.roleAdmin')}</option>
                      <option value={UserRole.INSTRUCTOR}>{t('sidebar.roleInstructor')}</option>
                      <option value={UserRole.STUDENT}>{t('sidebar.roleStudent')}</option>
                    </select>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      {t('panel.createdAt')}
                    </p>
                    <p className="mt-1 py-1.5 text-slate-700 dark:text-slate-300">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  {user.deactivationReason && (
                    <div className="col-span-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        {t('panel.reason')}
                      </p>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">
                        {user.deactivationReason}
                      </p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openEditModal(user)}
                    disabled={updatingId === user.id}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /></svg>
                    {t('panel.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(user)}
                    disabled={updatingId === user.id}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                      user.isActive
                        ? 'border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40'
                        : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-400 dark:hover:bg-emerald-900/40'
                    }`}
                  >
                    {user.isActive ? t('panel.deactivate') : t('panel.activate')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Deactivation Reason Modal */}
      {reasonModalUser && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              Deactivate User
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Please provide a reason for deactivating{' '}
              <span className="font-medium">{reasonModalUser.email}</span>.
            </p>
            <textarea
              className="mb-4 h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              placeholder="Enter deactivation reason..."
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelDeactivation}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeactivation}
                disabled={!reasonText.trim() || updatingId === reasonModalUser.id}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                Confirm Deactivate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              {t('panel.addNewUser')}
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              {t('panel.createNewAccount')}
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.email')}
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder="user@example.com"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.password')}
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder={t('panel.minimum6Characters')}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.fullNameOptional')}
                </label>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder="John Doe"
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    {t('panel.role')}
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  >
                    <option value={UserRole.ADMIN}>{t('sidebar.roleAdmin')}</option>
                    <option value={UserRole.INSTRUCTOR}>{t('sidebar.roleInstructor')}</option>
                    <option value={UserRole.STUDENT}>{t('sidebar.roleStudent')}</option>
                  </select>
                </div>
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    {t('panel.status')}
                  </label>
                  <select
                    value={newIsActive ? 'active' : 'inactive'}
                    onChange={(e) => setNewIsActive(e.target.value === 'active')}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  >
                    <option value="active">{t('panel.active')}</option>
                    <option value="inactive">{t('panel.inactive')}</option>
                  </select>
                </div>
              </div>
              {!newIsActive && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    {t('panel.deactivationReason')}
                  </label>
                  <textarea
                    value={newReason}
                    onChange={(e) => setNewReason(e.target.value)}
                    className="h-20 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                    placeholder={t('panel.explainInactive')}
                  />
                </div>
              )}
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsAddModalOpen(false);
                  resetAddForm();
                }}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleCreateUser}
                disabled={
                  !newEmail.trim() ||
                  !newPassword.trim() ||
                  (!newIsActive && !newReason.trim()) ||
                  updatingId === 'new'
                }
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {t('panel.createUser')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {isEditModalOpen && editingUser && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
              {t('panel.editUser')}
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              {t('panel.updateUserInfo')}{' '}
              <span className="font-medium">{editingUser.email}</span>.
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.email')}
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder="user@example.com"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.fullNameOptional')}
                </label>
                <input
                  type="text"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('panel.changePassword')}
                </label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  placeholder="Enter new password"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeEditModal}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleUpdateUser}
                disabled={
                  !editEmail.trim() ||
                  updatingId === editingUser.id
                }
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {t('panel.updateUser')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

