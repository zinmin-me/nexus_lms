import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Request body for POST /ai/ask (Student Q&A).
 */
export class AskQuestionDto {
  @IsUUID()
  @IsNotEmpty()
  courseId!: string;

  @IsUUID()
  @IsNotEmpty()
  lessonId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  message!: string;

  /** Optional: existing session ID to continue conversation. */
  @IsOptional()
  @IsUUID()
  sessionId?: string;
}
