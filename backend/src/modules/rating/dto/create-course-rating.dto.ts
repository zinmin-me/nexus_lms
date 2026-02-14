import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCourseRatingDto {
  @IsNumber()
  @Min(1)
  @Max(5)
  rating!: number; // 1 to 5 (supports half-stars: 1.0, 1.5, 2.0, etc.)

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewText?: string;

  // Optional category ratings
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  contentQuality?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  clarity?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  practicalValue?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  overallSatisfaction?: number;
}
