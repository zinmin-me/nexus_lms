import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial database schema migration for Ulearn Academy.
 *
 * Creates all 31 tables, enum types, indexes, unique constraints,
 * and foreign key relationships required by the application.
 *
 * Generated from the development database on 2026-01-23.
 */
export class InitialSchema1706000000000 implements MigrationInterface {
  name = 'InitialSchema1706000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ═══════════════════════════════════════════════════════════════════
    // 1. EXTENSION
    // ═══════════════════════════════════════════════════════════════════
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public`);

    // ═══════════════════════════════════════════════════════════════════
    // 2. ENUM TYPES
    // ═══════════════════════════════════════════════════════════════════
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.users_role_enum AS ENUM ('super_admin', 'admin', 'instructor', 'student');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.users_preferredcurrency_enum AS ENUM ('MMK', 'Baht', 'USDT');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.courses_status_enum AS ENUM ('draft', 'published', 'archived');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.enrollments_status_enum AS ENUM ('active', 'completed', 'cancelled');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.payments_status_enum AS ENUM ('pending', 'completed', 'failed', 'refunded');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.lessons_type_enum AS ENUM ('video', 'text', 'quiz', 'assignment');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.manual_payments_status_enum AS ENUM ('pending', 'approved', 'rejected');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.manual_payments_currency_enum AS ENUM ('MMK', 'Baht', 'USDT');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.banks_currency_enum AS ENUM ('MMK', 'Baht', 'USDT');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.wallet_transactions_type_enum AS ENUM ('credit', 'debit');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.wallet_transactions_source_enum AS ENUM ('manual_payment', 'refund', 'admin_adjustment', 'course_purchase');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.wallet_transactions_currency_enum AS ENUM ('MMK', 'Baht', 'USDT');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.instructor_earnings_status_enum AS ENUM ('pending', 'paid', 'cancelled', 'adjusted');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.instructor_payouts_status_enum AS ENUM ('requested', 'approved', 'paid', 'rejected', 'cancelled');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.instructor_payouts_paymentmethod_enum AS ENUM ('bank_transfer', 'paypal', 'stripe', 'other');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.instructor_profiles_status_enum AS ENUM ('pending', 'approved', 'suspended');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.instructor_profiles_verificationstatus_enum AS ENUM ('pending', 'verified', 'rejected');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.instructor_profiles_payoutmethod_enum AS ENUM ('stripe', 'bank_transfer');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.admin_audit_logs_action_enum AS ENUM (
          'manual_payment_approved', 'manual_payment_rejected', 'wallet_adjusted',
          'user_role_changed', 'user_status_changed', 'course_approved', 'course_rejected',
          'instructor_earning_adjusted', 'payout_requested', 'payout_approved', 'payout_paid',
          'payout_rejected', 'student_enrolled', 'enrollment_revoked', 'password_reset',
          'force_logout', 'instructor_suspended', 'instructor_reactivated',
          'instructor_commission_changed', 'settings_updated'
        );
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.course_publish_requests_status_enum AS ENUM ('pending', 'approved', 'rejected');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.lesson_progress_status_enum AS ENUM ('not_started', 'in_progress', 'completed');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.quiz_questions_type_enum AS ENUM ('mcq', 'true_false', 'short_answer');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    // ═══════════════════════════════════════════════════════════════════
    // 3. TABLES
    // ═══════════════════════════════════════════════════════════════════

    // -- users
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "email" character varying NOT NULL,
        "passwordHash" character varying NOT NULL,
        "fullName" character varying,
        "profileImageUrl" character varying,
        "isEmailVerified" boolean DEFAULT false NOT NULL,
        "authProvider" character varying(32) DEFAULT 'local' NOT NULL,
        "role" public.users_role_enum DEFAULT 'student' NOT NULL,
        "isActive" boolean DEFAULT true NOT NULL,
        "deactivationReason" text,
        "walletBalanceMMK" numeric(10,2) DEFAULT 0 NOT NULL,
        "walletBalanceBaht" numeric(10,2) DEFAULT 0 NOT NULL,
        "walletBalanceUSDT" numeric(10,2) DEFAULT 0 NOT NULL,
        "preferredCurrency" public.users_preferredcurrency_enum DEFAULT 'USDT',
        "walletBalance" numeric(10,2) DEFAULT 0 NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_users" PRIMARY KEY ("id")
      )
    `);

    // -- categories
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "categories" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "name" character varying NOT NULL,
        "slug" character varying NOT NULL,
        "description" text,
        "isDeleted" boolean DEFAULT false NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_categories" PRIMARY KEY ("id")
      )
    `);

    // -- banks
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "banks" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "name" character varying NOT NULL,
        "accountNumber" character varying NOT NULL,
        "accountHolder" character varying NOT NULL,
        "network" character varying(50),
        "description" character varying(500),
        "logoUrl" character varying(500),
        "currency" public.banks_currency_enum DEFAULT 'USDT' NOT NULL,
        "isActive" boolean DEFAULT true NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_banks" PRIMARY KEY ("id")
      )
    `);

    // -- courses
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "courses" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "title" character varying NOT NULL,
        "slug" character varying NOT NULL,
        "description" text NOT NULL,
        "shortDescription" text,
        "aiGenerated" boolean DEFAULT false NOT NULL,
        "status" public.courses_status_enum DEFAULT 'draft' NOT NULL,
        "featured" boolean DEFAULT false NOT NULL,
        "thumbnailUrl" character varying,
        "priceMMK" numeric(10,2),
        "priceBaht" numeric(10,2),
        "priceUSDT" numeric(10,2),
        "price" numeric(5,2),
        "instructorId" uuid NOT NULL,
        "categoryId" uuid,
        "studentCount" integer DEFAULT 0 NOT NULL,
        "durationMinutes" integer DEFAULT 0 NOT NULL,
        "rating" numeric(3,2),
        "reviewCount" integer DEFAULT 0 NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_courses" PRIMARY KEY ("id")
      )
    `);

    // -- sections
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sections" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "title" character varying NOT NULL,
        "description" text,
        "order" integer NOT NULL,
        "isPublished" boolean DEFAULT false NOT NULL,
        "isLocked" boolean DEFAULT false NOT NULL,
        "unlockAt" timestamp,
        "courseId" uuid NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_sections" PRIMARY KEY ("id")
      )
    `);

    // -- lessons
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "lessons" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "title" character varying NOT NULL,
        "description" text,
        "type" public.lessons_type_enum DEFAULT 'text' NOT NULL,
        "content" text,
        "order" integer NOT NULL,
        "duration" integer,
        "isPublished" boolean DEFAULT false NOT NULL,
        "isPreview" boolean DEFAULT false NOT NULL,
        "sectionId" uuid NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_lessons" PRIMARY KEY ("id")
      )
    `);

    // -- enrollments
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "enrollments" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "studentId" uuid NOT NULL,
        "courseId" uuid NOT NULL,
        "status" public.enrollments_status_enum DEFAULT 'active' NOT NULL,
        "completedAt" timestamp,
        "progress" integer DEFAULT 0 NOT NULL,
        "lastAccessedAt" timestamp,
        "paymentMethod" character varying(50) DEFAULT 'wallet' NOT NULL,
        "paidAmount" numeric(10,2),
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_enrollments" PRIMARY KEY ("id")
      )
    `);

    // -- payments
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "payments" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "studentId" uuid NOT NULL,
        "courseId" uuid NOT NULL,
        "enrollmentId" uuid,
        "amount" numeric(10,2) NOT NULL,
        "currency" character varying(3) DEFAULT 'USDT' NOT NULL,
        "status" public.payments_status_enum DEFAULT 'pending' NOT NULL,
        "stripePaymentIntentId" character varying(255) NOT NULL,
        "stripeCustomerId" character varying(255),
        "metadata" text,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_payments" PRIMARY KEY ("id")
      )
    `);

    // -- refresh_tokens
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "refresh_tokens" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "userId" uuid NOT NULL,
        "token" character varying NOT NULL,
        "expiresAt" timestamp NOT NULL,
        "revokedAt" timestamp,
        "replacedByTokenId" character varying,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_refresh_tokens" PRIMARY KEY ("id")
      )
    `);

    // -- email_otps
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "email_otps" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "userId" uuid NOT NULL,
        "otpCode" character varying(6) NOT NULL,
        "expiresAt" timestamp NOT NULL,
        "used" boolean DEFAULT false NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_email_otps" PRIMARY KEY ("id")
      )
    `);

    // -- wallet_transactions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "wallet_transactions" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "userId" uuid NOT NULL,
        "type" public.wallet_transactions_type_enum NOT NULL,
        "source" public.wallet_transactions_source_enum NOT NULL,
        "amount" numeric(10,2) NOT NULL,
        "balanceBefore" numeric(10,2) NOT NULL,
        "balanceAfter" numeric(10,2) NOT NULL,
        "referenceId" character varying(255),
        "description" text,
        "currency" public.wallet_transactions_currency_enum DEFAULT 'USDT' NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_wallet_transactions" PRIMARY KEY ("id")
      )
    `);

    // -- manual_payments
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "manual_payments" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "studentId" uuid NOT NULL,
        "bankId" uuid,
        "amount" numeric(10,2) NOT NULL,
        "currency" public.manual_payments_currency_enum DEFAULT 'USDT' NOT NULL,
        "network" character varying(50),
        "transactionId" character varying(255) NOT NULL,
        "screenshotUrl" character varying(500),
        "transactionDate" timestamp NOT NULL,
        "status" public.manual_payments_status_enum DEFAULT 'pending' NOT NULL,
        "rejectionReason" text,
        "reviewedBy" uuid,
        "reviewedAt" timestamp,
        "adminNotes" text,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_manual_payments" PRIMARY KEY ("id")
      )
    `);

    // -- instructor_earnings
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "instructor_earnings" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "instructorId" uuid NOT NULL,
        "courseId" uuid NOT NULL,
        "enrollmentId" uuid NOT NULL,
        "coursePrice" numeric(10,2) NOT NULL,
        "platformCommissionPercent" numeric(5,2) NOT NULL,
        "platformCommissionAmount" numeric(10,2) NOT NULL,
        "instructorEarning" numeric(10,2) NOT NULL,
        "status" public.instructor_earnings_status_enum DEFAULT 'pending' NOT NULL,
        "paidAt" timestamp,
        "availableAt" timestamp,
        "payoutId" uuid,
        "adjustedBy" uuid,
        "adjustmentReason" text,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_instructor_earnings" PRIMARY KEY ("id")
      )
    `);

    // -- instructor_payouts
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "instructor_payouts" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "instructorId" uuid NOT NULL,
        "amount" numeric(10,2) NOT NULL,
        "status" public.instructor_payouts_status_enum DEFAULT 'requested' NOT NULL,
        "paymentMethod" public.instructor_payouts_paymentmethod_enum,
        "paymentReference" character varying(500),
        "notes" text,
        "rejectionReason" text,
        "processedBy" uuid,
        "requestedAt" timestamp,
        "approvedAt" timestamp,
        "paidAt" timestamp,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        "deletedAt" timestamp,
        CONSTRAINT "PK_instructor_payouts" PRIMARY KEY ("id")
      )
    `);

    // -- instructor_commissions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "instructor_commissions" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "instructorId" uuid NOT NULL,
        "commissionRate" numeric(5,2) NOT NULL,
        "createdByAdminId" uuid NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_instructor_commissions" PRIMARY KEY ("id")
      )
    `);

    // -- instructor_profiles
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "instructor_profiles" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "userId" uuid NOT NULL,
        "displayName" character varying,
        "profilePhotoUrl" character varying,
        "headline" character varying,
        "shortBio" text,
        "aboutMe" text,
        "languages" text,
        "timezone" character varying,
        "location" character varying,
        "phoneNumber" character varying,
        "yearsOfExperience" integer,
        "skills" text,
        "industryBackground" character varying,
        "education" text,
        "certifications" text,
        "teachingFocus" character varying,
        "status" public.instructor_profiles_status_enum DEFAULT 'pending' NOT NULL,
        "approvedAt" timestamp,
        "coursesCreatedCount" integer DEFAULT 0 NOT NULL,
        "studentsTaughtCount" integer DEFAULT 0 NOT NULL,
        "averageRating" numeric(3,2),
        "totalReviews" integer DEFAULT 0 NOT NULL,
        "averageCompletionRate" numeric(5,2),
        "profileSlug" character varying,
        "linkedInUrl" text,
        "twitterUrl" text,
        "websiteUrl" text,
        "introVideoUrl" character varying,
        "featuredCourseIds" text,
        "testimonials" text,
        "payoutMethod" public.instructor_profiles_payoutmethod_enum,
        "payoutAccountId" character varying,
        "revenueSharePercentage" numeric(5,2),
        "payoutCurrency" character varying,
        "totalEarnings" numeric(10,2) DEFAULT 0 NOT NULL,
        "pendingEarnings" numeric(10,2) DEFAULT 0 NOT NULL,
        "paidOutAmount" numeric(10,2) DEFAULT 0 NOT NULL,
        "lastPayoutDate" timestamp,
        "legalName" character varying,
        "identityDocumentReference" character varying,
        "taxInformation" text,
        "agreementSigned" boolean DEFAULT false NOT NULL,
        "agreementSignedAt" timestamp,
        "verificationStatus" public.instructor_profiles_verificationstatus_enum DEFAULT 'pending' NOT NULL,
        "accountStatus" character varying,
        "lastLoginAt" timestamp,
        "twoFactorEnabled" boolean DEFAULT false NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_instructor_profiles" PRIMARY KEY ("id")
      )
    `);

    // -- admin_audit_logs
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admin_audit_logs" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "adminId" uuid NOT NULL,
        "action" public.admin_audit_logs_action_enum NOT NULL,
        "targetUserId" uuid,
        "targetEntityId" uuid,
        "description" text,
        "metadata" jsonb,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_admin_audit_logs" PRIMARY KEY ("id")
      )
    `);

    // -- system_settings
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "system_settings" (
        "key" character varying(200) NOT NULL,
        "value" text NOT NULL,
        "valueType" character varying(20) NOT NULL,
        "category" character varying(50) NOT NULL,
        "description" text,
        "isCritical" boolean DEFAULT false NOT NULL,
        "updatedBy" uuid,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_system_settings" PRIMARY KEY ("key")
      )
    `);

    // -- lesson_progress
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "lesson_progress" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "enrollmentId" uuid NOT NULL,
        "studentId" uuid NOT NULL,
        "lessonId" uuid NOT NULL,
        "status" public.lesson_progress_status_enum DEFAULT 'not_started' NOT NULL,
        "watchPercentage" integer DEFAULT 0 NOT NULL,
        "watchDurationSeconds" integer DEFAULT 0 NOT NULL,
        "startedAt" timestamp,
        "completedAt" timestamp,
        "lastAccessedAt" timestamp,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_lesson_progress" PRIMARY KEY ("id")
      )
    `);

    // -- user_sessions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_sessions" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "userId" uuid NOT NULL,
        "tokenHash" character varying(500) NOT NULL,
        "ipAddress" character varying(45),
        "userAgent" character varying(500),
        "isActive" boolean DEFAULT true NOT NULL,
        "expiresAt" timestamp,
        "lastActivityAt" timestamp,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_user_sessions" PRIMARY KEY ("id")
      )
    `);

    // -- student_notes
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "student_notes" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "studentId" uuid NOT NULL,
        "lessonId" uuid NOT NULL,
        "enrollmentId" uuid NOT NULL,
        "content" text NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_student_notes" PRIMARY KEY ("id")
      )
    `);

    // -- course_publish_requests
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "course_publish_requests" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "courseId" uuid NOT NULL,
        "instructorId" uuid NOT NULL,
        "status" public.course_publish_requests_status_enum DEFAULT 'pending' NOT NULL,
        "reviewedBy" uuid,
        "rejectionReason" text,
        "reviewedAt" timestamp,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_course_publish_requests" PRIMARY KEY ("id")
      )
    `);

    // -- course_ratings
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "course_ratings" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "courseId" uuid NOT NULL,
        "studentId" uuid NOT NULL,
        "rating" numeric(3,2) NOT NULL,
        "reviewText" text,
        "contentQuality" numeric(3,2),
        "clarity" numeric(3,2),
        "practicalValue" numeric(3,2),
        "overallSatisfaction" numeric(3,2),
        "isHidden" boolean DEFAULT false NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_course_ratings" PRIMARY KEY ("id")
      )
    `);

    // -- instructor_ratings
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "instructor_ratings" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "instructorId" uuid NOT NULL,
        "studentId" uuid NOT NULL,
        "rating" numeric(3,2) NOT NULL,
        "reviewText" text,
        "teachingClarity" numeric(3,2),
        "communication" numeric(3,2),
        "knowledge" numeric(3,2),
        "supportiveness" numeric(3,2),
        "isHidden" boolean DEFAULT false NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        "updatedAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_instructor_ratings" PRIMARY KEY ("id")
      )
    `);

    // -- ai_usage_logs
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_usage_logs" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "instructorId" uuid NOT NULL,
        "hourBucket" character varying(50) NOT NULL,
        "endpoint" character varying(50) NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_ai_usage_logs" PRIMARY KEY ("id")
      )
    `);

    // -- chat_sessions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "chat_sessions" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "student_id" uuid NOT NULL,
        "course_id" uuid NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_chat_sessions" PRIMARY KEY ("id")
      )
    `);

    // -- chat_messages
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "chat_messages" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "session_id" uuid NOT NULL,
        "role" character varying(20) NOT NULL,
        "message" text NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_chat_messages" PRIMARY KEY ("id")
      )
    `);

    // -- quizzes
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "quizzes" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "courseId" uuid NOT NULL,
        "lessonId" uuid,
        "isCourseQuiz" boolean DEFAULT false NOT NULL,
        "title" character varying(255) NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_quizzes" PRIMARY KEY ("id")
      )
    `);

    // -- quiz_questions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "quiz_questions" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "quizId" uuid NOT NULL,
        "type" public.quiz_questions_type_enum NOT NULL,
        "questionText" text NOT NULL,
        "correctAnswer" text NOT NULL,
        "order" integer DEFAULT 0 NOT NULL,
        CONSTRAINT "PK_quiz_questions" PRIMARY KEY ("id")
      )
    `);

    // -- quiz_options
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "quiz_options" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "questionId" uuid NOT NULL,
        "optionText" text NOT NULL,
        "isCorrect" boolean DEFAULT false NOT NULL,
        "order" integer DEFAULT 0 NOT NULL,
        CONSTRAINT "PK_quiz_options" PRIMARY KEY ("id")
      )
    `);

    // -- quiz_attempts
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "quiz_attempts" (
        "id" uuid DEFAULT public.uuid_generate_v4() NOT NULL,
        "quizId" uuid NOT NULL,
        "studentId" uuid NOT NULL,
        "enrollmentId" uuid NOT NULL,
        "answers" jsonb NOT NULL,
        "score" integer DEFAULT 0 NOT NULL,
        "totalQuestions" integer DEFAULT 0 NOT NULL,
        "submittedAt" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "PK_quiz_attempts" PRIMARY KEY ("id")
      )
    `);

    // ═══════════════════════════════════════════════════════════════════
    // 4. UNIQUE CONSTRAINTS
    // ═══════════════════════════════════════════════════════════════════
    await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "UQ_users_email" UNIQUE ("email")`);
    await queryRunner.query(`ALTER TABLE "categories" ADD CONSTRAINT "UQ_categories_slug" UNIQUE ("slug")`);
    await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "UQ_courses_slug" UNIQUE ("slug")`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD CONSTRAINT "UQ_refresh_tokens_token" UNIQUE ("token")`);
    await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "UQ_payments_stripe" UNIQUE ("stripePaymentIntentId")`);
    await queryRunner.query(`ALTER TABLE "manual_payments" ADD CONSTRAINT "UQ_manual_payments_txn" UNIQUE ("transactionId")`);
    await queryRunner.query(`ALTER TABLE "instructor_profiles" ADD CONSTRAINT "UQ_instructor_profiles_userId" UNIQUE ("userId")`);
    await queryRunner.query(`ALTER TABLE "instructor_profiles" ADD CONSTRAINT "UQ_instructor_profiles_slug" UNIQUE ("profileSlug")`);

    // ═══════════════════════════════════════════════════════════════════
    // 5. INDEXES
    // ═══════════════════════════════════════════════════════════════════

    // users
    await queryRunner.query(`CREATE INDEX "IDX_users_email" ON "users" ("email")`);
    await queryRunner.query(`CREATE INDEX "IDX_users_role" ON "users" ("role")`);
    await queryRunner.query(`CREATE INDEX "IDX_users_isActive" ON "users" ("isActive")`);
    await queryRunner.query(`CREATE INDEX "IDX_users_deletedAt" ON "users" ("deletedAt")`);

    // categories
    await queryRunner.query(`CREATE INDEX "IDX_categories_deletedAt" ON "categories" ("deletedAt")`);

    // courses
    await queryRunner.query(`CREATE INDEX "IDX_courses_instructorId" ON "courses" ("instructorId")`);
    await queryRunner.query(`CREATE INDEX "IDX_courses_categoryId" ON "courses" ("categoryId")`);
    await queryRunner.query(`CREATE INDEX "IDX_courses_status" ON "courses" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_courses_status_deletedAt" ON "courses" ("status", "deletedAt")`);
    await queryRunner.query(`CREATE INDEX "IDX_courses_deletedAt" ON "courses" ("deletedAt")`);

    // sections
    await queryRunner.query(`CREATE INDEX "IDX_sections_courseId" ON "sections" ("courseId")`);
    await queryRunner.query(`CREATE INDEX "IDX_sections_order" ON "sections" ("order")`);
    await queryRunner.query(`CREATE INDEX "IDX_sections_courseId_order" ON "sections" ("courseId", "order")`);
    await queryRunner.query(`CREATE INDEX "IDX_sections_deletedAt" ON "sections" ("deletedAt")`);

    // lessons
    await queryRunner.query(`CREATE INDEX "IDX_lessons_sectionId" ON "lessons" ("sectionId")`);
    await queryRunner.query(`CREATE INDEX "IDX_lessons_order" ON "lessons" ("order")`);
    await queryRunner.query(`CREATE INDEX "IDX_lessons_sectionId_order" ON "lessons" ("sectionId", "order")`);
    await queryRunner.query(`CREATE INDEX "IDX_lessons_deletedAt" ON "lessons" ("deletedAt")`);

    // enrollments
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_enrollments_studentId_courseId" ON "enrollments" ("studentId", "courseId")`);
    await queryRunner.query(`CREATE INDEX "IDX_enrollments_studentId" ON "enrollments" ("studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_enrollments_courseId" ON "enrollments" ("courseId")`);
    await queryRunner.query(`CREATE INDEX "IDX_enrollments_status" ON "enrollments" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_enrollments_studentId_status" ON "enrollments" ("studentId", "status")`);
    await queryRunner.query(`CREATE INDEX "IDX_enrollments_deletedAt" ON "enrollments" ("deletedAt")`);

    // payments
    await queryRunner.query(`CREATE INDEX "IDX_payments_studentId" ON "payments" ("studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_payments_courseId" ON "payments" ("courseId")`);
    await queryRunner.query(`CREATE INDEX "IDX_payments_enrollmentId" ON "payments" ("enrollmentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_payments_status" ON "payments" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_payments_stripe" ON "payments" ("stripePaymentIntentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_payments_createdAt" ON "payments" ("createdAt")`);
    await queryRunner.query(`CREATE INDEX "IDX_payments_deletedAt" ON "payments" ("deletedAt")`);

    // refresh_tokens
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_userId" ON "refresh_tokens" ("userId")`);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_expiresAt" ON "refresh_tokens" ("expiresAt")`);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_userId_deletedAt" ON "refresh_tokens" ("userId", "deletedAt")`);

    // wallet_transactions
    await queryRunner.query(`CREATE INDEX "IDX_wallet_transactions_userId" ON "wallet_transactions" ("userId")`);
    await queryRunner.query(`CREATE INDEX "IDX_wallet_transactions_type" ON "wallet_transactions" ("type")`);
    await queryRunner.query(`CREATE INDEX "IDX_wallet_transactions_source" ON "wallet_transactions" ("source")`);
    await queryRunner.query(`CREATE INDEX "IDX_wallet_transactions_referenceId" ON "wallet_transactions" ("referenceId")`);
    await queryRunner.query(`CREATE INDEX "IDX_wallet_transactions_createdAt" ON "wallet_transactions" ("createdAt")`);

    // manual_payments
    await queryRunner.query(`CREATE INDEX "IDX_manual_payments_studentId" ON "manual_payments" ("studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_manual_payments_status" ON "manual_payments" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_manual_payments_createdAt" ON "manual_payments" ("createdAt")`);
    await queryRunner.query(`CREATE INDEX "IDX_manual_payments_deletedAt" ON "manual_payments" ("deletedAt")`);

    // instructor_earnings
    await queryRunner.query(`CREATE INDEX "IDX_instructor_earnings_instructorId" ON "instructor_earnings" ("instructorId")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_earnings_courseId" ON "instructor_earnings" ("courseId")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_earnings_enrollmentId" ON "instructor_earnings" ("enrollmentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_earnings_status" ON "instructor_earnings" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_earnings_createdAt" ON "instructor_earnings" ("createdAt")`);

    // instructor_payouts
    await queryRunner.query(`CREATE INDEX "IDX_instructor_payouts_instructorId" ON "instructor_payouts" ("instructorId")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_payouts_status" ON "instructor_payouts" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_payouts_createdAt" ON "instructor_payouts" ("createdAt")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_payouts_deletedAt" ON "instructor_payouts" ("deletedAt")`);

    // instructor_commissions
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_instructor_commissions_instructorId" ON "instructor_commissions" ("instructorId")`);

    // instructor_profiles
    await queryRunner.query(`CREATE INDEX "IDX_instructor_profiles_status" ON "instructor_profiles" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_profiles_verificationStatus" ON "instructor_profiles" ("verificationStatus")`);

    // admin_audit_logs
    await queryRunner.query(`CREATE INDEX "IDX_admin_audit_logs_adminId" ON "admin_audit_logs" ("adminId")`);
    await queryRunner.query(`CREATE INDEX "IDX_admin_audit_logs_action" ON "admin_audit_logs" ("action")`);
    await queryRunner.query(`CREATE INDEX "IDX_admin_audit_logs_targetUserId" ON "admin_audit_logs" ("targetUserId")`);
    await queryRunner.query(`CREATE INDEX "IDX_admin_audit_logs_createdAt" ON "admin_audit_logs" ("createdAt")`);

    // system_settings
    await queryRunner.query(`CREATE INDEX "IDX_system_settings_category" ON "system_settings" ("category")`);

    // lesson_progress
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_lesson_progress_enrollmentId_lessonId" ON "lesson_progress" ("enrollmentId", "lessonId")`);
    await queryRunner.query(`CREATE INDEX "IDX_lesson_progress_enrollmentId" ON "lesson_progress" ("enrollmentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_lesson_progress_studentId" ON "lesson_progress" ("studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_lesson_progress_lessonId" ON "lesson_progress" ("lessonId")`);
    await queryRunner.query(`CREATE INDEX "IDX_lesson_progress_status" ON "lesson_progress" ("status")`);

    // user_sessions
    await queryRunner.query(`CREATE INDEX "IDX_user_sessions_userId" ON "user_sessions" ("userId")`);
    await queryRunner.query(`CREATE INDEX "IDX_user_sessions_isActive" ON "user_sessions" ("isActive")`);
    await queryRunner.query(`CREATE INDEX "IDX_user_sessions_ipAddress" ON "user_sessions" ("ipAddress")`);
    await queryRunner.query(`CREATE INDEX "IDX_user_sessions_createdAt" ON "user_sessions" ("createdAt")`);

    // student_notes
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_student_notes_studentId_lessonId" ON "student_notes" ("studentId", "lessonId")`);
    await queryRunner.query(`CREATE INDEX "IDX_student_notes_studentId" ON "student_notes" ("studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_student_notes_lessonId" ON "student_notes" ("lessonId")`);
    await queryRunner.query(`CREATE INDEX "IDX_student_notes_enrollmentId" ON "student_notes" ("enrollmentId")`);

    // course_publish_requests
    await queryRunner.query(`CREATE INDEX "IDX_course_publish_requests_courseId" ON "course_publish_requests" ("courseId")`);
    await queryRunner.query(`CREATE INDEX "IDX_course_publish_requests_instructorId" ON "course_publish_requests" ("instructorId")`);
    await queryRunner.query(`CREATE INDEX "IDX_course_publish_requests_status" ON "course_publish_requests" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_course_publish_requests_createdAt" ON "course_publish_requests" ("createdAt")`);

    // course_ratings
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_course_ratings_courseId_studentId" ON "course_ratings" ("courseId", "studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_course_ratings_courseId" ON "course_ratings" ("courseId")`);
    await queryRunner.query(`CREATE INDEX "IDX_course_ratings_studentId" ON "course_ratings" ("studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_course_ratings_isHidden" ON "course_ratings" ("isHidden")`);
    await queryRunner.query(`CREATE INDEX "IDX_course_ratings_createdAt" ON "course_ratings" ("createdAt")`);

    // instructor_ratings
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_instructor_ratings_instructorId_studentId" ON "instructor_ratings" ("instructorId", "studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_ratings_instructorId" ON "instructor_ratings" ("instructorId")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_ratings_studentId" ON "instructor_ratings" ("studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_ratings_isHidden" ON "instructor_ratings" ("isHidden")`);
    await queryRunner.query(`CREATE INDEX "IDX_instructor_ratings_createdAt" ON "instructor_ratings" ("createdAt")`);

    // ai_usage_logs
    await queryRunner.query(`CREATE INDEX "IDX_ai_usage_logs_instructorId_hourBucket" ON "ai_usage_logs" ("instructorId", "hourBucket")`);
    await queryRunner.query(`CREATE INDEX "IDX_ai_usage_logs_instructorId_createdAt" ON "ai_usage_logs" ("instructorId", "createdAt")`);

    // chat_sessions
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_chat_sessions_student_course" ON "chat_sessions" ("student_id", "course_id")`);

    // chat_messages
    await queryRunner.query(`CREATE INDEX "IDX_chat_messages_session_id" ON "chat_messages" ("session_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_chat_messages_session_createdAt" ON "chat_messages" ("session_id", "createdAt")`);

    // quizzes
    await queryRunner.query(`CREATE INDEX "IDX_quizzes_courseId" ON "quizzes" ("courseId")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_quizzes_lessonId" ON "quizzes" ("lessonId")`);

    // quiz_questions
    await queryRunner.query(`CREATE INDEX "IDX_quiz_questions_quizId" ON "quiz_questions" ("quizId")`);

    // quiz_options
    await queryRunner.query(`CREATE INDEX "IDX_quiz_options_questionId" ON "quiz_options" ("questionId")`);

    // quiz_attempts
    await queryRunner.query(`CREATE INDEX "IDX_quiz_attempts_quizId" ON "quiz_attempts" ("quizId")`);
    await queryRunner.query(`CREATE INDEX "IDX_quiz_attempts_studentId" ON "quiz_attempts" ("studentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_quiz_attempts_enrollmentId" ON "quiz_attempts" ("enrollmentId")`);
    await queryRunner.query(`CREATE INDEX "IDX_quiz_attempts_quizId_studentId" ON "quiz_attempts" ("quizId", "studentId")`);

    // ═══════════════════════════════════════════════════════════════════
    // 6. FOREIGN KEYS
    // ═══════════════════════════════════════════════════════════════════

    // courses
    await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_courses_instructorId" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE RESTRICT`);
    await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_courses_categoryId" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE SET NULL`);

    // sections
    await queryRunner.query(`ALTER TABLE "sections" ADD CONSTRAINT "FK_sections_courseId" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE`);

    // lessons
    await queryRunner.query(`ALTER TABLE "lessons" ADD CONSTRAINT "FK_lessons_sectionId" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE`);

    // enrollments
    await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_enrollments_studentId" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_enrollments_courseId" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE`);

    // payments
    await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_payments_studentId" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_payments_courseId" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_payments_enrollmentId" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE SET NULL`);

    // refresh_tokens
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_refresh_tokens_userId" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE`);

    // email_otps
    await queryRunner.query(`ALTER TABLE "email_otps" ADD CONSTRAINT "FK_email_otps_userId" FOREIGN KEY ("userId") REFERENCES "users"("id")`);

    // wallet_transactions
    await queryRunner.query(`ALTER TABLE "wallet_transactions" ADD CONSTRAINT "FK_wallet_transactions_userId" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE`);

    // manual_payments
    await queryRunner.query(`ALTER TABLE "manual_payments" ADD CONSTRAINT "FK_manual_payments_studentId" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "manual_payments" ADD CONSTRAINT "FK_manual_payments_bankId" FOREIGN KEY ("bankId") REFERENCES "banks"("id") ON DELETE RESTRICT`);
    await queryRunner.query(`ALTER TABLE "manual_payments" ADD CONSTRAINT "FK_manual_payments_reviewedBy" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id")`);

    // instructor_earnings
    await queryRunner.query(`ALTER TABLE "instructor_earnings" ADD CONSTRAINT "FK_instructor_earnings_instructorId" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "instructor_earnings" ADD CONSTRAINT "FK_instructor_earnings_courseId" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "instructor_earnings" ADD CONSTRAINT "FK_instructor_earnings_enrollmentId" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE`);

    // instructor_payouts
    await queryRunner.query(`ALTER TABLE "instructor_payouts" ADD CONSTRAINT "FK_instructor_payouts_instructorId" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE RESTRICT`);
    await queryRunner.query(`ALTER TABLE "instructor_payouts" ADD CONSTRAINT "FK_instructor_payouts_processedBy" FOREIGN KEY ("processedBy") REFERENCES "users"("id")`);

    // instructor_commissions
    await queryRunner.query(`ALTER TABLE "instructor_commissions" ADD CONSTRAINT "FK_instructor_commissions_instructorId" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "instructor_commissions" ADD CONSTRAINT "FK_instructor_commissions_createdByAdminId" FOREIGN KEY ("createdByAdminId") REFERENCES "users"("id") ON DELETE SET NULL`);

    // instructor_profiles
    await queryRunner.query(`ALTER TABLE "instructor_profiles" ADD CONSTRAINT "FK_instructor_profiles_userId" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE`);

    // admin_audit_logs
    await queryRunner.query(`ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "FK_admin_audit_logs_adminId" FOREIGN KEY ("adminId") REFERENCES "users"("id") ON DELETE SET NULL`);

    // lesson_progress
    await queryRunner.query(`ALTER TABLE "lesson_progress" ADD CONSTRAINT "FK_lesson_progress_enrollmentId" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "lesson_progress" ADD CONSTRAINT "FK_lesson_progress_studentId" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "lesson_progress" ADD CONSTRAINT "FK_lesson_progress_lessonId" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE`);

    // user_sessions
    await queryRunner.query(`ALTER TABLE "user_sessions" ADD CONSTRAINT "FK_user_sessions_userId" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE`);

    // student_notes
    await queryRunner.query(`ALTER TABLE "student_notes" ADD CONSTRAINT "FK_student_notes_studentId" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "student_notes" ADD CONSTRAINT "FK_student_notes_lessonId" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "student_notes" ADD CONSTRAINT "FK_student_notes_enrollmentId" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE`);

    // course_publish_requests
    await queryRunner.query(`ALTER TABLE "course_publish_requests" ADD CONSTRAINT "FK_course_publish_requests_courseId" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "course_publish_requests" ADD CONSTRAINT "FK_course_publish_requests_instructorId" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "course_publish_requests" ADD CONSTRAINT "FK_course_publish_requests_reviewedBy" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL`);

    // course_ratings
    await queryRunner.query(`ALTER TABLE "course_ratings" ADD CONSTRAINT "FK_course_ratings_courseId" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "course_ratings" ADD CONSTRAINT "FK_course_ratings_studentId" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE`);

    // instructor_ratings
    await queryRunner.query(`ALTER TABLE "instructor_ratings" ADD CONSTRAINT "FK_instructor_ratings_instructorId" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "instructor_ratings" ADD CONSTRAINT "FK_instructor_ratings_studentId" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE`);

    // ai_usage_logs
    await queryRunner.query(`ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "FK_ai_usage_logs_instructorId" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE CASCADE`);

    // chat_sessions
    await queryRunner.query(`ALTER TABLE "chat_sessions" ADD CONSTRAINT "FK_chat_sessions_student_id" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "chat_sessions" ADD CONSTRAINT "FK_chat_sessions_course_id" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE`);

    // chat_messages
    await queryRunner.query(`ALTER TABLE "chat_messages" ADD CONSTRAINT "FK_chat_messages_session_id" FOREIGN KEY ("session_id") REFERENCES "chat_sessions"("id") ON DELETE CASCADE`);

    // quizzes
    await queryRunner.query(`ALTER TABLE "quizzes" ADD CONSTRAINT "FK_quizzes_courseId" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "quizzes" ADD CONSTRAINT "FK_quizzes_lessonId" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE`);

    // quiz_questions
    await queryRunner.query(`ALTER TABLE "quiz_questions" ADD CONSTRAINT "FK_quiz_questions_quizId" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE CASCADE`);

    // quiz_options
    await queryRunner.query(`ALTER TABLE "quiz_options" ADD CONSTRAINT "FK_quiz_options_questionId" FOREIGN KEY ("questionId") REFERENCES "quiz_questions"("id") ON DELETE CASCADE`);

    // quiz_attempts
    await queryRunner.query(`ALTER TABLE "quiz_attempts" ADD CONSTRAINT "FK_quiz_attempts_quizId" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "quiz_attempts" ADD CONSTRAINT "FK_quiz_attempts_studentId" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(`ALTER TABLE "quiz_attempts" ADD CONSTRAINT "FK_quiz_attempts_enrollmentId" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop all tables in reverse dependency order
    const tables = [
      'email_otps',
      'admin_audit_logs',
      'ai_usage_logs',
      'chat_messages',
      'chat_sessions',
      'quiz_options',
      'quiz_questions',
      'quiz_attempts',
      'quizzes',
      'student_notes',
      'lesson_progress',
      'wallet_transactions',
      'instructor_earnings',
      'instructor_payouts',
      'instructor_commissions',
      'instructor_profiles',
      'course_ratings',
      'instructor_ratings',
      'course_publish_requests',
      'manual_payments',
      'payments',
      'enrollments',
      'lessons',
      'sections',
      'courses',
      'categories',
      'banks',
      'user_sessions',
      'refresh_tokens',
      'users',
      'system_settings',
    ];

    for (const table of tables) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}" CASCADE`);
    }

    // Drop all custom enum types
    const enums = await queryRunner.query(`
      SELECT typname FROM pg_type
      WHERE typtype = 'e'
      AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
    `);

    for (const e of enums) {
      await queryRunner.query(`DROP TYPE IF EXISTS "${e.typname}" CASCADE`);
    }
  }
}
