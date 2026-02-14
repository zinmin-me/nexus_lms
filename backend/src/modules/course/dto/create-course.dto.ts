import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsNumber,
  IsBoolean,
  Min,
  Max,
  MaxLength,
  IsEnum,
} from 'class-validator';
import { CourseStatus } from '../course.entity';

export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50000) // Increased for AI-generated rich text content
  description!: string; // Rich text content

  @IsString()
  @IsOptional()
  @MaxLength(500)
  shortDescription?: string;

  @IsBoolean()
  @IsOptional()
  aiGenerated?: boolean; // Flag to mark AI-generated content

  @IsBoolean()
  @IsOptional()
  featured?: boolean;

  @IsEnum(CourseStatus)
  @IsOptional()
  status?: CourseStatus;

  @IsString()
  @IsOptional()
  thumbnailUrl?: string;

  @IsNumber()
  @IsOptional()
  @Min(0)
  priceMMK?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  priceBaht?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  priceUSDT?: number;

  // Legacy field - kept for backward compatibility
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(99999.99)
  price?: number;

  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @IsNumber()
  @IsOptional()
  @Min(0)
  durationMinutes?: number;

  @IsUUID()
  @IsOptional()
  instructorId?: string; // For admins to assign instructor
}
