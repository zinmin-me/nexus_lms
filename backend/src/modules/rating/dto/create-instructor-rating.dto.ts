import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateInstructorRatingDto {
  @IsNumber()
  @Min(1)
  @Max(5)
  rating!: number; // 1 to 5

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewText?: string;

  // Optional category ratings
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  teachingClarity?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  communication?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  knowledge?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  supportiveness?: number;
}
