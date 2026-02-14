import { get, post, patch, del } from './client';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: string;
  isDeleted: boolean;
}

export interface CreateCategoryDto {
  name: string;
  description?: string;
}

export interface UpdateCategoryDto {
  name?: string;
  description?: string;
}

export const categoriesApi = {
  getAll: (): Promise<Category[]> => {
    return get<Category[]>('/categories');
  },

  create: (dto: CreateCategoryDto): Promise<Category> => {
    return post<Category, CreateCategoryDto>('/categories', dto);
  },

  update: (id: string, dto: UpdateCategoryDto): Promise<Category> => {
    return patch<Category, UpdateCategoryDto>(`/categories/${id}`, dto);
  },

  remove: (id: string): Promise<void> => {
    return del<void>(`/categories/${id}`);
  },
};

