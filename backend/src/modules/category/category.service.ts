import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Category } from './category.entity';

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
  ) {}

  async findAll(): Promise<Category[]> {
    return this.categories.find({
      where: { deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
  }

  async findById(id: string): Promise<Category | null> {
    return this.categories.findOne({ where: { id } });
  }

  async validateCategoryExists(id: string): Promise<void> {
    const category = await this.findById(id);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
  }

  async create(name: string, description?: string): Promise<Category> {
    const slug = this.generateSlug(name);
    const category = this.categories.create({
      name,
      slug,
      description,
      isDeleted: false,
    });
    return this.categories.save(category);
  }

  async update(
    id: string,
    data: { name?: string; description?: string },
  ): Promise<Category> {
    const category = await this.findById(id);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }

    if (data.name && data.name !== category.name) {
      category.name = data.name;
      category.slug = this.generateSlug(data.name);
    }
    if (data.description !== undefined) {
      category.description = data.description;
    }

    return this.categories.save(category);
  }

  async softDelete(id: string): Promise<void> {
    await this.categories.update(id, { isDeleted: true });
    await this.categories.softDelete(id);
  }

  private generateSlug(name: string): string {
    const base = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return base || 'category';
  }
}
