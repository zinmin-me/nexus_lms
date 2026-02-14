import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In } from 'typeorm';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Lesson } from '../lesson/lesson.entity';
import { Section } from '../section/section.entity';
import { Course } from '../course/course.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { StudentNote } from '../student/student-note.entity';
import { ChatSession } from '../chat/chat-session.entity';
import { ChatMessage, ChatMessageRole } from '../chat/chat-message.entity';
import { SettingsService } from '../admin/settings.service';
import { AskQuestionDto } from './dto/ask-question.dto';

/** Strip HTML tags to plain text for AI context. */
function stripHtml(html: string): string {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Student Q&A AI Agent: answers questions using only course/lesson content.
 * - Verifies enrollment
 * - Fetches lesson content + optional student notes
 * - Calls Gemini Pro with strict prompt (no hallucination, no exam answers)
 * - Persists chat session and messages
 */
@Injectable()
export class StudentAskService {
  /** Model for Q&A; must match API (same as course generation: gemini-2.0-flash). */
  private readonly GEMINI_MODEL_ASK = 'gemini-2.0-flash';
  private readonly GEMINI_FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash-001', 'gemini-2.5-pro', 'gemini-pro'];

  constructor(
    private readonly configService: ConfigService,
    private readonly settingsService: SettingsService,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(Section)
    private readonly sections: Repository<Section>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(StudentNote)
    private readonly studentNotes: Repository<StudentNote>,
    @InjectRepository(ChatSession)
    private readonly chatSessions: Repository<ChatSession>,
    @InjectRepository(ChatMessage)
    private readonly chatMessages: Repository<ChatMessage>,
  ) {}

  /** Get Gemini API key (settings first, then env). Handles missing settings key. */
  private async getApiKey(): Promise<string> {
    try {
      const fromSettings = await this.settingsService.get('ai.geminiApiKey');
      if (fromSettings && String(fromSettings).trim()) {
        return String(fromSettings).trim();
      }
    } catch {
      // Settings key may not exist yet; fall back to env
    }
    return (
      this.configService.get<string>('GEMINI_API_KEY') || process.env.GEMINI_API_KEY || ''
    );
  }

  /**
   * Verify student is enrolled in the course and can access the lesson.
   */
  private async verifyEnrollment(studentId: string, courseId: string): Promise<Enrollment> {
    const enrollment = await this.enrollments.findOne({
      where: {
        studentId,
        courseId,
        status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]),
        deletedAt: IsNull(),
      },
    });
    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course.');
    }
    return enrollment;
  }

  /**
   * Fetch lesson with section and course; ensure it belongs to courseId and is published.
   */
  private async getLessonForContext(lessonId: string, courseId: string): Promise<Lesson> {
    const lesson = await this.lessons.findOne({
      where: { id: lessonId, deletedAt: IsNull() },
      relations: ['section'],
    });
    if (!lesson) {
      throw new NotFoundException('Lesson not found.');
    }
    const section = await this.sections.findOne({
      where: { id: lesson.sectionId, deletedAt: IsNull() },
      relations: ['course'],
    });
    if (!section?.course || section.courseId !== courseId) {
      throw new NotFoundException('Lesson does not belong to this course.');
    }
    if (!lesson.isPublished) {
      throw new NotFoundException('Lesson is not available.');
    }
    return lesson;
  }

  /**
   * Build context string from lesson (title, description, content as text) and optional student note.
   */
  private async buildLessonContext(
    lessonId: string,
    studentId: string,
    enrollmentId: string,
  ): Promise<string> {
    const lesson = await this.lessons.findOne({
      where: { id: lessonId, deletedAt: IsNull() },
    });
    if (!lesson) return '';

    const parts: string[] = [];
    parts.push(`Lesson title: ${lesson.title}`);
    if (lesson.description) {
      parts.push(`Lesson description: ${lesson.description}`);
    }
    if (lesson.content) {
      const text = stripHtml(lesson.content);
      if (text) parts.push(`Lesson content:\n${text}`);
    }

    const note = await this.studentNotes.findOne({
      where: { studentId, lessonId, enrollmentId },
    });
    if (note?.content?.trim()) {
      parts.push(`Student's notes for this lesson:\n${note.content.trim()}`);
    }

    return parts.join('\n\n');
  }

  /**
   * Get or create a chat session for this student and course.
   * Retries findOne if duplicate key on concurrent create.
   */
  private async getOrCreateSession(studentId: string, courseId: string): Promise<ChatSession> {
    let session = await this.chatSessions.findOne({
      where: { studentId, courseId },
    });
    if (!session) {
      try {
        session = this.chatSessions.create({ studentId, courseId });
        session = await this.chatSessions.save(session);
      } catch (err: unknown) {
        const code = (err as { code?: string; driverError?: { code?: string } })?.code
          ?? (err as { driverError?: { code?: string } })?.driverError?.code;
        if (code === '23505') {
          session = await this.chatSessions.findOne({
            where: { studentId, courseId },
          });
          if (!session) throw err;
        } else {
          throw err;
        }
      }
    }
    return session;
  }

  /**
   * Build system + user prompt for Gemini.
   * Prefer course/lesson content; allow short answers for questions clearly related to the course topic (e.g. "how to install React" in a React course).
   */
  private buildPrompt(lessonContext: string, courseTitle: string): string {
    return `You are a helpful tutor for an online course. Answer the student's question. Use simple, student-friendly language.

RULES:
- Prefer the provided course/lesson content when it answers the question. Use it as the main source.
- If the question is clearly RELATED to the course topic (e.g. "how to install React" or "how to set up X" in a course about React/X), you may give a short, accurate answer using well-known facts about that topic, even if the exact steps are not in the lesson. Keep it brief and practical.
- If the question is UNRELATED to this course (e.g. a different subject like Python in a React course, or cooking in a programming course), reply exactly: "This topic is not covered in this course."
- Do NOT make up course-specific content (e.g. don't invent lesson material or exercises). Do NOT give direct answers to exam/quiz questions; explain concepts so the student can answer themselves.
- Keep answers concise and clear.

Course: ${courseTitle}

--- COURSE MATERIAL (prefer this when it answers the question) ---
${lessonContext}
--- END COURSE MATERIAL ---`;
  }

  /** Sleep for retry after 429 (quota/rate limit). */
  private async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Call Gemini and return the model's text response.
   * Tries primary model then fallbacks if model not found (404).
   * On 429 (quota/rate limit): retries with delay, then tries next model; returns a short message if all fail.
   */
  private async callGemini(apiKey: string, systemPrompt: string, userMessage: string): Promise<string> {
    if (!apiKey) {
      throw new InternalServerErrorException(
        'AI is not configured. Please set Gemini API key in Admin Settings > AI Assistant or GEMINI_API_KEY env.',
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const modelsToTry = [this.GEMINI_MODEL_ASK, ...this.GEMINI_FALLBACK_MODELS];
    const retryDelayMs = 2500;
    const maxRetriesOn429 = 2;
    let lastWas429 = false;

    for (const modelName of modelsToTry) {
      for (let retry = 0; retry <= maxRetriesOn429; retry++) {
        try {
          const model = genAI.getGenerativeModel({
            model: modelName,
            systemInstruction: systemPrompt,
          });

          const result = await model.generateContent(userMessage);
          const response = result.response;
          if (!response?.text) {
            return 'I could not generate an answer. Please try rephrasing your question.';
          }
          return response.text().trim();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const is429 =
            msg.includes('429') ||
            msg.includes('Too Many Requests') ||
            msg.includes('quota') ||
            msg.includes('Quota exceeded');
          const is404 =
            msg.includes('404') ||
            msg.includes('not found') ||
            msg.includes('is not found for API version');

          if (is429) {
            lastWas429 = true;
            if (retry < maxRetriesOn429) {
              await this.sleep(retryDelayMs);
              continue;
            }
            break;
          }
          if (is404) {
            break;
          }
          throw new InternalServerErrorException(
            `AI service error: ${msg}. Check GEMINI_API_KEY or Admin Settings > AI Assistant.`,
          );
        }
      }
    }

    if (lastWas429) {
      throw new InternalServerErrorException(
        'AI is temporarily busy (rate limit). Please try again in a minute. If it keeps happening, check your Gemini API quota: https://ai.google.dev/gemini-api/docs/rate-limits',
      );
    }
    throw new InternalServerErrorException(
      'AI service could not use any available model. Check GEMINI_API_KEY or Admin Settings > AI Assistant.',
    );
  }

  /**
   * Main entry: validate enrollment, load context, get/create session, call AI, persist messages.
   */
  async ask(
    studentId: string,
    dto: AskQuestionDto,
  ): Promise<{ reply: string; sessionId: string; messageId: string }> {
    const { courseId, lessonId, message } = dto;

    await this.verifyEnrollment(studentId, courseId);

    const lesson = await this.getLessonForContext(lessonId, courseId);
    const course = await this.courses.findOne({ where: { id: courseId } });
    const courseTitle = course?.title ?? 'This course';

    const enrollment = await this.enrollments.findOne({
      where: { studentId, courseId, deletedAt: IsNull() },
    });
    if (!enrollment) {
      throw new ForbiddenException('Enrollment not found.');
    }

    const lessonContext = await this.buildLessonContext(
      lessonId,
      studentId,
      enrollment.id,
    );

    let session: ChatSession;
    if (dto.sessionId) {
      const found = await this.chatSessions.findOne({
        where: { id: dto.sessionId, studentId, courseId },
      });
      if (!found) {
        throw new NotFoundException('Chat session not found.');
      }
      session = found;
    } else {
      session = await this.getOrCreateSession(studentId, courseId);
    }

    const apiKey = await this.getApiKey();

    const systemPrompt = this.buildPrompt(lessonContext, courseTitle);

    const aiReply = await this.callGemini(apiKey, systemPrompt, message);

    const studentMsg = this.chatMessages.create({
      sessionId: session.id,
      role: 'student' as ChatMessageRole,
      message,
    });
    await this.chatMessages.save(studentMsg);

    const aiMsg = this.chatMessages.create({
      sessionId: session.id,
      role: 'ai' as ChatMessageRole,
      message: aiReply,
    });
    await this.chatMessages.save(aiMsg);

    return {
      reply: aiReply,
      sessionId: session.id,
      messageId: aiMsg.id,
    };
  }

  /**
   * Load chat history for a session (optional, for frontend to show previous messages).
   */
  async getSessionHistory(
    studentId: string,
    sessionId: string,
  ): Promise<{ sessionId: string; courseId: string; messages: { role: string; message: string; createdAt: string }[] }> {
    const session = await this.chatSessions.findOne({
      where: { id: sessionId, studentId },
    });
    if (!session) {
      throw new NotFoundException('Chat session not found.');
    }

    const messages = await this.chatMessages.find({
      where: { sessionId },
      order: { createdAt: 'ASC' },
    });

    return {
      sessionId: session.id,
      courseId: session.courseId,
      messages: messages.map((m) => ({
        role: m.role,
        message: m.message,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }
}
