/**
 * Comprehensive seed script for Ulearn Academy
 * Creates demo data for Admin, Instructors, and Students
 *
 * Usage: npm run seed
 */

import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { resolve } from 'path';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

// Load environment variables
config({ path: resolve(__dirname, '../.env') });
config({ path: resolve(__dirname, '../.env.local') });

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uuid(): string {
  return crypto.randomUUID();
}

function slug(title: string, suffix?: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return suffix ? `${base}-${suffix}` : base;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

// ─── IDs (pre-generated for cross-referencing) ───────────────────────────────

// Users
const ADMIN_ID = uuid();
const SUPER_ADMIN_ID = uuid();
const INSTRUCTOR_1_ID = uuid();
const INSTRUCTOR_2_ID = uuid();
const INSTRUCTOR_3_ID = uuid();
const STUDENT_1_ID = uuid();
const STUDENT_2_ID = uuid();
const STUDENT_3_ID = uuid();
const STUDENT_4_ID = uuid();
const STUDENT_5_ID = uuid();

// Categories
const CAT_PROGRAMMING_ID = uuid();
const CAT_DESIGN_ID = uuid();
const CAT_BUSINESS_ID = uuid();
const CAT_DATA_SCIENCE_ID = uuid();
const CAT_LANGUAGE_ID = uuid();

// Courses (6 courses)
const COURSE_1_ID = uuid(); // Web Development Bootcamp
const COURSE_2_ID = uuid(); // UI/UX Design Mastery
const COURSE_3_ID = uuid(); // Python for Data Science
const COURSE_4_ID = uuid(); // Business Strategy
const COURSE_5_ID = uuid(); // React & Next.js
const COURSE_6_ID = uuid(); // Mobile App Development

// Sections (3-4 per course)
const sectionIds: Record<string, string[]> = {};
for (const cId of [COURSE_1_ID, COURSE_2_ID, COURSE_3_ID, COURSE_4_ID, COURSE_5_ID, COURSE_6_ID]) {
  sectionIds[cId] = [uuid(), uuid(), uuid(), uuid()];
}

// Enrollments
const ENROLL_1_ID = uuid(); // student1 → course1
const ENROLL_2_ID = uuid(); // student1 → course3
const ENROLL_3_ID = uuid(); // student2 → course1
const ENROLL_4_ID = uuid(); // student2 → course2
const ENROLL_5_ID = uuid(); // student3 → course5
const ENROLL_6_ID = uuid(); // student3 → course1
const ENROLL_7_ID = uuid(); // student4 → course4
const ENROLL_8_ID = uuid(); // student4 → course6
const ENROLL_9_ID = uuid(); // student5 → course2
const ENROLL_10_ID = uuid(); // student5 → course5

// Banks
const BANK_1_ID = uuid();
const BANK_2_ID = uuid();
const BANK_3_ID = uuid();

const DEFAULT_PROFILE = '/uploads/profile-images/profile.png';

// ─── Main Seed Function ──────────────────────────────────────────────────────

async function seed() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'godwithme',
    database: process.env.DB_NAME || 'nexus_lms_db',
  });

  try {
    await dataSource.initialize();
    console.log('✅ Connected to database');

    const qr = dataSource.createQueryRunner();

    // Check if data already exists — if so, clean up first
    const existingUsers = await qr.query(`SELECT COUNT(*) as count FROM "users" WHERE email LIKE '%@nexus-demo.com'`);
    if (parseInt(existingUsers[0].count) > 0) {
      console.log('🧹 Existing demo data found. Cleaning up...');
      const demoUserIds = await qr.query(`SELECT id FROM "users" WHERE email LIKE '%@nexus-demo.com'`);
      const ids = demoUserIds.map((u: any) => u.id);

      // Helper to run cleanup queries safely (ignore errors for missing tables/columns)
      const safeDelete = async (sql: string) => {
        try { await qr.query(sql); } catch { /* ignore */ }
      };

      if (ids.length > 0) {
        const idList = ids.map((id: string) => `'${id}'`).join(',');
        // Delete in dependency order — try both camelCase and snake_case column names
        await safeDelete(`DELETE FROM "quiz_attempts" WHERE "studentId" IN (${idList})`);
        await safeDelete(`DELETE FROM "quiz_attempts" WHERE "student_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "lesson_progress" WHERE "studentId" IN (${idList})`);
        await safeDelete(`DELETE FROM "lesson_progress" WHERE "student_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "student_notes" WHERE "studentId" IN (${idList})`);
        await safeDelete(`DELETE FROM "student_notes" WHERE "student_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "chat_messages" WHERE "sessionId" IN (SELECT id FROM "chat_sessions" WHERE "studentId" IN (${idList}))`);
        await safeDelete(`DELETE FROM "chat_messages" WHERE "session_id" IN (SELECT id FROM "chat_sessions" WHERE "student_id" IN (${idList}))`);
        await safeDelete(`DELETE FROM "chat_sessions" WHERE "studentId" IN (${idList})`);
        await safeDelete(`DELETE FROM "chat_sessions" WHERE "student_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "wallet_transactions" WHERE "userId" IN (${idList})`);
        await safeDelete(`DELETE FROM "wallet_transactions" WHERE "user_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "course_ratings" WHERE "studentId" IN (${idList})`);
        await safeDelete(`DELETE FROM "course_ratings" WHERE "student_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_ratings" WHERE "studentId" IN (${idList}) OR "instructorId" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_ratings" WHERE "student_id" IN (${idList}) OR "instructor_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_earnings" WHERE "instructorId" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_earnings" WHERE "instructor_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_commissions" WHERE "instructorId" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_commissions" WHERE "instructor_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_payouts" WHERE "instructorId" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_payouts" WHERE "instructor_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "manual_payments" WHERE "studentId" IN (${idList})`);
        await safeDelete(`DELETE FROM "manual_payments" WHERE "student_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "admin_audit_logs" WHERE "adminId" IN (${idList})`);
        await safeDelete(`DELETE FROM "admin_audit_logs" WHERE "admin_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "user_sessions" WHERE "userId" IN (${idList})`);
        await safeDelete(`DELETE FROM "user_sessions" WHERE "user_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "refresh_tokens" WHERE "userId" IN (${idList})`);
        await safeDelete(`DELETE FROM "refresh_tokens" WHERE "user_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "email_otps" WHERE "userId" IN (${idList})`);
        await safeDelete(`DELETE FROM "email_otps" WHERE "user_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "course_publish_requests" WHERE "instructorId" IN (${idList})`);
        await safeDelete(`DELETE FROM "course_publish_requests" WHERE "instructor_id" IN (${idList})`);
        // Delete quizzes for demo courses
        let demoCourseIds: any[] = [];
        try { demoCourseIds = await qr.query(`SELECT id FROM "courses" WHERE "instructorId" IN (${idList})`); } catch { /* ignore */ }
        if (demoCourseIds.length === 0) {
          try { demoCourseIds = await qr.query(`SELECT id FROM "courses" WHERE "instructor_id" IN (${idList})`); } catch { /* ignore */ }
        }
        if (demoCourseIds.length > 0) {
          const courseIdList = demoCourseIds.map((c: any) => `'${c.id}'`).join(',');
          await safeDelete(`DELETE FROM "quiz_options" WHERE "questionId" IN (SELECT id FROM "quiz_questions" WHERE "quizId" IN (SELECT id FROM "quizzes" WHERE "courseId" IN (${courseIdList})))`);
          await safeDelete(`DELETE FROM "quiz_options" WHERE "question_id" IN (SELECT id FROM "quiz_questions" WHERE "quiz_id" IN (SELECT id FROM "quizzes" WHERE "course_id" IN (${courseIdList})))`);
          await safeDelete(`DELETE FROM "quiz_questions" WHERE "quizId" IN (SELECT id FROM "quizzes" WHERE "courseId" IN (${courseIdList}))`);
          await safeDelete(`DELETE FROM "quiz_questions" WHERE "quiz_id" IN (SELECT id FROM "quizzes" WHERE "course_id" IN (${courseIdList}))`);
          await safeDelete(`DELETE FROM "quizzes" WHERE "courseId" IN (${courseIdList})`);
          await safeDelete(`DELETE FROM "quizzes" WHERE "course_id" IN (${courseIdList})`);
        }
        await safeDelete(`DELETE FROM "payments" WHERE "studentId" IN (${idList})`);
        await safeDelete(`DELETE FROM "payments" WHERE "student_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "enrollments" WHERE "studentId" IN (${idList})`);
        await safeDelete(`DELETE FROM "enrollments" WHERE "student_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_profiles" WHERE "userId" IN (${idList})`);
        await safeDelete(`DELETE FROM "instructor_profiles" WHERE "user_id" IN (${idList})`);
        // Delete lessons, sections, courses for demo instructors
        await safeDelete(`DELETE FROM "lessons" WHERE "sectionId" IN (SELECT id FROM "sections" WHERE "courseId" IN (SELECT id FROM "courses" WHERE "instructorId" IN (${idList})))`);
        await safeDelete(`DELETE FROM "lessons" WHERE "section_id" IN (SELECT id FROM "sections" WHERE "course_id" IN (SELECT id FROM "courses" WHERE "instructor_id" IN (${idList})))`);
        await safeDelete(`DELETE FROM "sections" WHERE "courseId" IN (SELECT id FROM "courses" WHERE "instructorId" IN (${idList}))`);
        await safeDelete(`DELETE FROM "sections" WHERE "course_id" IN (SELECT id FROM "courses" WHERE "instructor_id" IN (${idList}))`);
        await safeDelete(`DELETE FROM "courses" WHERE "instructorId" IN (${idList})`);
        await safeDelete(`DELETE FROM "courses" WHERE "instructor_id" IN (${idList})`);
        await safeDelete(`DELETE FROM "users" WHERE id IN (${idList})`);
        // Clean up demo categories
        await safeDelete(`DELETE FROM "categories" WHERE slug IN ('programming-development','design-creative','business-management','data-science-ai','language-communication')`);
        // Clean up demo banks
        await safeDelete(`DELETE FROM "banks" WHERE name IN ('KBZ Bank','USDT TRC20','Bangkok Bank') AND "accountHolder" LIKE '%Ulearn Academy%'`);
        await safeDelete(`DELETE FROM "banks" WHERE name IN ('KBZ Bank','USDT TRC20','Bangkok Bank') AND "account_holder" LIKE '%Ulearn Academy%'`);
      }
      console.log('   ✅ Cleanup complete\n');
    }

    console.log('🌱 Seeding demo data...\n');

    // ─── 1. USERS ──────────────────────────────────────────────────────
    console.log('👤 Creating users...');
    const passwordHash = await bcrypt.hash('Demo@123', 10);

    const users = [
      { id: SUPER_ADMIN_ID, email: 'superadmin@nexus-demo.com', fullName: 'Super Admin', role: 'super_admin', isEmailVerified: true, walletBalanceUSDT: 0 },
      { id: ADMIN_ID, email: 'admin@nexus-demo.com', fullName: 'Admin User', role: 'admin', isEmailVerified: true, walletBalanceUSDT: 0 },
      { id: INSTRUCTOR_1_ID, email: 'john.instructor@nexus-demo.com', fullName: 'John Smith', role: 'instructor', isEmailVerified: true, walletBalanceUSDT: 0 },
      { id: INSTRUCTOR_2_ID, email: 'sarah.instructor@nexus-demo.com', fullName: 'Sarah Johnson', role: 'instructor', isEmailVerified: true, walletBalanceUSDT: 0 },
      { id: INSTRUCTOR_3_ID, email: 'mike.instructor@nexus-demo.com', fullName: 'Mike Chen', role: 'instructor', isEmailVerified: true, walletBalanceUSDT: 0 },
      { id: STUDENT_1_ID, email: 'alice.student@nexus-demo.com', fullName: 'Alice Williams', role: 'student', isEmailVerified: true, walletBalanceMMK: 500000, walletBalanceUSDT: 150 },
      { id: STUDENT_2_ID, email: 'bob.student@nexus-demo.com', fullName: 'Bob Davis', role: 'student', isEmailVerified: true, walletBalanceMMK: 300000, walletBalanceUSDT: 100 },
      { id: STUDENT_3_ID, email: 'charlie.student@nexus-demo.com', fullName: 'Charlie Brown', role: 'student', isEmailVerified: true, walletBalanceMMK: 200000, walletBalanceUSDT: 75 },
      { id: STUDENT_4_ID, email: 'diana.student@nexus-demo.com', fullName: 'Diana Martinez', role: 'student', isEmailVerified: true, walletBalanceMMK: 150000, walletBalanceUSDT: 50 },
      { id: STUDENT_5_ID, email: 'evan.student@nexus-demo.com', fullName: 'Evan Taylor', role: 'student', isEmailVerified: true, walletBalanceMMK: 100000, walletBalanceUSDT: 30 },
    ];

    for (const u of users) {
      await qr.query(
        `INSERT INTO "users" (id, email, "passwordHash", "fullName", "profileImageUrl", role, "isEmailVerified", "isActive", "authProvider", "walletBalanceMMK", "walletBalanceBaht", "walletBalanceUSDT", "preferredCurrency", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, true, 'local', $8, 0, $9, 'USDT', $10, $10)`,
        [u.id, u.email, passwordHash, u.fullName, DEFAULT_PROFILE, u.role, u.isEmailVerified,
         (u as any).walletBalanceMMK || 0, u.walletBalanceUSDT, daysAgo(randomInt(30, 90))]
      );
    }
    console.log(`   ✅ Created ${users.length} users (password: Demo@123)`);

    // ─── 2. INSTRUCTOR PROFILES ────────────────────────────────────────
    console.log('🎓 Creating instructor profiles...');

    const instructorProfiles = [
      {
        id: uuid(), userId: INSTRUCTOR_1_ID, displayName: 'John Smith',
        headline: 'Senior Full-Stack Developer & Educator',
        shortBio: 'Over 10 years of experience in web development. Passionate about teaching the next generation of developers.',
        aboutMe: '<p>I\'m a senior full-stack developer with experience at companies like Google and Amazon. I\'ve been teaching online courses for 5 years and have helped over 50,000 students worldwide.</p><p>My courses focus on practical, real-world projects that prepare you for industry work.</p>',
        languages: 'English,Myanmar', timezone: 'Asia/Yangon', location: 'Yangon, Myanmar',
        yearsOfExperience: 10, skills: 'JavaScript,TypeScript,React,Node.js,Python,PostgreSQL',
        teachingFocus: 'Web Development', profileSlug: 'john-smith',
        status: 'approved', verificationStatus: 'verified',
        coursesCreatedCount: 2, studentsTaughtCount: 150, averageRating: 4.7, totalReviews: 45,
        totalEarnings: 5000, pendingEarnings: 800, paidOutAmount: 4200,
      },
      {
        id: uuid(), userId: INSTRUCTOR_2_ID, displayName: 'Sarah Johnson',
        headline: 'UI/UX Designer & Creative Director',
        shortBio: 'Award-winning designer with a passion for creating beautiful, user-centered experiences.',
        aboutMe: '<p>With 8 years in the design industry, I\'ve worked with startups and Fortune 500 companies. I believe great design is about solving problems elegantly.</p>',
        languages: 'English', timezone: 'Asia/Bangkok', location: 'Bangkok, Thailand',
        yearsOfExperience: 8, skills: 'Figma,Adobe XD,Sketch,UI Design,UX Research,Prototyping',
        teachingFocus: 'Design', profileSlug: 'sarah-johnson',
        status: 'approved', verificationStatus: 'verified',
        coursesCreatedCount: 2, studentsTaughtCount: 100, averageRating: 4.8, totalReviews: 30,
        totalEarnings: 3500, pendingEarnings: 600, paidOutAmount: 2900,
      },
      {
        id: uuid(), userId: INSTRUCTOR_3_ID, displayName: 'Mike Chen',
        headline: 'Data Scientist & AI Researcher',
        shortBio: 'PhD in Computer Science, specializing in machine learning and data analytics.',
        aboutMe: '<p>I hold a PhD from MIT and have published multiple papers in top AI conferences. My mission is to make data science accessible to everyone.</p>',
        languages: 'English,Chinese', timezone: 'Asia/Yangon', location: 'Mandalay, Myanmar',
        yearsOfExperience: 12, skills: 'Python,TensorFlow,PyTorch,SQL,R,Machine Learning',
        teachingFocus: 'Data Science & AI', profileSlug: 'mike-chen',
        status: 'approved', verificationStatus: 'verified',
        coursesCreatedCount: 2, studentsTaughtCount: 80, averageRating: 4.6, totalReviews: 25,
        totalEarnings: 2800, pendingEarnings: 400, paidOutAmount: 2400,
      },
    ];

    for (const p of instructorProfiles) {
      await qr.query(
        `INSERT INTO "instructor_profiles" (id, "userId", "displayName", "profilePhotoUrl", headline, "shortBio", "aboutMe", languages, timezone, location, "yearsOfExperience", skills, "teachingFocus", "profileSlug", status, "verificationStatus", "coursesCreatedCount", "studentsTaughtCount", "averageRating", "totalReviews", "totalEarnings", "pendingEarnings", "paidOutAmount", "agreementSigned", "twoFactorEnabled", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, true, false, $24, $24)`,
        [p.id, p.userId, p.displayName, DEFAULT_PROFILE, p.headline, p.shortBio, p.aboutMe,
         p.languages, p.timezone, p.location, p.yearsOfExperience, p.skills,
         p.teachingFocus, p.profileSlug, p.status, p.verificationStatus,
         p.coursesCreatedCount, p.studentsTaughtCount, p.averageRating, p.totalReviews,
         p.totalEarnings, p.pendingEarnings, p.paidOutAmount, daysAgo(90)]
      );
    }
    console.log(`   ✅ Created ${instructorProfiles.length} instructor profiles`);

    // ─── 3. CATEGORIES ─────────────────────────────────────────────────
    console.log('📂 Creating categories...');

    const categories = [
      { id: CAT_PROGRAMMING_ID, name: 'Programming & Development', slug: 'programming-development', description: 'Learn to code and build software applications' },
      { id: CAT_DESIGN_ID, name: 'Design & Creative', slug: 'design-creative', description: 'Master UI/UX design, graphic design, and creative tools' },
      { id: CAT_BUSINESS_ID, name: 'Business & Management', slug: 'business-management', description: 'Business strategy, marketing, and leadership skills' },
      { id: CAT_DATA_SCIENCE_ID, name: 'Data Science & AI', slug: 'data-science-ai', description: 'Machine learning, data analysis, and artificial intelligence' },
      { id: CAT_LANGUAGE_ID, name: 'Language & Communication', slug: 'language-communication', description: 'Foreign languages and professional communication skills' },
    ];

    for (const c of categories) {
      await qr.query(
        `INSERT INTO "categories" (id, name, slug, description, "isDeleted", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, false, $5, $5)`,
        [c.id, c.name, c.slug, c.description, daysAgo(120)]
      );
    }
    console.log(`   ✅ Created ${categories.length} categories`);

    // ─── 4. COURSES ────────────────────────────────────────────────────
    console.log('📚 Creating courses...');

    const courses = [
      {
        id: COURSE_1_ID, title: 'Complete Web Development Bootcamp 2025',
        slug: 'complete-web-development-bootcamp-2025',
        description: '<h2>Become a Full-Stack Web Developer</h2><p>This comprehensive bootcamp covers everything you need to become a professional web developer. From HTML & CSS basics to advanced React and Node.js.</p><ul><li>Build 15+ real-world projects</li><li>Learn HTML, CSS, JavaScript, React, Node.js</li><li>Database design with PostgreSQL</li><li>Deploy your applications</li></ul>',
        shortDescription: 'Master web development from scratch. Build real projects with HTML, CSS, JavaScript, React, and Node.js.',
        instructorId: INSTRUCTOR_1_ID, categoryId: CAT_PROGRAMMING_ID,
        status: 'published', featured: true,
        priceMMK: 150000, priceBaht: 1500, priceUSDT: 49.99,
        studentCount: 85, durationMinutes: 2400, rating: 4.7, reviewCount: 32,
      },
      {
        id: COURSE_2_ID, title: 'UI/UX Design Mastery: From Beginner to Expert',
        slug: 'ui-ux-design-mastery-beginner-to-expert',
        description: '<h2>Master UI/UX Design</h2><p>Learn the complete process of designing beautiful, user-friendly interfaces. This course covers design thinking, wireframing, prototyping, and user testing.</p><ul><li>Design thinking methodology</li><li>Figma mastery</li><li>User research & testing</li><li>Portfolio-worthy projects</li></ul>',
        shortDescription: 'Learn UI/UX design from scratch. Master Figma, design thinking, and create stunning user interfaces.',
        instructorId: INSTRUCTOR_2_ID, categoryId: CAT_DESIGN_ID,
        status: 'published', featured: true,
        priceMMK: 120000, priceBaht: 1200, priceUSDT: 39.99,
        studentCount: 65, durationMinutes: 1800, rating: 4.8, reviewCount: 28,
      },
      {
        id: COURSE_3_ID, title: 'Python for Data Science & Machine Learning',
        slug: 'python-data-science-machine-learning',
        description: '<h2>Data Science with Python</h2><p>Dive into the world of data science using Python. Learn pandas, NumPy, matplotlib, scikit-learn, and build real ML models.</p><ul><li>Python programming fundamentals</li><li>Data analysis with pandas</li><li>Machine learning algorithms</li><li>Real-world datasets</li></ul>',
        shortDescription: 'Master Python for data science. Learn pandas, NumPy, machine learning, and build predictive models.',
        instructorId: INSTRUCTOR_3_ID, categoryId: CAT_DATA_SCIENCE_ID,
        status: 'published', featured: true,
        priceMMK: 180000, priceBaht: 1800, priceUSDT: 59.99,
        studentCount: 55, durationMinutes: 2100, rating: 4.6, reviewCount: 20,
      },
      {
        id: COURSE_4_ID, title: 'Business Strategy & Entrepreneurship',
        slug: 'business-strategy-entrepreneurship',
        description: '<h2>Build & Scale Your Business</h2><p>Learn the fundamentals of business strategy, marketing, financial planning, and how to scale a startup from idea to profitable business.</p><ul><li>Business model canvas</li><li>Market analysis</li><li>Financial planning</li><li>Growth strategies</li></ul>',
        shortDescription: 'Learn business strategy, startup planning, marketing fundamentals, and how to scale your venture.',
        instructorId: INSTRUCTOR_2_ID, categoryId: CAT_BUSINESS_ID,
        status: 'published', featured: false,
        priceMMK: 100000, priceBaht: 1000, priceUSDT: 34.99,
        studentCount: 40, durationMinutes: 1500, rating: 4.5, reviewCount: 15,
      },
      {
        id: COURSE_5_ID, title: 'Modern React & Next.js - The Complete Guide',
        slug: 'modern-react-nextjs-complete-guide',
        description: '<h2>Master React & Next.js</h2><p>Build modern, production-ready web applications with React 19 and Next.js 15. Learn server components, app router, authentication, and deployment.</p><ul><li>React 19 features</li><li>Next.js 15 app router</li><li>Server & client components</li><li>Full-stack applications</li></ul>',
        shortDescription: 'Build production-ready apps with React 19 and Next.js 15. Server components, app router, and more.',
        instructorId: INSTRUCTOR_1_ID, categoryId: CAT_PROGRAMMING_ID,
        status: 'published', featured: true,
        priceMMK: 200000, priceBaht: 2000, priceUSDT: 69.99,
        studentCount: 70, durationMinutes: 2700, rating: 4.9, reviewCount: 38,
      },
      {
        id: COURSE_6_ID, title: 'Mobile App Development with React Native',
        slug: 'mobile-app-development-react-native',
        description: '<h2>Build Cross-Platform Mobile Apps</h2><p>Learn React Native and build beautiful, native mobile apps for iOS and Android from a single codebase.</p><ul><li>React Native fundamentals</li><li>Navigation & state management</li><li>Native APIs & device features</li><li>App store deployment</li></ul>',
        shortDescription: 'Build iOS and Android apps with React Native. Learn navigation, state management, and app deployment.',
        instructorId: INSTRUCTOR_3_ID, categoryId: CAT_PROGRAMMING_ID,
        status: 'published', featured: true,
        priceMMK: 160000, priceBaht: 1600, priceUSDT: 54.99,
        studentCount: 45, durationMinutes: 1900, rating: 4.5, reviewCount: 18,
      },
    ];

    for (const c of courses) {
      await qr.query(
        `INSERT INTO "courses" (id, title, slug, description, "shortDescription", "instructorId", "categoryId", status, featured, "priceMMK", "priceBaht", "priceUSDT", "studentCount", "durationMinutes", rating, "reviewCount", "aiGenerated", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, false, $17, $17)`,
        [c.id, c.title, c.slug, c.description, c.shortDescription, c.instructorId, c.categoryId,
         c.status, c.featured, c.priceMMK, c.priceBaht, c.priceUSDT,
         c.studentCount, c.durationMinutes, c.rating, c.reviewCount, daysAgo(randomInt(30, 80))]
      );
    }
    console.log(`   ✅ Created ${courses.length} courses`);

    // ─── 5. SECTIONS & LESSONS ─────────────────────────────────────────
    console.log('📖 Creating sections and lessons...');

    interface LessonData {
      title: string;
      type: 'video' | 'text';
      content: string;
      duration: number | null;
      isPreview: boolean;
    }

    interface SectionData {
      title: string;
      description: string;
      lessons: LessonData[];
    }

    const courseContent: Record<string, SectionData[]> = {
      [COURSE_1_ID]: [
        {
          title: 'Getting Started with Web Development',
          description: 'Set up your development environment and learn the basics of how the web works.',
          lessons: [
            { title: 'Welcome to the Course', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 5, isPreview: true },
            { title: 'How the Web Works', type: 'text', content: '<h2>How the Web Works</h2><p>The World Wide Web operates on a <strong>client-server model</strong>. When you type a URL in your browser:</p><ol><li>Your browser (client) sends an <strong>HTTP request</strong> to a server</li><li>The server processes the request and sends back an <strong>HTTP response</strong></li><li>Your browser renders the HTML, CSS, and JavaScript received</li></ol><h3>Key Concepts</h3><ul><li><strong>DNS</strong> - Translates domain names to IP addresses</li><li><strong>HTTP/HTTPS</strong> - Protocol for transferring web pages</li><li><strong>HTML</strong> - Structure of web pages</li><li><strong>CSS</strong> - Styling of web pages</li><li><strong>JavaScript</strong> - Interactivity and dynamic behavior</li></ul><p>Understanding these fundamentals is crucial before diving into coding.</p>', duration: null, isPreview: true },
            { title: 'Setting Up Your Development Environment', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 15, isPreview: false },
            { title: 'Your First HTML Page', type: 'text', content: '<h2>Creating Your First HTML Page</h2><p>HTML (HyperText Markup Language) is the backbone of every web page. Let\'s create your first page!</p><pre><code>&lt;!DOCTYPE html&gt;\n&lt;html lang="en"&gt;\n&lt;head&gt;\n  &lt;meta charset="UTF-8"&gt;\n  &lt;title&gt;My First Page&lt;/title&gt;\n&lt;/head&gt;\n&lt;body&gt;\n  &lt;h1&gt;Hello, World!&lt;/h1&gt;\n  &lt;p&gt;Welcome to web development.&lt;/p&gt;\n&lt;/body&gt;\n&lt;/html&gt;</code></pre><h3>Key HTML Elements</h3><ul><li><code>&lt;h1&gt;</code> to <code>&lt;h6&gt;</code> - Headings</li><li><code>&lt;p&gt;</code> - Paragraphs</li><li><code>&lt;a&gt;</code> - Links</li><li><code>&lt;img&gt;</code> - Images</li><li><code>&lt;div&gt;</code> - Container elements</li></ul>', duration: null, isPreview: false },
          ],
        },
        {
          title: 'CSS Fundamentals',
          description: 'Learn to style your web pages with CSS, including layouts and responsive design.',
          lessons: [
            { title: 'Introduction to CSS', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
            { title: 'CSS Selectors & Properties', type: 'text', content: '<h2>CSS Selectors & Properties</h2><p>CSS selectors determine which HTML elements your styles apply to.</p><h3>Common Selectors</h3><table><tr><th>Selector</th><th>Example</th><th>Description</th></tr><tr><td>Element</td><td><code>p { }</code></td><td>Selects all paragraphs</td></tr><tr><td>Class</td><td><code>.btn { }</code></td><td>Selects elements with class "btn"</td></tr><tr><td>ID</td><td><code>#header { }</code></td><td>Selects element with id "header"</td></tr></table><h3>Essential Properties</h3><ul><li><code>color</code> - Text color</li><li><code>background-color</code> - Background color</li><li><code>font-size</code> - Text size</li><li><code>margin</code> & <code>padding</code> - Spacing</li><li><code>display</code> - Layout mode (flex, grid, block)</li></ul>', duration: null, isPreview: false },
            { title: 'Flexbox Layout', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
            { title: 'CSS Grid & Responsive Design', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 30, isPreview: false },
          ],
        },
        {
          title: 'JavaScript Essentials',
          description: 'Master JavaScript fundamentals and DOM manipulation.',
          lessons: [
            { title: 'JavaScript Basics - Variables & Types', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
            { title: 'Functions & Control Flow', type: 'text', content: '<h2>Functions & Control Flow</h2><p>Functions are reusable blocks of code that perform specific tasks.</p><h3>Function Declaration</h3><pre><code>function greet(name) {\n  return `Hello, ${name}!`;\n}\n\n// Arrow function\nconst add = (a, b) => a + b;</code></pre><h3>Control Flow</h3><pre><code>// If/else\nif (score >= 90) {\n  grade = "A";\n} else if (score >= 80) {\n  grade = "B";\n} else {\n  grade = "C";\n}\n\n// For loop\nfor (let i = 0; i < 10; i++) {\n  console.log(i);\n}\n\n// Array methods\nconst numbers = [1, 2, 3, 4, 5];\nconst doubled = numbers.map(n => n * 2);\nconst evens = numbers.filter(n => n % 2 === 0);</code></pre>', duration: null, isPreview: false },
            { title: 'DOM Manipulation', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 30, isPreview: false },
            { title: 'Async JavaScript & APIs', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 35, isPreview: false },
          ],
        },
        {
          title: 'Backend with Node.js',
          description: 'Build server-side applications with Node.js and Express.',
          lessons: [
            { title: 'Introduction to Node.js', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
            { title: 'Building REST APIs with Express', type: 'text', content: '<h2>Building REST APIs with Express</h2><p>Express.js is the most popular web framework for Node.js. Let\'s build a REST API!</p><pre><code>const express = require("express");\nconst app = express();\n\napp.use(express.json());\n\nlet todos = [];\n\n// GET all todos\napp.get("/api/todos", (req, res) => {\n  res.json(todos);\n});\n\n// POST new todo\napp.post("/api/todos", (req, res) => {\n  const todo = { id: Date.now(), ...req.body };\n  todos.push(todo);\n  res.status(201).json(todo);\n});\n\napp.listen(3000, () => {\n  console.log("Server running on port 3000");\n});</code></pre><h3>REST Conventions</h3><ul><li><code>GET /items</code> - List all items</li><li><code>GET /items/:id</code> - Get single item</li><li><code>POST /items</code> - Create new item</li><li><code>PUT /items/:id</code> - Update item</li><li><code>DELETE /items/:id</code> - Delete item</li></ul>', duration: null, isPreview: false },
            { title: 'Database Integration with PostgreSQL', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 40, isPreview: false },
            { title: 'Authentication & Security', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 35, isPreview: false },
            { title: 'Deployment & DevOps Basics', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
      ],
      [COURSE_2_ID]: [
        {
          title: 'Introduction to UI/UX Design',
          description: 'Understand the fundamentals of user interface and user experience design.',
          lessons: [
            { title: 'What is UI/UX Design?', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 10, isPreview: true },
            { title: 'Design Thinking Process', type: 'text', content: '<h2>The Design Thinking Process</h2><p>Design thinking is a human-centered approach to innovation. It consists of 5 phases:</p><ol><li><strong>Empathize</strong> - Understand your users\' needs, pain points, and motivations through research</li><li><strong>Define</strong> - Clearly articulate the problem you\'re trying to solve</li><li><strong>Ideate</strong> - Brainstorm multiple creative solutions</li><li><strong>Prototype</strong> - Build quick, low-fidelity versions of your solutions</li><li><strong>Test</strong> - Validate your solutions with real users and iterate</li></ol><h3>Why Design Thinking Matters</h3><p>Companies that embrace design thinking see <strong>32% more revenue growth</strong> and <strong>56% higher shareholder returns</strong> compared to their peers.</p>', duration: null, isPreview: true },
            { title: 'Color Theory & Typography', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
        {
          title: 'Figma Masterclass',
          description: 'Master Figma - the industry-standard design tool.',
          lessons: [
            { title: 'Figma Interface Overview', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
            { title: 'Components & Design Systems', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 30, isPreview: false },
            { title: 'Auto Layout & Constraints', type: 'text', content: '<h2>Auto Layout in Figma</h2><p>Auto Layout is Figma\'s most powerful feature for responsive design. It allows frames to <strong>automatically resize</strong> based on their content.</p><h3>Key Properties</h3><ul><li><strong>Direction</strong> - Horizontal or Vertical stacking</li><li><strong>Spacing</strong> - Gap between child elements</li><li><strong>Padding</strong> - Internal spacing around content</li><li><strong>Alignment</strong> - How children are positioned</li><li><strong>Resizing</strong> - Hug contents, fill container, or fixed</li></ul><h3>Best Practices</h3><ul><li>Use Auto Layout on everything - buttons, cards, nav bars, entire pages</li><li>Combine with constraints for truly responsive components</li><li>Name your layers clearly for developer handoff</li></ul>', duration: null, isPreview: false },
            { title: 'Prototyping & Interactions', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
        {
          title: 'User Research & Testing',
          description: 'Learn how to conduct user research and usability testing.',
          lessons: [
            { title: 'User Research Methods', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
            { title: 'Creating User Personas', type: 'text', content: '<h2>Creating User Personas</h2><p>User personas are fictional characters that represent your target users. They help keep your design decisions user-centered.</p><h3>Persona Template</h3><ul><li><strong>Name & Photo</strong> - Give them a realistic identity</li><li><strong>Demographics</strong> - Age, occupation, location</li><li><strong>Goals</strong> - What are they trying to achieve?</li><li><strong>Pain Points</strong> - What frustrations do they face?</li><li><strong>Behaviors</strong> - How do they currently solve the problem?</li><li><strong>Quote</strong> - A representative statement</li></ul><p>Aim for 3-5 personas covering your main user segments.</p>', duration: null, isPreview: false },
            { title: 'Usability Testing Guide', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
      ],
      [COURSE_3_ID]: [
        {
          title: 'Python Programming Basics',
          description: 'Learn Python from scratch - variables, data types, functions, and more.',
          lessons: [
            { title: 'Why Python for Data Science?', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 8, isPreview: true },
            { title: 'Python Fundamentals', type: 'text', content: '<h2>Python Fundamentals</h2><p>Python is the most popular language for data science. Here are the essentials:</p><h3>Variables & Data Types</h3><pre><code># Numbers\nage = 25\npi = 3.14159\n\n# Strings\nname = "Alice"\n\n# Lists\nscores = [85, 92, 78, 95]\n\n# Dictionaries\nstudent = {"name": "Alice", "age": 25, "grade": "A"}\n\n# Boolean\nis_active = True</code></pre><h3>List Comprehensions</h3><pre><code># Powerful Python feature\nsquares = [x**2 for x in range(10)]\nevens = [x for x in range(20) if x % 2 == 0]</code></pre>', duration: null, isPreview: true },
            { title: 'Control Flow & Functions', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
        {
          title: 'Data Analysis with Pandas',
          description: 'Master pandas for data manipulation and analysis.',
          lessons: [
            { title: 'Introduction to Pandas', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
            { title: 'DataFrames & Series', type: 'text', content: '<h2>Pandas DataFrames & Series</h2><p>DataFrames are the core data structure in pandas - think of them as spreadsheets in Python.</p><pre><code>import pandas as pd\n\n# Create a DataFrame\ndf = pd.DataFrame({\n    "name": ["Alice", "Bob", "Charlie"],\n    "age": [25, 30, 35],\n    "salary": [50000, 60000, 70000]\n})\n\n# Basic operations\ndf.head()        # First 5 rows\ndf.describe()    # Statistics\ndf.info()        # Data types\n\n# Filtering\nhigh_salary = df[df["salary"] > 55000]\n\n# Grouping\navg_by_dept = df.groupby("department")["salary"].mean()</code></pre>', duration: null, isPreview: false },
            { title: 'Data Cleaning & Transformation', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 30, isPreview: false },
            { title: 'Data Visualization with Matplotlib', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
        {
          title: 'Machine Learning Fundamentals',
          description: 'Introduction to machine learning algorithms and scikit-learn.',
          lessons: [
            { title: 'What is Machine Learning?', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 15, isPreview: false },
            { title: 'Supervised vs Unsupervised Learning', type: 'text', content: '<h2>Types of Machine Learning</h2><h3>Supervised Learning</h3><p>The algorithm learns from <strong>labeled data</strong> - input-output pairs where the correct answer is known.</p><ul><li><strong>Classification</strong> - Predicting categories (spam/not spam, cat/dog)</li><li><strong>Regression</strong> - Predicting continuous values (house prices, temperatures)</li></ul><h3>Unsupervised Learning</h3><p>The algorithm finds patterns in <strong>unlabeled data</strong> without predefined answers.</p><ul><li><strong>Clustering</strong> - Grouping similar items (customer segments)</li><li><strong>Dimensionality Reduction</strong> - Simplifying complex data (PCA)</li></ul><h3>Common Algorithms</h3><table><tr><th>Algorithm</th><th>Type</th><th>Use Case</th></tr><tr><td>Linear Regression</td><td>Supervised</td><td>Price prediction</td></tr><tr><td>Random Forest</td><td>Supervised</td><td>Classification tasks</td></tr><tr><td>K-Means</td><td>Unsupervised</td><td>Customer segmentation</td></tr></table>', duration: null, isPreview: false },
            { title: 'Building Your First ML Model', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 35, isPreview: false },
            { title: 'Model Evaluation & Tuning', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 30, isPreview: false },
          ],
        },
      ],
      [COURSE_4_ID]: [
        {
          title: 'Business Fundamentals',
          description: 'Core concepts every entrepreneur needs to know.',
          lessons: [
            { title: 'The Entrepreneurial Mindset', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 12, isPreview: true },
            { title: 'Business Model Canvas', type: 'text', content: '<h2>The Business Model Canvas</h2><p>The Business Model Canvas is a strategic tool that helps you design and analyze your business model in a single page.</p><h3>9 Building Blocks</h3><ol><li><strong>Customer Segments</strong> - Who are your customers?</li><li><strong>Value Propositions</strong> - What value do you deliver?</li><li><strong>Channels</strong> - How do you reach customers?</li><li><strong>Customer Relationships</strong> - How do you interact?</li><li><strong>Revenue Streams</strong> - How do you make money?</li><li><strong>Key Resources</strong> - What do you need?</li><li><strong>Key Activities</strong> - What must you do?</li><li><strong>Key Partnerships</strong> - Who helps you?</li><li><strong>Cost Structure</strong> - What are your costs?</li></ol>', duration: null, isPreview: true },
            { title: 'Market Research & Validation', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
          ],
        },
        {
          title: 'Marketing & Growth',
          description: 'Learn digital marketing strategies to grow your business.',
          lessons: [
            { title: 'Digital Marketing Overview', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 18, isPreview: false },
            { title: 'Content Marketing Strategy', type: 'text', content: '<h2>Content Marketing Strategy</h2><p>Content marketing is about creating valuable content that attracts and retains your target audience.</p><h3>The Content Marketing Funnel</h3><ul><li><strong>Awareness (Top)</strong> - Blog posts, social media, videos</li><li><strong>Consideration (Middle)</strong> - Ebooks, webinars, case studies</li><li><strong>Decision (Bottom)</strong> - Free trials, demos, testimonials</li></ul><h3>Content Calendar Tips</h3><ul><li>Post consistently (2-3 times per week minimum)</li><li>Repurpose content across platforms</li><li>Focus on solving your audience\'s problems</li><li>Use data to optimize what works</li></ul>', duration: null, isPreview: false },
            { title: 'Social Media & Paid Advertising', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
        {
          title: 'Financial Planning',
          description: 'Master the financial side of running a business.',
          lessons: [
            { title: 'Financial Statements Explained', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 22, isPreview: false },
            { title: 'Pricing Strategies', type: 'text', content: '<h2>Pricing Strategies</h2><p>Your pricing strategy directly impacts revenue and market positioning.</p><h3>Common Pricing Models</h3><ul><li><strong>Cost-Plus</strong> - Add a markup to your costs</li><li><strong>Value-Based</strong> - Price based on perceived value</li><li><strong>Competitive</strong> - Match or undercut competitors</li><li><strong>Freemium</strong> - Free basic tier with paid upgrades</li><li><strong>Subscription</strong> - Recurring payments for ongoing access</li></ul><h3>Key Metrics</h3><ul><li><strong>CAC</strong> - Customer Acquisition Cost</li><li><strong>LTV</strong> - Customer Lifetime Value</li><li><strong>LTV:CAC Ratio</strong> - Should be at least 3:1</li></ul>', duration: null, isPreview: false },
            { title: 'Fundraising & Investment', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 28, isPreview: false },
          ],
        },
      ],
      [COURSE_5_ID]: [
        {
          title: 'React Fundamentals',
          description: 'Master React core concepts - components, state, props, and hooks.',
          lessons: [
            { title: 'Why React in 2025?', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 10, isPreview: true },
            { title: 'Components & JSX', type: 'text', content: '<h2>Components & JSX</h2><p>React applications are built from <strong>components</strong> - reusable pieces of UI that can have their own logic and appearance.</p><h3>Function Components</h3><pre><code>function Welcome({ name }) {\n  return (\n    &lt;div className="welcome"&gt;\n      &lt;h1&gt;Hello, {name}!&lt;/h1&gt;\n      &lt;p&gt;Welcome to our app.&lt;/p&gt;\n    &lt;/div&gt;\n  );\n}\n\n// Usage\n&lt;Welcome name="Alice" /&gt;</code></pre><h3>Key Concepts</h3><ul><li><strong>Props</strong> - Data passed from parent to child (read-only)</li><li><strong>State</strong> - Data managed within a component (mutable)</li><li><strong>JSX</strong> - HTML-like syntax for defining UI</li><li><strong>Hooks</strong> - Functions for adding features (useState, useEffect)</li></ul>', duration: null, isPreview: true },
            { title: 'State Management with Hooks', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 30, isPreview: false },
            { title: 'useEffect & Side Effects', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
        {
          title: 'Next.js App Router',
          description: 'Build full-stack applications with Next.js 15 app router.',
          lessons: [
            { title: 'Next.js Project Setup', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 15, isPreview: false },
            { title: 'Server vs Client Components', type: 'text', content: '<h2>Server vs Client Components</h2><p>Next.js 15 introduces a clear distinction between Server and Client Components.</p><h3>Server Components (Default)</h3><ul><li>Render on the server only</li><li>Can directly access databases and APIs</li><li>Cannot use browser APIs or event handlers</li><li>Reduce JavaScript sent to the browser</li></ul><pre><code>// This is a Server Component (default)\nasync function UserList() {\n  const users = await db.query("SELECT * FROM users");\n  return &lt;ul&gt;{users.map(u =&gt; &lt;li key={u.id}&gt;{u.name}&lt;/li&gt;)}&lt;/ul&gt;;\n}</code></pre><h3>Client Components</h3><pre><code>"use client"; // This directive makes it a Client Component\n\nimport { useState } from "react";\n\nfunction Counter() {\n  const [count, setCount] = useState(0);\n  return &lt;button onClick={() =&gt; setCount(c =&gt; c + 1)}&gt;{count}&lt;/button&gt;;\n}</code></pre>', duration: null, isPreview: false },
            { title: 'Dynamic Routes & Layouts', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
            { title: 'Data Fetching Patterns', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 30, isPreview: false },
          ],
        },
        {
          title: 'Authentication & Deployment',
          description: 'Add authentication and deploy your Next.js application.',
          lessons: [
            { title: 'Authentication with NextAuth', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 35, isPreview: false },
            { title: 'API Routes & Middleware', type: 'text', content: '<h2>API Routes & Middleware</h2><p>Next.js allows you to create API endpoints directly in your application.</p><h3>Route Handlers</h3><pre><code>// app/api/users/route.ts\nimport { NextResponse } from "next/server";\n\nexport async function GET() {\n  const users = await getUsers();\n  return NextResponse.json(users);\n}\n\nexport async function POST(request: Request) {\n  const body = await request.json();\n  const user = await createUser(body);\n  return NextResponse.json(user, { status: 201 });\n}</code></pre><h3>Middleware</h3><pre><code>// middleware.ts\nimport { NextResponse } from "next/server";\n\nexport function middleware(request) {\n  const token = request.cookies.get("token");\n  if (!token) {\n    return NextResponse.redirect(new URL("/login", request.url));\n  }\n  return NextResponse.next();\n}</code></pre>', duration: null, isPreview: false },
            { title: 'Deploying to Vercel', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
            { title: 'Performance Optimization', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
          ],
        },
      ],
      [COURSE_6_ID]: [
        {
          title: 'React Native Basics',
          description: 'Get started with React Native development for iOS and Android.',
          lessons: [
            { title: 'Introduction to React Native', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 12, isPreview: true },
            { title: 'Core Components', type: 'text', content: '<h2>React Native Core Components</h2><p>React Native uses native components instead of HTML elements.</p><h3>Key Components</h3><pre><code>import { View, Text, Image, ScrollView, TouchableOpacity } from "react-native";\n\nfunction App() {\n  return (\n    &lt;ScrollView&gt;\n      &lt;View style={styles.container}&gt;\n        &lt;Text style={styles.title}&gt;Hello React Native!&lt;/Text&gt;\n        &lt;Image source={{ uri: "https://example.com/photo.jpg" }} /&gt;\n        &lt;TouchableOpacity onPress={() =&gt; alert("Pressed!")}&gt;\n          &lt;Text&gt;Click Me&lt;/Text&gt;\n        &lt;/TouchableOpacity&gt;\n      &lt;/View&gt;\n    &lt;/ScrollView&gt;\n  );\n}</code></pre><h3>HTML → React Native Mapping</h3><ul><li><code>&lt;div&gt;</code> → <code>&lt;View&gt;</code></li><li><code>&lt;p&gt;</code> / <code>&lt;span&gt;</code> → <code>&lt;Text&gt;</code></li><li><code>&lt;img&gt;</code> → <code>&lt;Image&gt;</code></li><li><code>&lt;button&gt;</code> → <code>&lt;TouchableOpacity&gt;</code></li><li><code>&lt;input&gt;</code> → <code>&lt;TextInput&gt;</code></li></ul>', duration: null, isPreview: true },
            { title: 'Styling with StyleSheet', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
          ],
        },
        {
          title: 'Navigation & State',
          description: 'Implement navigation patterns and state management.',
          lessons: [
            { title: 'React Navigation Setup', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
            { title: 'Stack, Tab & Drawer Navigation', type: 'text', content: '<h2>Navigation Patterns</h2><p>React Navigation provides three main navigation patterns:</p><h3>Stack Navigation</h3><p>Pages stacked on top of each other (like a deck of cards). The user pushes and pops screens.</p><h3>Tab Navigation</h3><p>Bottom tabs for switching between main sections. Most common in social media apps.</p><h3>Drawer Navigation</h3><p>Side menu that slides in from the left or right. Great for settings and secondary navigation.</p><h3>Combining Navigators</h3><pre><code>// Common pattern: Tabs with Stacks inside\nfunction App() {\n  return (\n    &lt;Tab.Navigator&gt;\n      &lt;Tab.Screen name="Home" component={HomeStack} /&gt;\n      &lt;Tab.Screen name="Search" component={SearchStack} /&gt;\n      &lt;Tab.Screen name="Profile" component={ProfileStack} /&gt;\n    &lt;/Tab.Navigator&gt;\n  );\n}</code></pre>', duration: null, isPreview: false },
            { title: 'Global State with Context API', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 20, isPreview: false },
          ],
        },
        {
          title: 'Native Features & Deployment',
          description: 'Access device APIs and deploy your app to stores.',
          lessons: [
            { title: 'Camera, Location & Permissions', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 30, isPreview: false },
            { title: 'Push Notifications', type: 'video', content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 25, isPreview: false },
            { title: 'Building & Publishing to App Stores', type: 'text', content: '<h2>Publishing to App Stores</h2><h3>iOS (App Store)</h3><ol><li>Create an Apple Developer account ($99/year)</li><li>Configure app signing certificates</li><li>Build the release version: <code>npx react-native run-ios --configuration Release</code></li><li>Upload via Xcode or Transporter</li><li>Submit for App Store Review (1-3 days)</li></ol><h3>Android (Google Play)</h3><ol><li>Create a Google Play Developer account ($25 one-time)</li><li>Generate a signed APK/AAB</li><li>Upload to Google Play Console</li><li>Fill in store listing details</li><li>Submit for review (typically a few hours)</li></ol><h3>Tips</h3><ul><li>Test on real devices before submitting</li><li>Prepare screenshots for all required sizes</li><li>Write compelling descriptions with keywords</li></ul>', duration: null, isPreview: false },
          ],
        },
      ],
    };

    let totalSections = 0;
    let totalLessons = 0;

    for (const [courseId, sections] of Object.entries(courseContent)) {
      const secIds = sectionIds[courseId];
      for (let si = 0; si < sections.length; si++) {
        const section = sections[si];
        const secId = secIds[si];

        await qr.query(
          `INSERT INTO "sections" (id, title, description, "order", "isPublished", "isLocked", "courseId", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, $4, true, false, $5, $6, $6)`,
          [secId, section.title, section.description, si + 1, courseId, daysAgo(randomInt(20, 70))]
        );
        totalSections++;

        for (let li = 0; li < section.lessons.length; li++) {
          const lesson = section.lessons[li];
          await qr.query(
            `INSERT INTO "lessons" (id, title, type, content, "order", duration, "isPublished", "isPreview", "sectionId", "createdAt", "updatedAt")
             VALUES ($1, $2, $3, $4, $5, $6, true, $7, $8, $9, $9)`,
            [uuid(), lesson.title, lesson.type, lesson.content, li + 1, lesson.duration, lesson.isPreview, secId, daysAgo(randomInt(15, 65))]
          );
          totalLessons++;
        }
      }
    }
    console.log(`   ✅ Created ${totalSections} sections and ${totalLessons} lessons`);

    // ─── 6. ENROLLMENTS ────────────────────────────────────────────────
    console.log('📝 Creating enrollments...');

    const enrollments = [
      { id: ENROLL_1_ID, studentId: STUDENT_1_ID, courseId: COURSE_1_ID, status: 'active', progress: 65, paidAmount: 49.99, daysAgo: 45 },
      { id: ENROLL_2_ID, studentId: STUDENT_1_ID, courseId: COURSE_3_ID, status: 'active', progress: 30, paidAmount: 59.99, daysAgo: 20 },
      { id: ENROLL_3_ID, studentId: STUDENT_2_ID, courseId: COURSE_1_ID, status: 'completed', progress: 100, paidAmount: 49.99, daysAgo: 60 },
      { id: ENROLL_4_ID, studentId: STUDENT_2_ID, courseId: COURSE_2_ID, status: 'active', progress: 45, paidAmount: 39.99, daysAgo: 30 },
      { id: ENROLL_5_ID, studentId: STUDENT_3_ID, courseId: COURSE_5_ID, status: 'active', progress: 80, paidAmount: 69.99, daysAgo: 50 },
      { id: ENROLL_6_ID, studentId: STUDENT_3_ID, courseId: COURSE_1_ID, status: 'active', progress: 20, paidAmount: 49.99, daysAgo: 10 },
      { id: ENROLL_7_ID, studentId: STUDENT_4_ID, courseId: COURSE_4_ID, status: 'active', progress: 55, paidAmount: 34.99, daysAgo: 35 },
      { id: ENROLL_8_ID, studentId: STUDENT_4_ID, courseId: COURSE_6_ID, status: 'active', progress: 10, paidAmount: 54.99, daysAgo: 5 },
      { id: ENROLL_9_ID, studentId: STUDENT_5_ID, courseId: COURSE_2_ID, status: 'completed', progress: 100, paidAmount: 39.99, daysAgo: 55 },
      { id: ENROLL_10_ID, studentId: STUDENT_5_ID, courseId: COURSE_5_ID, status: 'active', progress: 40, paidAmount: 69.99, daysAgo: 25 },
    ];

    for (const e of enrollments) {
      const completedAt = e.status === 'completed' ? daysAgo(e.daysAgo - 10) : null;
      await qr.query(
        `INSERT INTO "enrollments" (id, "studentId", "courseId", status, progress, "completedAt", "lastAccessedAt", "paymentMethod", "paidAmount", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'wallet', $8, $9, $9)`,
        [e.id, e.studentId, e.courseId, e.status, e.progress, completedAt, daysAgo(randomInt(0, 3)), e.paidAmount, daysAgo(e.daysAgo)]
      );
    }
    console.log(`   ✅ Created ${enrollments.length} enrollments`);

    // ─── 7. BANKS ──────────────────────────────────────────────────────
    console.log('🏦 Creating banks...');

    const banks = [
      { id: BANK_1_ID, name: 'KBZ Bank', accountNumber: '09-123-456-789', accountHolder: 'Ulearn Academy Co., Ltd', currency: 'MMK', description: 'KBZ Pay or Bank Transfer' },
      { id: BANK_2_ID, name: 'USDT TRC20', accountNumber: 'TXyz1234567890abcdef1234567890abcdef', accountHolder: 'Ulearn Academy', currency: 'USDT', network: 'TRC20', description: 'USDT via Tron network' },
      { id: BANK_3_ID, name: 'Bangkok Bank', accountNumber: '123-4-56789-0', accountHolder: 'Ulearn Academy Thailand', currency: 'Baht', description: 'Thai Baht bank transfer' },
    ];

    for (const b of banks) {
      await qr.query(
        `INSERT INTO "banks" (id, name, "accountNumber", "accountHolder", currency, network, description, "isActive", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $8)`,
        [b.id, b.name, b.accountNumber, b.accountHolder, b.currency, (b as any).network || null, b.description, daysAgo(100)]
      );
    }
    console.log(`   ✅ Created ${banks.length} banks`);

    // ─── 8. MANUAL PAYMENTS (Top-ups) ──────────────────────────────────
    console.log('💰 Creating manual payments...');

    const manualPayments = [
      { studentId: STUDENT_1_ID, bankId: BANK_2_ID, amount: 100, currency: 'USDT', transactionId: `TXN-${Date.now()}-001`, status: 'approved', daysAgo: 40 },
      { studentId: STUDENT_1_ID, bankId: BANK_1_ID, amount: 500000, currency: 'MMK', transactionId: `TXN-${Date.now()}-002`, status: 'approved', daysAgo: 35 },
      { studentId: STUDENT_2_ID, bankId: BANK_2_ID, amount: 150, currency: 'USDT', transactionId: `TXN-${Date.now()}-003`, status: 'approved', daysAgo: 50 },
      { studentId: STUDENT_3_ID, bankId: BANK_1_ID, amount: 200000, currency: 'MMK', transactionId: `TXN-${Date.now()}-004`, status: 'approved', daysAgo: 45 },
      { studentId: STUDENT_4_ID, bankId: BANK_2_ID, amount: 50, currency: 'USDT', transactionId: `TXN-${Date.now()}-005`, status: 'pending', daysAgo: 2 },
      { studentId: STUDENT_5_ID, bankId: BANK_3_ID, amount: 3000, currency: 'Baht', transactionId: `TXN-${Date.now()}-006`, status: 'rejected', daysAgo: 15, rejectionReason: 'Screenshot unclear, please resubmit' },
    ];

    for (const mp of manualPayments) {
      const reviewedAt = mp.status !== 'pending' ? daysAgo(mp.daysAgo - 1) : null;
      const reviewedBy = mp.status !== 'pending' ? ADMIN_ID : null;
      await qr.query(
        `INSERT INTO "manual_payments" (id, "studentId", "bankId", amount, currency, "transactionId", status, "rejectionReason", "reviewedBy", "reviewedAt", "transactionDate", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11, $11)`,
        [uuid(), mp.studentId, mp.bankId, mp.amount, mp.currency, mp.transactionId, mp.status,
         (mp as any).rejectionReason || null, reviewedBy, reviewedAt, daysAgo(mp.daysAgo)]
      );
    }
    console.log(`   ✅ Created ${manualPayments.length} manual payments`);

    // ─── 9. COURSE RATINGS ─────────────────────────────────────────────
    console.log('⭐ Creating course ratings...');

    const courseRatings = [
      { courseId: COURSE_1_ID, studentId: STUDENT_2_ID, rating: 5.0, reviewText: 'Absolutely amazing course! John explains everything so clearly. The projects were challenging but very rewarding. Highly recommend for anyone starting web development.', contentQuality: 5.0, clarity: 5.0, practicalValue: 5.0, overallSatisfaction: 5.0 },
      { courseId: COURSE_1_ID, studentId: STUDENT_1_ID, rating: 4.5, reviewText: 'Great course with lots of practical examples. The Node.js section could use a bit more depth, but overall excellent value.', contentQuality: 4.5, clarity: 4.5, practicalValue: 4.5, overallSatisfaction: 4.5 },
      { courseId: COURSE_2_ID, studentId: STUDENT_5_ID, rating: 5.0, reviewText: 'Sarah is an incredible teacher! I went from knowing nothing about design to creating professional-level mockups. The Figma tutorials are top-notch.', contentQuality: 5.0, clarity: 5.0, practicalValue: 5.0, overallSatisfaction: 5.0 },
      { courseId: COURSE_2_ID, studentId: STUDENT_2_ID, rating: 4.5, reviewText: 'Very well-structured course. The user research section was eye-opening. I feel much more confident in my design skills now.', contentQuality: 4.5, clarity: 5.0, practicalValue: 4.0, overallSatisfaction: 4.5 },
      { courseId: COURSE_3_ID, studentId: STUDENT_1_ID, rating: 4.5, reviewText: 'Mike makes complex topics easy to understand. The hands-on projects with real datasets were the highlight for me.', contentQuality: 4.5, clarity: 4.5, practicalValue: 5.0, overallSatisfaction: 4.5 },
      { courseId: COURSE_5_ID, studentId: STUDENT_3_ID, rating: 5.0, reviewText: 'The best React/Next.js course out there! The server components explanation was crystal clear. Already using what I learned at work.', contentQuality: 5.0, clarity: 5.0, practicalValue: 5.0, overallSatisfaction: 5.0 },
      { courseId: COURSE_5_ID, studentId: STUDENT_5_ID, rating: 4.8, reviewText: 'Comprehensive and up-to-date. Loved the real-world project approach. John is a fantastic instructor.', contentQuality: 5.0, clarity: 4.5, practicalValue: 5.0, overallSatisfaction: 5.0 },
      { courseId: COURSE_4_ID, studentId: STUDENT_4_ID, rating: 4.0, reviewText: 'Good overview of business fundamentals. The marketing section was particularly useful. Would love more case studies.', contentQuality: 4.0, clarity: 4.0, practicalValue: 4.0, overallSatisfaction: 4.0 },
      { courseId: COURSE_6_ID, studentId: STUDENT_4_ID, rating: 4.5, reviewText: 'Great introduction to mobile development. The navigation section was very helpful. Looking forward to building my first app!', contentQuality: 4.5, clarity: 4.5, practicalValue: 4.5, overallSatisfaction: 4.5 },
    ];

    for (const cr of courseRatings) {
      await qr.query(
        `INSERT INTO "course_ratings" (id, "courseId", "studentId", rating, "reviewText", "contentQuality", clarity, "practicalValue", "overallSatisfaction", "isHidden", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, $10, $10)`,
        [uuid(), cr.courseId, cr.studentId, cr.rating, cr.reviewText, cr.contentQuality, cr.clarity, cr.practicalValue, cr.overallSatisfaction, daysAgo(randomInt(5, 30))]
      );
    }
    console.log(`   ✅ Created ${courseRatings.length} course ratings`);

    // ─── 10. INSTRUCTOR RATINGS ────────────────────────────────────────
    console.log('🌟 Creating instructor ratings...');

    const instructorRatings = [
      { instructorId: INSTRUCTOR_1_ID, studentId: STUDENT_1_ID, rating: 4.8, reviewText: 'John is an excellent teacher. Very patient and explains things clearly.', teachingClarity: 5.0, communication: 4.5, knowledge: 5.0, supportiveness: 5.0 },
      { instructorId: INSTRUCTOR_1_ID, studentId: STUDENT_2_ID, rating: 5.0, reviewText: 'Best instructor I have had. Responds to questions quickly and really cares about student success.', teachingClarity: 5.0, communication: 5.0, knowledge: 5.0, supportiveness: 5.0 },
      { instructorId: INSTRUCTOR_2_ID, studentId: STUDENT_5_ID, rating: 5.0, reviewText: 'Sarah has an amazing ability to break down complex design concepts into simple steps.', teachingClarity: 5.0, communication: 5.0, knowledge: 5.0, supportiveness: 5.0 },
      { instructorId: INSTRUCTOR_3_ID, studentId: STUDENT_1_ID, rating: 4.5, reviewText: 'Mike is very knowledgeable. His academic background really shows in the depth of the content.', teachingClarity: 4.5, communication: 4.0, knowledge: 5.0, supportiveness: 4.5 },
    ];

    for (const ir of instructorRatings) {
      await qr.query(
        `INSERT INTO "instructor_ratings" (id, "instructorId", "studentId", rating, "reviewText", "teachingClarity", communication, knowledge, supportiveness, "isHidden", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, $10, $10)`,
        [uuid(), ir.instructorId, ir.studentId, ir.rating, ir.reviewText, ir.teachingClarity, ir.communication, ir.knowledge, ir.supportiveness, daysAgo(randomInt(5, 30))]
      );
    }
    console.log(`   ✅ Created ${instructorRatings.length} instructor ratings`);

    // ─── 11. INSTRUCTOR EARNINGS ───────────────────────────────────────
    console.log('💵 Creating instructor earnings...');

    const instructorEarnings = [
      { instructorId: INSTRUCTOR_1_ID, courseId: COURSE_1_ID, enrollmentId: ENROLL_1_ID, coursePrice: 49.99, commissionPercent: 20, status: 'paid' },
      { instructorId: INSTRUCTOR_1_ID, courseId: COURSE_1_ID, enrollmentId: ENROLL_3_ID, coursePrice: 49.99, commissionPercent: 20, status: 'paid' },
      { instructorId: INSTRUCTOR_1_ID, courseId: COURSE_1_ID, enrollmentId: ENROLL_6_ID, coursePrice: 49.99, commissionPercent: 20, status: 'pending' },
      { instructorId: INSTRUCTOR_1_ID, courseId: COURSE_5_ID, enrollmentId: ENROLL_5_ID, coursePrice: 69.99, commissionPercent: 20, status: 'paid' },
      { instructorId: INSTRUCTOR_1_ID, courseId: COURSE_5_ID, enrollmentId: ENROLL_10_ID, coursePrice: 69.99, commissionPercent: 20, status: 'pending' },
      { instructorId: INSTRUCTOR_2_ID, courseId: COURSE_2_ID, enrollmentId: ENROLL_4_ID, coursePrice: 39.99, commissionPercent: 25, status: 'paid' },
      { instructorId: INSTRUCTOR_2_ID, courseId: COURSE_2_ID, enrollmentId: ENROLL_9_ID, coursePrice: 39.99, commissionPercent: 25, status: 'paid' },
      { instructorId: INSTRUCTOR_2_ID, courseId: COURSE_4_ID, enrollmentId: ENROLL_7_ID, coursePrice: 34.99, commissionPercent: 25, status: 'pending' },
      { instructorId: INSTRUCTOR_3_ID, courseId: COURSE_3_ID, enrollmentId: ENROLL_2_ID, coursePrice: 59.99, commissionPercent: 20, status: 'pending' },
      { instructorId: INSTRUCTOR_3_ID, courseId: COURSE_6_ID, enrollmentId: ENROLL_8_ID, coursePrice: 54.99, commissionPercent: 20, status: 'pending' },
    ];

    for (const ie of instructorEarnings) {
      const commissionAmount = +(ie.coursePrice * ie.commissionPercent / 100).toFixed(2);
      const instructorEarning = +(ie.coursePrice - commissionAmount).toFixed(2);
      await qr.query(
        `INSERT INTO "instructor_earnings" (id, "instructorId", "courseId", "enrollmentId", "coursePrice", "platformCommissionPercent", "platformCommissionAmount", "instructorEarning", status, "paidAt", "createdAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [uuid(), ie.instructorId, ie.courseId, ie.enrollmentId, ie.coursePrice, ie.commissionPercent, commissionAmount, instructorEarning, ie.status,
         ie.status === 'paid' ? daysAgo(randomInt(1, 20)) : null, daysAgo(randomInt(5, 50))]
      );
    }
    console.log(`   ✅ Created ${instructorEarnings.length} instructor earnings`);

    // ─── 12. INSTRUCTOR COMMISSIONS ────────────────────────────────────
    console.log('📊 Creating instructor commissions...');

    const commissions = [
      { instructorId: INSTRUCTOR_1_ID, commissionRate: 20 },
      { instructorId: INSTRUCTOR_2_ID, commissionRate: 25 },
      { instructorId: INSTRUCTOR_3_ID, commissionRate: 20 },
    ];

    for (const c of commissions) {
      await qr.query(
        `INSERT INTO "instructor_commissions" (id, "instructorId", "commissionRate", "createdByAdminId", "createdAt")
         VALUES ($1, $2, $3, $4, $5)`,
        [uuid(), c.instructorId, c.commissionRate, ADMIN_ID, daysAgo(80)]
      );
    }
    console.log(`   ✅ Created ${commissions.length} instructor commissions`);

    // ─── 13. QUIZZES ───────────────────────────────────────────────────
    console.log('❓ Creating quizzes...');

    // Course quiz for Course 1
    const quiz1Id = uuid();
    await qr.query(
      `INSERT INTO "quizzes" (id, "courseId", "isCourseQuiz", title, "createdAt") VALUES ($1, $2, true, $3, $4)`,
      [quiz1Id, COURSE_1_ID, 'Web Development Final Quiz', daysAgo(20)]
    );

    const quiz1Questions = [
      { text: 'What does HTML stand for?', type: 'mcq', correctAnswer: 'HyperText Markup Language', options: [
        { text: 'HyperText Markup Language', isCorrect: true },
        { text: 'High Tech Modern Language', isCorrect: false },
        { text: 'Home Tool Markup Language', isCorrect: false },
        { text: 'Hyper Transfer Markup Language', isCorrect: false },
      ]},
      { text: 'CSS stands for Cascading Style Sheets.', type: 'true_false', correctAnswer: 'True', options: [
        { text: 'True', isCorrect: true },
        { text: 'False', isCorrect: false },
      ]},
      { text: 'Which JavaScript method is used to select an element by its ID?', type: 'mcq', correctAnswer: 'document.getElementById()', options: [
        { text: 'document.getElementById()', isCorrect: true },
        { text: 'document.getElement()', isCorrect: false },
        { text: 'document.selectById()', isCorrect: false },
        { text: 'document.findElement()', isCorrect: false },
      ]},
      { text: 'Node.js runs JavaScript on the server side.', type: 'true_false', correctAnswer: 'True', options: [
        { text: 'True', isCorrect: true },
        { text: 'False', isCorrect: false },
      ]},
      { text: 'What is the default port for HTTP?', type: 'mcq', correctAnswer: '80', options: [
        { text: '80', isCorrect: true },
        { text: '443', isCorrect: false },
        { text: '3000', isCorrect: false },
        { text: '8080', isCorrect: false },
      ]},
    ];

    for (let qi = 0; qi < quiz1Questions.length; qi++) {
      const q = quiz1Questions[qi];
      const questionId = uuid();
      await qr.query(
        `INSERT INTO "quiz_questions" (id, "quizId", type, "questionText", "correctAnswer", "order") VALUES ($1, $2, $3, $4, $5, $6)`,
        [questionId, quiz1Id, q.type, q.text, q.correctAnswer, qi + 1]
      );
      for (let oi = 0; oi < q.options.length; oi++) {
        await qr.query(
          `INSERT INTO "quiz_options" (id, "questionId", "optionText", "isCorrect", "order") VALUES ($1, $2, $3, $4, $5)`,
          [uuid(), questionId, q.options[oi].text, q.options[oi].isCorrect, oi + 1]
        );
      }
    }

    // Course quiz for Course 5
    const quiz2Id = uuid();
    await qr.query(
      `INSERT INTO "quizzes" (id, "courseId", "isCourseQuiz", title, "createdAt") VALUES ($1, $2, true, $3, $4)`,
      [quiz2Id, COURSE_5_ID, 'React & Next.js Final Quiz', daysAgo(15)]
    );

    const quiz2Questions = [
      { text: 'What hook is used to manage state in React functional components?', type: 'mcq', correctAnswer: 'useState', options: [
        { text: 'useState', isCorrect: true },
        { text: 'useRef', isCorrect: false },
        { text: 'useContext', isCorrect: false },
        { text: 'useMemo', isCorrect: false },
      ]},
      { text: 'In Next.js 15, all components are Server Components by default.', type: 'true_false', correctAnswer: 'True', options: [
        { text: 'True', isCorrect: true },
        { text: 'False', isCorrect: false },
      ]},
      { text: 'Which directive marks a component as a Client Component in Next.js?', type: 'mcq', correctAnswer: '"use client"', options: [
        { text: '"use client"', isCorrect: true },
        { text: '"use browser"', isCorrect: false },
        { text: '"client only"', isCorrect: false },
        { text: '"use frontend"', isCorrect: false },
      ]},
    ];

    for (let qi = 0; qi < quiz2Questions.length; qi++) {
      const q = quiz2Questions[qi];
      const questionId = uuid();
      await qr.query(
        `INSERT INTO "quiz_questions" (id, "quizId", type, "questionText", "correctAnswer", "order") VALUES ($1, $2, $3, $4, $5, $6)`,
        [questionId, quiz2Id, q.type, q.text, q.correctAnswer, qi + 1]
      );
      for (let oi = 0; oi < q.options.length; oi++) {
        await qr.query(
          `INSERT INTO "quiz_options" (id, "questionId", "optionText", "isCorrect", "order") VALUES ($1, $2, $3, $4, $5)`,
          [uuid(), questionId, q.options[oi].text, q.options[oi].isCorrect, oi + 1]
        );
      }
    }

    console.log(`   ✅ Created 2 quizzes with ${quiz1Questions.length + quiz2Questions.length} questions`);

    // ─── 14. QUIZ ATTEMPTS ─────────────────────────────────────────────
    console.log('📝 Creating quiz attempts...');

    // Get quiz question IDs for building answers
    const q1Questions = await qr.query(`SELECT id, "correctAnswer" FROM "quiz_questions" WHERE "quizId" = $1 ORDER BY "order"`, [quiz1Id]);
    const q2Questions = await qr.query(`SELECT id, "correctAnswer" FROM "quiz_questions" WHERE "quizId" = $1 ORDER BY "order"`, [quiz2Id]);

    // Student 2 completed Course 1 - took the quiz with 4/5 correct
    const answers1: Record<string, string> = {};
    q1Questions.forEach((q: any, i: number) => {
      answers1[q.id] = i < 4 ? q.correctAnswer : 'Wrong answer';
    });
    await qr.query(
      `INSERT INTO "quiz_attempts" (id, "quizId", "studentId", "enrollmentId", answers, score, "totalQuestions", "submittedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [uuid(), quiz1Id, STUDENT_2_ID, ENROLL_3_ID, JSON.stringify(answers1), 4, 5, daysAgo(15)]
    );

    // Student 1 took Course 1 quiz with 3/5 correct
    const answers2: Record<string, string> = {};
    q1Questions.forEach((q: any, i: number) => {
      answers2[q.id] = i < 3 ? q.correctAnswer : 'Wrong answer';
    });
    await qr.query(
      `INSERT INTO "quiz_attempts" (id, "quizId", "studentId", "enrollmentId", answers, score, "totalQuestions", "submittedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [uuid(), quiz1Id, STUDENT_1_ID, ENROLL_1_ID, JSON.stringify(answers2), 3, 5, daysAgo(10)]
    );

    // Student 3 took Course 5 quiz with 3/3 correct
    const answers3: Record<string, string> = {};
    q2Questions.forEach((q: any) => {
      answers3[q.id] = q.correctAnswer;
    });
    await qr.query(
      `INSERT INTO "quiz_attempts" (id, "quizId", "studentId", "enrollmentId", answers, score, "totalQuestions", "submittedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [uuid(), quiz2Id, STUDENT_3_ID, ENROLL_5_ID, JSON.stringify(answers3), 3, 3, daysAgo(8)]
    );

    console.log(`   ✅ Created 3 quiz attempts`);

    // ─── 15. WALLET TRANSACTIONS ───────────────────────────────────────
    console.log('💳 Creating wallet transactions...');

    const walletTxns = [
      { userId: STUDENT_1_ID, type: 'credit', source: 'manual_payment', amount: 100, balanceBefore: 0, balanceAfter: 100, currency: 'USDT', description: 'Top-up approved', daysAgo: 40 },
      { userId: STUDENT_1_ID, type: 'debit', source: 'course_purchase', amount: 49.99, balanceBefore: 100, balanceAfter: 50.01, currency: 'USDT', description: 'Purchased: Complete Web Development Bootcamp', daysAgo: 38 },
      { userId: STUDENT_1_ID, type: 'credit', source: 'manual_payment', amount: 500000, balanceBefore: 0, balanceAfter: 500000, currency: 'MMK', description: 'Top-up approved', daysAgo: 35 },
      { userId: STUDENT_2_ID, type: 'credit', source: 'manual_payment', amount: 150, balanceBefore: 0, balanceAfter: 150, currency: 'USDT', description: 'Top-up approved', daysAgo: 50 },
      { userId: STUDENT_2_ID, type: 'debit', source: 'course_purchase', amount: 49.99, balanceBefore: 150, balanceAfter: 100.01, currency: 'USDT', description: 'Purchased: Complete Web Development Bootcamp', daysAgo: 48 },
      { userId: STUDENT_3_ID, type: 'credit', source: 'manual_payment', amount: 200000, balanceBefore: 0, balanceAfter: 200000, currency: 'MMK', description: 'Top-up approved', daysAgo: 45 },
      { userId: STUDENT_5_ID, type: 'credit', source: 'manual_payment', amount: 100, balanceBefore: 0, balanceAfter: 100, currency: 'USDT', description: 'Top-up approved', daysAgo: 55 },
      { userId: STUDENT_5_ID, type: 'debit', source: 'course_purchase', amount: 39.99, balanceBefore: 100, balanceAfter: 60.01, currency: 'USDT', description: 'Purchased: UI/UX Design Mastery', daysAgo: 53 },
    ];

    for (const tx of walletTxns) {
      await qr.query(
        `INSERT INTO "wallet_transactions" (id, "userId", type, source, amount, "balanceBefore", "balanceAfter", currency, description, "createdAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [uuid(), tx.userId, tx.type, tx.source, tx.amount, tx.balanceBefore, tx.balanceAfter, tx.currency, tx.description, daysAgo(tx.daysAgo)]
      );
    }
    console.log(`   ✅ Created ${walletTxns.length} wallet transactions`);

    // ─── 16. SYSTEM SETTINGS ───────────────────────────────────────────
    console.log('⚙️  Creating system settings...');

    const settings = [
      { key: 'platform.name', value: 'Ulearn Academy', valueType: 'string', category: 'general', description: 'Platform display name' },
      { key: 'platform.defaultCommissionRate', value: '20', valueType: 'number', category: 'finance', description: 'Default commission rate for new instructors (%)' },
      { key: 'platform.maintenanceMode', value: 'false', valueType: 'boolean', category: 'general', description: 'Enable maintenance mode' },
      { key: 'platform.minPayoutAmount', value: '50', valueType: 'number', category: 'finance', description: 'Minimum payout request amount (USDT)' },
    ];

    for (const s of settings) {
      await qr.query(
        `INSERT INTO "system_settings" (key, value, "valueType", category, description, "isCritical", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, false, $6)
         ON CONFLICT (key) DO NOTHING`,
        [s.key, s.value, s.valueType, s.category, s.description, new Date()]
      );
    }
    console.log(`   ✅ Created ${settings.length} system settings`);

    // ─── DONE ──────────────────────────────────────────────────────────
    console.log('\n🎉 Demo data seeded successfully!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('  Login Credentials (all roles):');
    console.log('  Password for all accounts: Demo@123');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('  Super Admin:  superadmin@nexus-demo.com');
    console.log('  Admin:        admin@nexus-demo.com');
    console.log('  Instructor 1: john.instructor@nexus-demo.com');
    console.log('  Instructor 2: sarah.instructor@nexus-demo.com');
    console.log('  Instructor 3: mike.instructor@nexus-demo.com');
    console.log('  Student 1:    alice.student@nexus-demo.com');
    console.log('  Student 2:    bob.student@nexus-demo.com');
    console.log('  Student 3:    charlie.student@nexus-demo.com');
    console.log('  Student 4:    diana.student@nexus-demo.com');
    console.log('  Student 5:    evan.student@nexus-demo.com');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    await dataSource.destroy();
  } catch (error) {
    console.error('❌ Seed failed:', error);
    await dataSource.destroy();
    process.exit(1);
  }
}

seed();
