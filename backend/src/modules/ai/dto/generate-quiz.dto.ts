import { IsUUID, IsInt, Min, Max, IsIn, IsArray, IsOptional } from 'class-validator';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export const QUIZ_QUESTION_TYPES = ['mcq', 'true_false', 'short_answer'] as const;
export type QuizQuestionTypeDto = (typeof QUIZ_QUESTION_TYPES)[number];

export class GenerateQuizDto {
  @IsUUID()
  courseId!: string;

  @IsInt()
  @Min(1)
  @Max(20)
  questionCount!: number;

  @IsIn(['easy', 'medium', 'hard'])
  difficulty!: QuizDifficulty;

  @IsOptional()
  @IsArray()
  @IsIn(['mcq', 'true_false', 'short_answer'], { each: true })
  questionTypes?: QuizQuestionTypeDto[];
}
