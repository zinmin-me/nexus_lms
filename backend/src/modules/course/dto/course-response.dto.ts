import { Course, CourseStatus } from '../course.entity';
import { Exclude, Expose, Type } from 'class-transformer';

class InstructorDto {
  @Expose()
  id!: string;

  @Expose()
  email!: string;

  @Expose()
  fullName?: string;
}

class CategoryDto {
  @Expose()
  id!: string;

  @Expose()
  name!: string;

  @Expose()
  slug!: string;
}

export class CourseResponseDto {
  @Expose()
  id!: string;

  @Expose()
  title!: string;

  @Expose()
  slug!: string;

  @Expose()
  description!: string;

  @Expose()
  shortDescription?: string;

  @Expose()
  aiGenerated?: boolean;

  @Expose()
  featured!: boolean;

  @Expose()
  status!: CourseStatus;

  @Expose()
  thumbnailUrl?: string;

  @Expose()
  priceMMK?: number;

  @Expose()
  priceBaht?: number;

  @Expose()
  priceUSDT?: number;

  // Legacy field - kept for backward compatibility
  @Expose()
  price?: number;

  @Expose()
  @Type(() => InstructorDto)
  instructor!: InstructorDto;

  @Expose()
  @Type(() => CategoryDto)
  category?: CategoryDto;

  @Expose()
  studentCount!: number;

  @Expose()
  durationMinutes!: number;

  @Expose()
  rating?: number;

  @Expose()
  reviewCount!: number;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;

  @Exclude()
  instructorId!: string;

  @Exclude()
  categoryId?: string;

  @Exclude()
  deletedAt?: Date;

  @Exclude()
  sections?: unknown;

  @Exclude()
  enrollments?: unknown;

  constructor(partial: Partial<Course>) {
    Object.assign(this, partial);
    if (partial.instructor) {
      this.instructor = {
        id: partial.instructor.id,
        email: partial.instructor.email,
        fullName: partial.instructor.fullName,
      };
    }
    if (partial.category) {
      this.category = {
        id: partial.category.id,
        name: partial.category.name,
        slug: partial.category.slug,
      };
    }
  }
}
