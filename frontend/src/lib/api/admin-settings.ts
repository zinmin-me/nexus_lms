import { get, put, post } from './client';

export type SettingsMap = Record<string, any>;

export const adminSettingsApi = {
  getAll: (): Promise<Record<string, SettingsMap>> => {
    return get<Record<string, SettingsMap>>('/admin/settings');
  },

  getCategory: (category: string): Promise<SettingsMap> => {
    return get<SettingsMap>(`/admin/settings/${category}`);
  },

  getCategoryPublic: (category: string): Promise<SettingsMap> => {
    return get<SettingsMap>(`/admin/settings/public/${category}`);
  },

  update: (key: string, value: any) => {
    return put<{ key: string; oldValue: any; newValue: any }, { value: any }>(
      `/admin/settings/${key}`,
      { value },
    );
  },

  bulkUpdate: (changes: Array<{ key: string; value: any }>) => {
    return post('/admin/settings/bulk-update', { changes });
  },
};

