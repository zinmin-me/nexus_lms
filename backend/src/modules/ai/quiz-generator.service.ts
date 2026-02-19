import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Lesson } from '../lesson/lesson.entity';
import { Course } from '../course/course.entity';
import { SettingsService } from '../admin/settings.service';
import { GenerateQuizDto, QuizDifficulty } from './dto/generate-quiz.dto';

/** Strip HTML tags to plain text for AI context. */
function stripHtml(html: string): string {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface GeneratedQuizOption {
  optionText: string;
  isCorrect: boolean;
}

export interface GeneratedQuizQuestion {
  type: 'mcq' | 'true_false' | 'short_answer';
  questionText: string;
  correctAnswer: string;
  options?: GeneratedQuizOption[]; // Required for mcq and true_false
}

export interface GeneratedQuizResponse {
  title: string;
  questions: GeneratedQuizQuestion[];
}

/**
 * AI Quiz Generator: generates quiz questions from lesson content using Gemini Pro.
 * - Questions MUST be derived only from provided lesson content (no hallucination).
 * - Difficulty and question types are enforced via prompt.
 */
@Injectable()
export class QuizGeneratorService {
  private readonly modelName =
    process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  private readonly fallbackModels = ['gemini-2.5-flash', 'gemini-pro'];

  constructor(
    private readonly configService: ConfigService,
    private readonly settingsService: SettingsService,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
  ) {}

  private async getApiKey(): Promise<string> {
    try {
      const fromSettings = await this.settingsService.get('ai.geminiApiKey');
      if (fromSettings && String(fromSettings).trim()) {
        return String(fromSettings).trim();
      }
    } catch {
      // ignore
    }
    return (
      this.configService.get<string>('GEMINI_API_KEY') ||
      process.env.GEMINI_API_KEY ||
      ''
    );
  }

  /**
   * Verify instructor owns the course.
   */
  async verifyInstructorOwnershipForCourse(
    instructorId: string,
    courseId: string,
  ): Promise<Course> {
    const course = await this.courses.findOne({
      where: { id: courseId },
    });
    if (!course) {
      throw new NotFoundException(`Course ${courseId} not found`);
    }
    if (course.instructorId !== instructorId) {
      throw new ForbiddenException(
        'You do not have permission to generate a quiz for this course',
      );
    }
    return course;
  }

  /**
   * Fetch all lessons in the course that have learning content (title + description or content).
   * Only includes lessons with actual text/learning content, not empty or video-only without description.
   */
  async getLessonsWithContent(courseId: string): Promise<Lesson[]> {
    const lessons = await this.lessons
      .createQueryBuilder('lesson')
      .innerJoin('lesson.section', 'section')
      .where('section.courseId = :courseId', { courseId })
      .orderBy('section.order', 'ASC')
      .addOrderBy('lesson.order', 'ASC')
      .getMany();
    return lessons.filter(
      (l) =>
        l.title?.trim() &&
        ((l.description?.trim()?.length ?? 0) > 0 || (l.content?.trim()?.length ?? 0) > 0),
    );
  }

  /**
   * Build single lesson content string for the prompt (title, description, content - no HTML).
   */
  private buildLessonContent(lesson: Lesson): string {
    const parts: string[] = [];
    parts.push(`Title: ${lesson.title}`);
    if (lesson.description?.trim()) {
      parts.push(`Description: ${lesson.description.trim()}`);
    }
    if (lesson.content?.trim()) {
      parts.push(`Content:\n${stripHtml(lesson.content)}`);
    }
    return parts.join('\n\n');
  }

  /**
   * Build combined course content from multiple lessons (only those with learning content).
   */
  private buildCourseContent(lessons: Lesson[]): string {
    return lessons
      .map((lesson, i) => `--- Lesson ${i + 1} ---\n${this.buildLessonContent(lesson)}`)
      .join('\n\n');
  }

  /**
   * Build the system + user prompt for quiz generation.
   * Rules: only from course content (all lessons with learning content), no invented topics.
   */
  private buildQuizPrompt(
    courseContent: string,
    dto: GenerateQuizDto,
  ): string {
    const types = dto.questionTypes?.length
      ? dto.questionTypes.join(', ')
      : 'mcq, true_false, short_answer';
    const difficultyRules: Record<QuizDifficulty, string> = {
      easy: 'Easy: recall and basic understanding. Simple wording.',
      medium: 'Medium: application and comprehension. Moderate complexity.',
      hard: 'Hard: analysis and deeper understanding. Challenging but fair.',
    };
    const difficultyRule = difficultyRules[dto.difficulty];

    return `You are a quiz generator for a Learning Management System. Generate quiz questions ONLY from the following COURSE content (multiple lessons). Do NOT invent topics or facts that are not explicitly in the content.

COURSE CONTENT (lessons with learning content):
---
${courseContent}
---

Requirements:
- Number of questions: ${dto.questionCount}
- Difficulty: ${dto.difficulty}. ${difficultyRule}
- Question types to use (mix from these): ${types}

Question type rules:
1. MCQ (multiple_choice): Exactly 4 options, exactly 1 correct. Include "options" array with { "optionText": "...", "isCorrect": true/false }. Set correctAnswer to the exact text of the correct option.
2. true_false: Two options "True" and "False". correctAnswer is "True" or "False". Include options array with both.
3. short_answer: No options. correctAnswer is the expected short answer (used for grading reference; student will type freely).

Output valid JSON only (no markdown, no code fence), in this exact shape:
{
  "title": "Quiz: [Lesson Title]",
  "questions": [
    {
      "type": "mcq" | "true_false" | "short_answer",
      "questionText": "Clear, unambiguous question?",
      "correctAnswer": "exact correct answer text",
      "options": [ { "optionText": "A", "isCorrect": false }, { "optionText": "B", "isCorrect": true } ]
    }
  ]
}

- For true_false and mcq you MUST include the "options" array. For short_answer omit "options".
- Questions must be clear and unambiguous.
- Generate ONLY from the course content above (all lessons). Do not add external knowledge.
- Title should be like "Quiz: [Course Name]" since this is a course-wide quiz.`;
  }

  /**
   * Parse and validate AI response into GeneratedQuizResponse.
   */
  private parseQuizResponse(text: string): GeneratedQuizResponse {
    let cleaned = text.trim();
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/g, '');
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleaned = jsonMatch[0];
    }
    try {
      const parsed = JSON.parse(cleaned) as GeneratedQuizResponse;
      if (!parsed.title || !Array.isArray(parsed.questions)) {
        throw new Error('Missing title or questions array');
      }
      for (let i = 0; i < parsed.questions.length; i++) {
        const q = parsed.questions[i];
        if (!q.type || !q.questionText || q.correctAnswer === undefined) {
          throw new Error(`Question ${i + 1}: missing type, questionText, or correctAnswer`);
        }
        if (!['mcq', 'true_false', 'short_answer'].includes(q.type)) {
          throw new Error(`Question ${i + 1}: invalid type ${q.type}`);
        }
        if ((q.type === 'mcq' || q.type === 'true_false') && (!Array.isArray(q.options) || q.options.length === 0)) {
          throw new Error(`Question ${i + 1}: mcq/true_false must have options`);
        }
        if (q.type === 'mcq' && q.options && q.options.length !== 4) {
          throw new Error(`Question ${i + 1}: mcq must have exactly 4 options`);
        }
      }
      return parsed;
    } catch (err) {
      throw new BadRequestException(
        `Invalid AI quiz response: ${err instanceof Error ? err.message : 'Parse error'}. Please try again.`,
      );
    }
  }

  /**
   * Generate quiz for the whole course using Gemini Pro.
   * Uses only lessons that include learning content (title + description or content).
   */
  async generateQuiz(
    instructorId: string,
    dto: GenerateQuizDto,
  ): Promise<GeneratedQuizResponse> {
    const course = await this.verifyInstructorOwnershipForCourse(
      instructorId,
      dto.courseId,
    );
    const lessonsWithContent = await this.getLessonsWithContent(dto.courseId);
    if (lessonsWithContent.length === 0) {
      throw new BadRequestException(
        'No lessons with learning content found in this course. Add lessons that have title and description or content.',
      );
    }

    const courseContent = this.buildCourseContent(lessonsWithContent);
    if (!courseContent.trim()) {
      throw new BadRequestException(
        'Course has no content to generate questions from. Add title, description, or content to lessons.',
      );
    }

    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new InternalServerErrorException(
        'AI service not configured. Set Gemini API key in Admin Settings or GEMINI_API_KEY.',
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const prompt = this.buildQuizPrompt(courseContent, dto);

    let lastError: Error | null = null;
    const modelsToTry = [this.modelName, ...this.fallbackModels.filter((m) => m !== this.modelName)];

    for (const modelName of modelsToTry) {
      try {
        const model = genAI.getGenerativeModel(
          { model: modelName },
          {
            baseUrl:
              this.configService.get<string>('GEMINI_API_BASE_URL') ||
              process.env.GEMINI_API_BASE_URL,
          },
        );
        const result = await model.generateContent(prompt);
        const response = result.response;
        const text = response.text();
        if (!text?.trim()) {
          throw new Error('Empty AI response');
        }
        return this.parseQuizResponse(text);
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (err instanceof BadRequestException) {
          throw err;
        }
        continue;
      }
    }

    throw new InternalServerErrorException(
      `Quiz generation failed: ${lastError?.message || 'Unknown error'}. Try again.`,
    );
  }
}
