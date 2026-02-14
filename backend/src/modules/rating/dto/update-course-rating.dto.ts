import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateCourseRatingDto {
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewText?: string;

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
