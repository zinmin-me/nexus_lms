import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateInstructorRatingDto {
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
