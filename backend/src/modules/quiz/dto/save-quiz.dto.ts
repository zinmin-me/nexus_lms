import { IsUUID, IsString, IsArray, ValidateNested, IsOptional, IsEnum, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { QuizQuestionType } from '../quiz-question.entity';

export class SaveQuizOptionDto {
  @IsString()
  optionText!: string;

  @IsOptional()
  isCorrect?: boolean;

  @Min(0)
  @IsOptional()
  order?: number;
}

export class SaveQuizQuestionDto {
  @IsEnum(QuizQuestionType)
  type!: QuizQuestionType;

  @IsString()
  questionText!: string;

  @IsString()
  correctAnswer!: string;

  @Min(0)
  @IsOptional()
  order?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaveQuizOptionDto)
  options?: SaveQuizOptionDto[];
}

export class SaveQuizDto {
  @IsUUID()
  courseId!: string;

  @IsOptional()
  @IsUUID()
  lessonId?: string; // Omit for course-level quiz

  @IsString()
  title!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaveQuizQuestionDto)
  questions!: SaveQuizQuestionDto[];
}
