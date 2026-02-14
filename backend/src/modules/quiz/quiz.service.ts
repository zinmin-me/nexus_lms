import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Quiz } from './quiz.entity';
import { QuizQuestion, QuizQuestionType } from './quiz-question.entity';
import { QuizOption } from './quiz-option.entity';
import { QuizAttempt } from './quiz-attempt.entity';
import { Lesson } from '../lesson/lesson.entity';
import { Course } from '../course/course.entity';
import { User, UserRole } from '../user/user.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { LessonProgress, ProgressStatus } from '../student/lesson-progress.entity';
import { SaveQuizDto } from './dto/save-quiz.dto';
import { GeneratedQuizResponse } from '../ai/quiz-generator.service';

@Injectable()
export class QuizService {
  constructor(
    @InjectRepository(Quiz)
    private readonly quizzes: Repository<Quiz>,
    @InjectRepository(QuizQuestion)
    private readonly questions: Repository<QuizQuestion>,
    @InjectRepository(QuizOption)
    private readonly options: Repository<QuizOption>,
    @InjectRepository(QuizAttempt)
    private readonly attempts: Repository<QuizAttempt>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
  ) {}

  /** Get quiz by lesson ID (with questions and options). */
  async getByLessonId(lessonId: string): Promise<Quiz | null> {
    return this.quizzes.findOne({
      where: { lessonId },
      relations: ['questions', 'questions.options'],
      order: { questions: { order: 'ASC' } },
    });
  }

  /** Get course-level quiz by course ID (one quiz for whole course). */
  async getByCourseIdForCourseQuiz(courseId: string): Promise<Quiz | null> {
    return this.quizzes.findOne({
      where: { courseId, isCourseQuiz: true },
      relations: ['questions', 'questions.options'],
      order: { questions: { order: 'ASC' } },
    });
  }

  /** Get quiz by ID. */
  async getById(quizId: string): Promise<Quiz> {
    const quiz = await this.quizzes.findOne({
      where: { id: quizId },
      relations: ['questions', 'questions.options', 'lesson', 'course'],
      order: { questions: { order: 'ASC' } },
    });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }
    return quiz;
  }

  /** Instructor: verify ownership and save/update quiz from AI-generated or edited data. */
  async saveQuiz(
    instructorId: string,
    dto: SaveQuizDto,
  ): Promise<Quiz> {
    const isCourseQuiz = !dto.lessonId;
    let courseId: string;

    if (isCourseQuiz) {
      const course = await this.courses.findOne({ where: { id: dto.courseId } });
      if (!course) {
        throw new NotFoundException('Course not found');
      }
      if (course.instructorId !== instructorId) {
        throw new ForbiddenException('You do not have permission to save a quiz for this course');
      }
      courseId = course.id;
    } else {
      const lesson = await this.lessons.findOne({
        where: { id: dto.lessonId },
        relations: ['section', 'section.course'],
      });
      if (!lesson) {
        throw new NotFoundException('Lesson not found');
      }
      const course = lesson.section?.course;
      if (!course || course.instructorId !== instructorId) {
        throw new ForbiddenException('You do not have permission to save a quiz for this lesson');
      }
      if (dto.courseId !== course.id) {
        throw new BadRequestException('Lesson does not belong to this course');
      }
      courseId = course.id;
    }

    if (!dto.questions?.length) {
      throw new BadRequestException('At least one question is required');
    }

    const existing = isCourseQuiz
      ? await this.getByCourseIdForCourseQuiz(dto.courseId)
      : await this.getByLessonId(dto.lessonId!);
    if (existing) {
      for (const q of existing.questions) {
        if (q.options?.length) {
          await this.options.remove(q.options);
        }
      }
      await this.questions.remove(existing.questions);
      await this.quizzes.remove(existing);
    }

    const quiz = this.quizzes.create({
      courseId,
      lessonId: isCourseQuiz ? null : dto.lessonId,
      isCourseQuiz,
      title: dto.title,
    });
    const savedQuiz = await this.quizzes.save(quiz);

    for (let i = 0; i < dto.questions.length; i++) {
      const qDto = dto.questions[i];
      const question = this.questions.create({
        quizId: savedQuiz.id,
        type: qDto.type as QuizQuestionType,
        questionText: qDto.questionText,
        correctAnswer: qDto.correctAnswer,
        order: qDto.order ?? i,
      });
      const savedQuestion = await this.questions.save(question);
      if (qDto.options?.length) {
        for (let j = 0; j < qDto.options.length; j++) {
          const opt = this.options.create({
            questionId: savedQuestion.id,
            optionText: qDto.options[j].optionText,
            isCorrect: qDto.options[j].isCorrect ?? false,
            order: qDto.options[j].order ?? j,
          });
          await this.options.save(opt);
        }
      }
    }
    return this.getById(savedQuiz.id);
  }

  /** Save course quiz from AI-generated response. */
  async saveCourseQuizFromGenerated(
    instructorId: string,
    courseId: string,
    data: GeneratedQuizResponse,
  ): Promise<Quiz> {
    const questions = data.questions.map((q, i) => ({
      type: q.type as QuizQuestionType,
      questionText: q.questionText,
      correctAnswer: q.correctAnswer,
      order: i,
      options: q.options?.map((o, j) => ({
        optionText: o.optionText,
        isCorrect: o.isCorrect,
        order: j,
      })),
    }));
    return this.saveQuiz(instructorId, {
      courseId,
      title: data.title,
      questions,
    });
  }

  /** Student: get quiz for a lesson (only if enrolled and lesson completed). */
  async getQuizForStudent(
    studentId: string,
    courseId: string,
    lessonId: string,
  ): Promise<Quiz | null> {
    const enrollment = await this.enrollments.findOne({
      where: { studentId, courseId },
    });
    if (!enrollment) {
      return null;
    }
    const progress = await this.lessonProgress.findOne({
      where: { enrollmentId: enrollment.id, lessonId },
    });
    if (!progress || progress.status !== ProgressStatus.COMPLETED) {
      return null;
    }
    const quiz = await this.getByLessonId(lessonId);
    if (!quiz) {
      return null;
    }
    return quiz;
  }

  /** Check if student has completed all lessons in the course. */
  private async hasCompletedAllLessonsInCourse(
    enrollmentId: string,
    courseId: string,
  ): Promise<boolean> {
    const lessonIds = await this.lessons
      .createQueryBuilder('l')
      .innerJoin('l.section', 's')
      .where('s.courseId = :courseId', { courseId })
      .select('l.id')
      .getMany();
    if (lessonIds.length === 0) return true;
    const completed = await this.lessonProgress.count({
      where: {
        enrollmentId,
        lessonId: In(lessonIds.map((l) => l.id)),
        status: ProgressStatus.COMPLETED,
      },
    });
    return completed === lessonIds.length;
  }

  /** Student: get course-level quiz (only if enrolled and all lessons completed). */
  async getCourseQuizForStudent(
    studentId: string,
    courseId: string,
  ): Promise<Quiz | null> {
    const enrollment = await this.enrollments.findOne({
      where: { studentId, courseId },
    });
    if (!enrollment) return null;
    const allCompleted = await this.hasCompletedAllLessonsInCourse(
      enrollment.id,
      courseId,
    );
    if (!allCompleted) return null;
    return this.getByCourseIdForCourseQuiz(courseId);
  }

  /** Student: submit quiz attempt; auto-grade MCQ and true_false. */
  async submitAttempt(
    studentId: string,
    dto: { quizId: string; answers: Record<string, string> },
  ): Promise<{ score: number; totalQuestions: number; attemptId: string }> {
    const quiz = await this.getById(dto.quizId);
    const enrollment = await this.enrollments.findOne({
      where: { studentId, courseId: quiz.courseId },
    });
    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course');
    }
    if (quiz.isCourseQuiz) {
      const allCompleted = await this.hasCompletedAllLessonsInCourse(
        enrollment.id,
        quiz.courseId,
      );
      if (!allCompleted) {
        throw new ForbiddenException('Complete all lessons in the course before taking the quiz');
      }
    } else if (quiz.lessonId) {
      const progress = await this.lessonProgress.findOne({
        where: { enrollmentId: enrollment.id, lessonId: quiz.lessonId },
      });
      if (!progress || progress.status !== ProgressStatus.COMPLETED) {
        throw new ForbiddenException('Complete the lesson before taking the quiz');
      }
    }

    let score = 0;
    const totalQuestions = quiz.questions.length;
    for (const q of quiz.questions) {
      const studentAnswer = dto.answers[q.id];
      if (studentAnswer === undefined || studentAnswer === null) continue;
          if (q.type === QuizQuestionType.MCQ || q.type === QuizQuestionType.TRUE_FALSE) {
        if (String(studentAnswer).trim() === String(q.correctAnswer).trim()) {
          score++;
        }
      }
      // short_answer: not auto-graded; could be graded manually later
    }

    const attempt = this.attempts.create({
      quizId: quiz.id,
      studentId,
      enrollmentId: enrollment.id,
      answers: dto.answers,
      score,
      totalQuestions,
    });
    const saved = await this.attempts.save(attempt);

    // If course quiz and student passed (80%+), set enrollment to 100% and completed
    const PASSING_THRESHOLD = 0.8;
    if (
      quiz.isCourseQuiz &&
      totalQuestions > 0 &&
      score >= Math.ceil(totalQuestions * PASSING_THRESHOLD)
    ) {
      await this.enrollments.update(enrollment.id, {
        progress: 100,
        status: EnrollmentStatus.COMPLETED,
        completedAt: new Date(),
      });
    }

    return {
      score,
      totalQuestions,
      attemptId: saved.id,
    };
  }

  /** Check if student has a passing attempt for the course quiz (80%+). */
  async hasPassingCourseQuizAttempt(
    studentId: string,
    courseId: string,
  ): Promise<boolean> {
    const quiz = await this.getByCourseIdForCourseQuiz(courseId);
    if (!quiz) return false;
    const attempts = await this.attempts.find({
      where: { studentId, quizId: quiz.id },
      order: { submittedAt: 'DESC' },
      take: 1,
    });
    if (attempts.length === 0) return false;
    const a = attempts[0];
    const threshold = a.totalQuestions > 0 ? Math.ceil(a.totalQuestions * 0.8) : 0;
    return a.score >= threshold;
  }

  /** Get course quiz info for an enrollment (for dashboard/course cards). */
  async getCourseQuizInfoForEnrollment(
    enrollmentId: string,
    courseId: string,
    studentId: string,
  ): Promise<{
    courseQuizId: string | null;
    canTakeQuiz: boolean;
    quizCompleted: boolean;
  }> {
    const quiz = await this.getByCourseIdForCourseQuiz(courseId);
    if (!quiz) {
      return { courseQuizId: null, canTakeQuiz: false, quizCompleted: false };
    }
    const allLessonsDone = await this.hasCompletedAllLessonsInCourse(
      enrollmentId,
      courseId,
    );
    const passed = await this.hasPassingCourseQuizAttempt(studentId, courseId);
    return {
      courseQuizId: quiz.id,
      canTakeQuiz: allLessonsDone && !passed,
      quizCompleted: passed,
    };
  }

  /** Get student's best or latest attempt for a quiz. */
  async getStudentAttempts(
    studentId: string,
    quizId: string,
  ): Promise<QuizAttempt[]> {
    return this.attempts.find({
      where: { studentId, quizId },
      order: { submittedAt: 'DESC' },
      take: 10,
    });
  }

  /** Instructor: get all quiz attempts for a course (verify instructor owns course). */
  async getAttemptsByCourseForInstructor(
    instructorId: string,
    courseId: string,
  ): Promise<QuizAttempt[]> {
    const course = await this.courses.findOne({
      where: { id: courseId },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    if (course.instructorId !== instructorId) {
      throw new ForbiddenException('You do not have permission to view quiz results for this course');
    }
    return this.getAttemptsByCourseInternal(courseId);
  }

  /** Admin: get all quiz attempts for a course (no ownership restriction). */
  async getAttemptsByCourseForAdmin(courseId: string): Promise<QuizAttempt[]> {
    const course = await this.courses.findOne({
      where: { id: courseId },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    return this.getAttemptsByCourseInternal(courseId);
  }

  /** Shared query builder for fetching attempts by course. */
  private async getAttemptsByCourseInternal(courseId: string): Promise<QuizAttempt[]> {
    return this.attempts
      .createQueryBuilder('attempt')
      .innerJoinAndSelect('attempt.quiz', 'quiz')
      .leftJoinAndSelect('quiz.questions', 'questions')
      .innerJoinAndSelect('attempt.student', 'student')
      .where('quiz.courseId = :courseId', { courseId })
      .orderBy('attempt.submittedAt', 'DESC')
      .addOrderBy('questions.order', 'ASC')
      .getMany();
  }
}
