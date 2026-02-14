import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsNotEmpty, IsOptional } from 'class-validator';
import { CategoryService } from './category.service';
import { Category } from './category.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

class CreateCategoryDto {
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  description?: string;
}

class UpdateCategoryDto {
  @IsOptional()
  name?: string;

  @IsOptional()
  description?: string;
}

class CategoryResponseDto {
  id!: string;
  name!: string;
  slug!: string;
  description?: string;
  createdAt!: Date;
  isDeleted!: boolean;

  static fromEntity(category: Category): CategoryResponseDto {
    const dto = new CategoryResponseDto();
    dto.id = category.id;
    dto.name = category.name;
    dto.slug = category.slug;
    dto.description = category.description;
    dto.createdAt = category.createdAt;
    dto.isDeleted = category.isDeleted;
    return dto;
  }
}

@Controller('categories')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CategoryController {
  constructor(private readonly categories: CategoryService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  async findAll(): Promise<CategoryResponseDto[]> {
    const all = await this.categories.findAll();
    return all.map((c) => CategoryResponseDto.fromEntity(c));
  }

  @Post()
  @Roles(UserRole.ADMIN)
  async create(@Body() body: CreateCategoryDto): Promise<CategoryResponseDto> {
    const created = await this.categories.create(body.name, body.description);
    return CategoryResponseDto.fromEntity(created);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id') id: string,
    @Body() body: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    const updated = await this.categories.update(id, body);
    return CategoryResponseDto.fromEntity(updated);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async remove(@Param('id') id: string): Promise<void> {
    await this.categories.softDelete(id);
  }
}
