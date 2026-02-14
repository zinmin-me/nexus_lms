import { IsUUID, IsObject } from 'class-validator';

/** answers: { questionId: selectedAnswerOrText } */
export class SubmitQuizDto {
  @IsUUID()
  quizId!: string;

  @IsObject()
  answers!: Record<string, string>;
}
