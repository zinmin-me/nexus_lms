import {
  Injectable,
  BadRequestException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';
import axios from 'axios';
import { AiUsageLog } from './ai-usage.entity';
import { Course } from '../course/course.entity';
import { SettingsService } from '../admin/settings.service';
import {
  GenerateCourseDto,
  ImprovementType,
} from './dto/generate-course.dto';
import { CourseGenerationResponse } from './dto/course-generation-response.dto';

@Injectable()
export class AiService {
  private genAI: GoogleGenerativeAI | null = null;
  private readonly RATE_LIMIT_PER_HOUR = 10;

  constructor(
    private readonly configService: ConfigService,
    private readonly settingsService: SettingsService,
    @InjectRepository(AiUsageLog)
    private readonly aiUsageLogs: Repository<AiUsageLog>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
  ) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
    }
  }

  /** Get Gemini API key: from admin settings first, then env. */
  private async getApiKey(): Promise<string> {
    const fromSettings = await this.settingsService.get('ai.geminiApiKey');
    if (fromSettings && String(fromSettings).trim()) {
      return String(fromSettings).trim();
    }
    const fromEnv = this.configService.get<string>('GEMINI_API_KEY') || process.env.GEMINI_API_KEY;
    return fromEnv || '';
  }

  /** Enforce per-instructor per-day limit on AI-generated courses. */
  private async checkInstructorAiCourseLimit(instructorId: string): Promise<void> {
    const limit = await this.settingsService.get('ai.courseCreationLimitPerInstructor');
    const maxAllowed = typeof limit === 'number' ? limit : Number(limit) ?? 3;
    if (!Number.isFinite(maxAllowed) || maxAllowed < 0) return;

    const now = new Date();
    const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    const endOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));

    const count = await this.courses.count({
      where: {
        instructorId,
        aiGenerated: true,
        createdAt: Between(startOfDay, endOfDay),
      },
    });
    if (count >= maxAllowed) {
      throw new BadRequestException(
        `You have reached the daily limit of ${maxAllowed} AI-generated course(s) per day. Try again tomorrow or contact admin to increase the limit.`,
      );
    }
  }

  /**
   * Check rate limit for instructor
   */
  async checkRateLimit(instructorId: string): Promise<void> {
    const now = new Date();
    const hourBucket = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}`;

    const count = await this.aiUsageLogs.count({
      where: {
        instructorId,
        hourBucket,
        endpoint: 'course-generate',
      },
    });

    if (count >= this.RATE_LIMIT_PER_HOUR) {
      throw new HttpException(
        `Rate limit exceeded. Maximum ${this.RATE_LIMIT_PER_HOUR} requests per hour.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Log AI usage
   */
  async logUsage(instructorId: string): Promise<void> {
    const now = new Date();
    const hourBucket = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}`;

    await this.aiUsageLogs.save({
      instructorId,
      hourBucket,
      endpoint: 'course-generate',
    });
  }

  /**
   * Build the system prompt for course generation
   */
  private buildSystemPrompt(): string {
    return `You are an expert online course instructor and curriculum designer for a Learning Management System (LMS).

Create a high-quality, practical online course AND a course cover image description.

Output format (JSON only):
{
  "course_title": "",
  "course_description": "",
  "learning_outcomes": [
    ""
  ],
  "course_image": {
    "prompt": "",
    "style": "",
    "aspect_ratio": "16:9",
    "primary_colors": []
  },
  "sections": [
    {
      "section_title": "",
      "section_description": "",
      "lessons": [
        {
          "lesson_title": "",
          "lesson_objective": "",
          "estimated_duration": number
        }
      ]
    }
  ]
}

Rules:
- JSON only (no markdown, no explanations)
- Structure must be clear and logical
- Beginner-friendly explanations if level is beginner
- Progress from basic to advanced
- Practical and job-ready focus
- No marketing fluff
- LMS-ready content

Course Image Rules (MANDATORY):
- You MUST ALWAYS include the course_image object in your response
- The course_image object is REQUIRED, not optional
- course_image.prompt is MANDATORY - describe the course cover image clearly
- Image must represent the course topic clearly
- Professional, modern, clean style
- Suitable for an LMS landing page
- No text inside image
- Describe the image so it can be used directly with AI image generators
- style should be descriptive (e.g., "modern minimalist", "professional corporate", "vibrant educational")
- primary_colors should be an array of color names (e.g., ["blue", "white"], ["purple", "orange"])
- Example course_image: {"prompt": "A modern workspace with laptop showing code, professional lighting, blue and white color scheme", "style": "modern minimalist", "aspect_ratio": "16:9", "primary_colors": ["blue", "white"]}

CRITICAL JSON ESCAPING RULES:
- ALL string values in JSON MUST have proper escaping
- Use \\n for newlines (not actual newlines)
- Use \\" for quotes inside strings (not unescaped quotes)
- Use \\t for tabs
- course_description and section_description should be rich HTML text with proper formatting (h3, ul, li, p, strong tags)
- Do NOT include actual line breaks inside JSON string values - use \\n instead`;
  }

  /**
   * Build the user prompt based on input
   */
  private buildUserPrompt(dto: GenerateCourseDto, isImprove = false): string {
    if (isImprove && dto.existingContent) {
      const improvementInstructions: Record<ImprovementType, string> = {
        [ImprovementType.SIMPLER]:
          'Simplify the content. Make it more beginner-friendly with clearer explanations and simpler language.',
        [ImprovementType.ADVANCED]:
          'Make the content more advanced. Add deeper technical details, advanced concepts, and expert-level insights.',
        [ImprovementType.PRACTICAL]:
          'Make the content more practical. Focus on hands-on exercises, real-world applications, and actionable steps.',
      };

      return `Improve the following course structure. ${improvementInstructions[dto.improvementType || ImprovementType.PRACTICAL]}

Existing course structure:
${dto.existingContent}

Generate an improved version with the same JSON structure.`;
    }

    return `Input:
- Course topic: ${dto.courseTopic}
- Target audience: ${dto.targetAudience}
- Skill level: ${dto.skillLevel}
- Course language: ${dto.language}

Generate a comprehensive course structure following the JSON format specified. Make it comprehensive and suitable for the specified skill level and audience.

IMPORTANT: For each lesson, the lesson_objective should be detailed and informative (at least 2-3 sentences), as it will serve as the initial lesson content. Include key points, explanations, or learning goals that students will see.`;
  }

  /**
   * Parse and validate JSON response from AI
   */
  private parseAIResponse(text: string): CourseGenerationResponse {
    // Remove markdown code blocks if present
    let cleanedText = text.trim();
    
    // Remove markdown code blocks (handle multiple patterns)
    cleanedText = cleanedText.replace(/^```json\s*/i, '').replace(/\s*```$/g, '');
    cleanedText = cleanedText.replace(/^```\s*/i, '').replace(/\s*```$/g, '');
    
    // Try to extract JSON if there's extra text before/after
    const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleanedText = jsonMatch[0];
    }

    // Try to fix common JSON issues
    try {
      // First attempt: direct parse
      const parsed = JSON.parse(cleanedText) as CourseGenerationResponse;
      return this.validateAndReturn(parsed);
    } catch (firstError) {
      console.warn('First JSON parse attempt failed, trying to fix common issues...');
      
      try {
        // Second attempt: Try to extract and fix JSON more carefully
        // Find the JSON object boundaries
        let fixedText = cleanedText;
        
        // Try to fix common issues: unescaped control characters in string values
        // We need to be careful - only fix unescaped characters, not already escaped ones
        
        // Use a state machine approach: track if we're inside a string
        let inString = false;
        let escapeNext = false;
        let result = '';
        
        for (let i = 0; i < fixedText.length; i++) {
          const char = fixedText[i];
          
          if (escapeNext) {
            result += char;
            escapeNext = false;
            continue;
          }
          
          if (char === '\\') {
            result += char;
            escapeNext = true;
            continue;
          }
          
          if (char === '"' && !escapeNext) {
            inString = !inString;
            result += char;
            continue;
          }
          
          if (inString) {
            // Inside a string - escape control characters
            if (char === '\n') {
              result += '\\n';
            } else if (char === '\r') {
              result += '\\r';
            } else if (char === '\t') {
              result += '\\t';
            } else if (char === '"') {
              // This shouldn't happen if JSON is valid, but try to escape it
              result += '\\"';
            } else {
              result += char;
            }
          } else {
            result += char;
          }
        }
        
        // Try parsing again
        const parsed = JSON.parse(result) as CourseGenerationResponse;
        return this.validateAndReturn(parsed);
      } catch (secondError) {
        console.error('JSON parsing failed after fixes. Error:', secondError);
        console.error('First 500 chars of response:', cleanedText.substring(0, 500));
        console.error('Last 500 chars of response:', cleanedText.substring(Math.max(0, cleanedText.length - 500)));
        
        // Try one more time with a more aggressive approach: use regex to find and fix issues
        try {
          // Extract the JSON object more carefully
          const jsonStart = cleanedText.indexOf('{');
          const jsonEnd = cleanedText.lastIndexOf('}');
          
          if (jsonStart >= 0 && jsonEnd > jsonStart) {
            let extractedJson = cleanedText.substring(jsonStart, jsonEnd + 1);
            
            // Try to fix common issues: unescaped control characters
            extractedJson = extractedJson
              .replace(/\r\n/g, '\\n')
              .replace(/\r/g, '\\n')
              .replace(/\t/g, '\\t');
            
            const parsed = JSON.parse(extractedJson) as CourseGenerationResponse;
            return this.validateAndReturn(parsed);
          }
        } catch (thirdError) {
          // Last resort: log the problematic section
          const errorMsg = firstError instanceof Error ? firstError.message : String(firstError);
          const positionMatch = errorMsg.match(/position (\d+)/);
          if (positionMatch) {
            const pos = parseInt(positionMatch[1], 10);
            const start = Math.max(0, pos - 100);
            const end = Math.min(cleanedText.length, pos + 100);
            console.error(`Problematic section around position ${pos}:`, cleanedText.substring(start, end));
          }
        }
        
        throw new BadRequestException(
          `Invalid AI response format: ${firstError instanceof Error ? firstError.message : 'Unknown error'}. The AI response may contain invalid JSON characters. Please try again.`,
        );
      }
    }
  }

  /**
   * Validate and return parsed response
   */
  private validateAndReturn(parsed: CourseGenerationResponse): CourseGenerationResponse {
    // Validate structure
    if (!parsed.course_title || !parsed.course_description) {
      throw new Error('Missing required fields: course_title or course_description');
    }

    if (!Array.isArray(parsed.learning_outcomes)) {
      throw new Error('learning_outcomes must be an array');
    }

    if (!Array.isArray(parsed.sections)) {
      throw new Error('sections must be an array');
    }

      // Validate course_image - it should always be provided
      if (!parsed.course_image) {
        console.warn('⚠️ WARNING: course_image is missing from AI response. This is required for image generation.');
      } else {
        if (!parsed.course_image.prompt) {
          console.error('❌ ERROR: course_image.prompt is missing');
          throw new Error('course_image.prompt is required if course_image is provided');
        }
        if (!parsed.course_image.aspect_ratio) {
          parsed.course_image.aspect_ratio = '16:9'; // Default
        }
        if (!Array.isArray(parsed.course_image.primary_colors)) {
          parsed.course_image.primary_colors = [];
        }
        console.log('✅ course_image validated successfully');
      }

      // Validate sections and lessons
      for (const section of parsed.sections) {
        if (!section.section_title || !section.section_description) {
          throw new Error('Section missing title or description');
        }
        if (!Array.isArray(section.lessons)) {
          throw new Error('Section lessons must be an array');
        }
        for (const lesson of section.lessons) {
          if (!lesson.lesson_title || !lesson.lesson_objective) {
            throw new Error('Lesson missing title or objective');
          }
          if (typeof lesson.estimated_duration !== 'number' || lesson.estimated_duration <= 0) {
            throw new Error('Lesson estimated_duration must be a positive number');
          }
        }
      }

    return parsed;
  }

  /**
   * Generate course structure using Gemini Pro
   */
  async generateCourse(
    instructorId: string,
    dto: GenerateCourseDto,
  ): Promise<CourseGenerationResponse> {
    console.log('\n🚀 ========== GENERATE COURSE CALLED ==========');
    console.log('📝 Course topic:', dto.courseTopic);
    console.log('👤 Instructor ID:', instructorId);

    // Check per-instructor AI course limit (from admin settings)
    await this.checkInstructorAiCourseLimit(instructorId);

    // Check rate limit
    await this.checkRateLimit(instructorId);

    const apiKey = await this.getApiKey();
    if (!apiKey) {
      console.error('❌ GEMINI API key not found (check Admin Settings > AI Assistant or env GEMINI_API_KEY)');
      throw new InternalServerErrorException(
        'AI service not configured. Please set Gemini API key in Admin Settings > AI Assistant.',
      );
    }
    console.log('✅ Gemini API key found');

    const genAI = new GoogleGenerativeAI(apiKey);
    // Use configurable model (default: gemini-2.0-flash)
    const modelName = this.configService.get<string>('GEMINI_MODEL') || process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    let model = genAI.getGenerativeModel(
      { model: modelName },
      {
        baseUrl:
          this.configService.get<string>('GEMINI_API_BASE_URL') ||
          process.env.GEMINI_API_BASE_URL,
      },
    );

    const systemPrompt = this.buildSystemPrompt();
    const userPrompt = this.buildUserPrompt(dto, !!dto.improvementType);

    const fullPrompt = `${systemPrompt}\n\n${userPrompt}\n\n🚨 CRITICAL REMINDER - READ CAREFULLY: 
- Respond ONLY with valid JSON, no markdown, no explanations, no code blocks
- ALL newlines inside string values MUST be escaped as \\n (not actual line breaks)
- ALL quotes inside string values MUST be escaped as \\" (not unescaped quotes)
- ALL tabs inside string values MUST be escaped as \\t
- The JSON must be valid and parseable - test it mentally before responding
- 🚨 MANDATORY: You MUST ALWAYS include the course_image object in your JSON response
- 🚨 MANDATORY: The course_image.prompt field is REQUIRED - describe the course cover image
- 🚨 MANDATORY: Without course_image, the system cannot generate a course thumbnail
- Example: {"course_image": {"prompt": "describe the image here", "style": "modern", "aspect_ratio": "16:9", "primary_colors": ["blue"]}}`;

    let lastError: Error | null = null;
    const maxRetries = 2;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await model.generateContent(fullPrompt);
        const response = await result.response;
        const text = response.text();

        if (!text || text.trim().length === 0) {
          throw new Error('Empty response from AI');
        }

        const parsed = this.parseAIResponse(text);

        // Log what we received from AI - VERY EXPLICIT
        console.log('\n🎯 ========== AI RESPONSE PARSED ==========');
        console.log('📦 Full parsed response keys:', Object.keys(parsed));
        console.log('🖼️ course_image:', parsed.course_image ? '✅ Present' : '❌ MISSING');
        if (parsed.course_image) {
          console.log('   ✅ course_image.prompt:', parsed.course_image.prompt || '❌ MISSING');
          console.log('   ✅ course_image.style:', parsed.course_image.style || 'undefined');
          console.log('   ✅ course_image.aspect_ratio:', parsed.course_image.aspect_ratio || 'undefined');
          console.log('   ✅ course_image.primary_colors:', parsed.course_image.primary_colors || 'undefined');
        } else {
          console.error('   ❌ CRITICAL: course_image is MISSING from AI response!');
          console.error('   This means the AI did not generate the course_image object.');
        }
        console.log('🖼️ thumbnail_image_url:', parsed.thumbnail_image_url || '❌ Not provided by AI');

        // Log suggested category if provided
        if (parsed.suggested_category) {
          console.log('📂 AI suggested category:', parsed.suggested_category);
        }

        console.log('📤 ========== RETURNING RESPONSE TO FRONTEND ==========');
        console.log('   thumbnail_image_url:', parsed.thumbnail_image_url || '❌ MISSING');
        console.log('==========================================\n');

        // Log successful usage
        await this.logUsage(instructorId);

        return parsed;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const errorMessage = error instanceof Error ? error.message : String(error);

        // Check for model not found errors - try fallback models
        if (
          errorMessage.includes('404') ||
          errorMessage.includes('not found') ||
          errorMessage.includes('is not found for API version')
        ) {
          // Try fallback models in order of preference
          const fallbackModels = ['gemini-2.5-flash', 'gemini-2.0-flash-001', 'gemini-2.5-pro'];
          
          if (attempt === 0) {
            for (const fallbackModelName of fallbackModels) {
              if (fallbackModelName === modelName) continue; // Skip if already tried
              
              try {
                console.log(`Primary model "${modelName}" not found, trying fallback: ${fallbackModelName}`);
                const fallbackModel = genAI.getGenerativeModel(
                  { model: fallbackModelName },
                  {
                    baseUrl:
                      this.configService.get<string>('GEMINI_API_BASE_URL') ||
                      process.env.GEMINI_API_BASE_URL,
                  },
                );
                const result = await fallbackModel.generateContent(fullPrompt);
                const response = await result.response;
                const text = response.text();

                if (!text || text.trim().length === 0) {
                  throw new Error('Empty response from AI');
                }

                const parsed = this.parseAIResponse(text);
                
                console.log('📤 Fallback model response - thumbnail_image_url:', parsed.thumbnail_image_url || '❌ MISSING');
                await this.logUsage(instructorId);
                console.log(`✅ Successfully used fallback model: ${fallbackModelName}`);
                return parsed;
              } catch (fallbackError) {
                // Continue to next fallback
                console.log(`Fallback model ${fallbackModelName} also failed, trying next...`);
                continue;
              }
            }
          }
          
          throw new BadRequestException(
            `AI model "${modelName}" not available. Available models: gemini-2.0-flash, gemini-2.5-flash, gemini-2.5-pro. You can set GEMINI_MODEL environment variable. Error: ${errorMessage}`,
          );
        }

        // Check for quota/rate limit errors
        if (
          errorMessage.includes('429') ||
          errorMessage.includes('quota') ||
          errorMessage.includes('Quota exceeded') ||
          errorMessage.includes('rate limit') ||
          errorMessage.includes('Too Many Requests')
        ) {
          throw new HttpException(
            'AI service quota exceeded. Please wait a few minutes and try again, or upgrade your API plan. For free tier limits, see: https://ai.google.dev/gemini-api/docs/rate-limits',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }

        // If it's a rate limit or validation error, don't retry
        if (
          (error instanceof HttpException && error.getStatus() === HttpStatus.TOO_MANY_REQUESTS) ||
          error instanceof BadRequestException
        ) {
          throw error;
        }

        // Retry on other errors
        if (attempt < maxRetries) {
          // Wait a bit before retrying (exponential backoff)
          await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
          continue;
        }
      }
    }

    throw new InternalServerErrorException(
      `Failed to generate course after ${maxRetries + 1} attempts: ${lastError?.message || 'Unknown error'}`,
    );
  }
}
