-- Quiz Generator: quizzes, quiz_questions, quiz_options, quiz_attempts
-- Run this if not using TypeORM synchronize. Otherwise entities will create tables.

CREATE TYPE quiz_question_type_enum AS ENUM ('mcq', 'true_false', 'short_answer');

CREATE TABLE IF NOT EXISTS quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "courseId" UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  "lessonId" UUID NULL REFERENCES lessons(id) ON DELETE CASCADE,
  "isCourseQuiz" BOOLEAN NOT NULL DEFAULT false,
  title VARCHAR(255) NOT NULL,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  UNIQUE("lessonId")
);

-- If you already have quizzes table, run:
-- ALTER TABLE quizzes ALTER COLUMN "lessonId" DROP NOT NULL;
-- ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS "isCourseQuiz" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_quizzes_course_id ON quizzes("courseId");
CREATE INDEX IF NOT EXISTS idx_quizzes_lesson_id ON quizzes("lessonId");

CREATE TABLE IF NOT EXISTS quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "quizId" UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  type quiz_question_type_enum NOT NULL,
  "questionText" TEXT NOT NULL,
  "correctAnswer" TEXT NOT NULL,
  "order" INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz_id ON quiz_questions("quizId");

CREATE TABLE IF NOT EXISTS quiz_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "questionId" UUID NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
  "optionText" TEXT NOT NULL,
  "isCorrect" BOOLEAN NOT NULL DEFAULT false,
  "order" INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_quiz_options_question_id ON quiz_options("questionId");

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "quizId" UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  "studentId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "enrollmentId" UUID NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  answers JSONB NOT NULL,
  score INT NOT NULL DEFAULT 0,
  "totalQuestions" INT NOT NULL DEFAULT 0,
  "submittedAt" TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON quiz_attempts("quizId");
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student_id ON quiz_attempts("studentId");
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_enrollment_id ON quiz_attempts("enrollmentId");
