'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Navbar } from '@/components/layout/navbar';
import { CoursesCarousel } from '@/components/course/courses-carousel';

export default function Home() {
  const { t } = useTranslation();

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        {/* Hero Section */}
        {/* Hero is mobile-first: tighter padding on small screens, larger on desktop */}
        <section className="relative overflow-hidden px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-28">
          <div className="absolute inset-0 -z-10 overflow-hidden">
            <div className="absolute left-1/4 top-1/4 h-64 w-64 animate-float rounded-full bg-blue-400/20 blur-3xl dark:bg-blue-500/10"></div>
            <div className="absolute right-1/4 top-1/3 h-96 w-96 animate-float-delayed rounded-full bg-indigo-400/20 blur-3xl dark:bg-indigo-500/10"></div>
            <div className="absolute bottom-1/4 left-1/3 h-80 w-80 animate-float rounded-full bg-purple-400/20 blur-3xl dark:bg-purple-500/10"></div>
          </div>

          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-4xl text-center">
              <div className="mb-8 inline-flex animate-fade-in items-center gap-2 rounded-full border border-blue-200 bg-white/90 px-6 py-3 text-sm font-semibold text-blue-700 shadow-lg backdrop-blur-md transition-all hover:scale-105 dark:border-blue-800 dark:bg-slate-900/90 dark:text-blue-300">
                <span className="text-xl">🎓</span>
                {t('home.badge')}
              </div>

              <h1 className="mb-6 animate-fade-in-up bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent delay-100 sm:text-5xl lg:text-6xl xl:text-7xl drop-shadow-lg">
                {t('home.heroTitle')}
              </h1>

              <p className="mx-auto mb-3 max-w-3xl animate-fade-in-up text-lg font-semibold text-slate-700 delay-200 sm:text-xl lg:text-2xl dark:text-slate-300">
                {t('home.heroSubtitle')}
              </p>
              <p className="mx-auto mb-8 max-w-2xl animate-fade-in-up text-base text-slate-600 delay-300 sm:text-lg dark:text-slate-400">
                {t('home.heroDescription')}
              </p>

              <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
                <Link
                  href="/register"
                  className="group animate-fade-in-up delay-400 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-4 text-lg font-bold text-white shadow-xl shadow-blue-500/50 transition-all hover:scale-105 hover:from-blue-700 hover:to-indigo-700 hover:shadow-2xl hover:shadow-blue-500/60 sm:w-auto"
                >
                  {t('home.startLearningFree')}
                  <span className="transition-transform group-hover:translate-x-1">→</span>
                </Link>
              </div>

              <div className="mt-16 flex flex-wrap items-center justify-center gap-8 text-sm text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">✅</span>
                  <span>{t('home.studentsCount')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">⭐</span>
                  <span>{t('home.rating')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🏆</span>
                  <span>{t('home.coursesCount')}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <CoursesCarousel />

        <section className="border-y border-slate-200 bg-white/50 py-20 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="mb-4 text-4xl font-bold text-slate-900 dark:text-slate-100">
                {t('home.whyChoose')}
              </h2>
              <p className="mb-16 text-xl text-slate-600 dark:text-slate-400">
                {t('home.whyChooseSubtitle')}
              </p>
            </div>
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {features.map((f, index) => (
                <div
                  key={f.titleKey}
                  className="group relative rounded-2xl border border-slate-200 bg-white p-8 shadow-lg transition-all hover:scale-105 hover:border-blue-300 hover:shadow-2xl dark:border-slate-800 dark:bg-slate-800 dark:hover:border-blue-700"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="mb-4 inline-flex rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 p-4 text-4xl shadow-md dark:from-blue-900/30 dark:to-indigo-900/30">
                    {f.icon}
                  </div>
                  <h3 className="mb-3 text-xl font-bold text-slate-900 dark:text-slate-100">
                    {t(f.titleKey)}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    {t(f.descKey)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-gradient-to-br from-indigo-600 to-purple-600 py-20 text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-4xl text-center">
              <h2 className="mb-6 text-4xl font-bold sm:text-5xl">
                {t('home.journeyTitle')}
              </h2>
              <p className="mb-12 text-xl text-indigo-100">
                {t('home.journeySubtitle')}
              </p>
              <div className="grid gap-8 md:grid-cols-3">
                {learningSteps.map((s, index) => (
                  <div
                    key={s.titleKey}
                    className="relative rounded-xl bg-white/10 p-8 backdrop-blur-md"
                  >
                    <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-2xl font-bold">
                      {index + 1}
                    </div>
                    <h3 className="mb-3 text-xl font-bold">{t(s.titleKey)}</h3>
                    <p className="text-indigo-100">{t(s.descKey)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-gradient-to-b from-white to-slate-50 py-20 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="mb-4 text-4xl font-bold text-slate-900 dark:text-slate-100">
                {t('home.successStories')}
              </h2>
              <p className="mb-16 text-xl text-slate-600 dark:text-slate-400">
                {t('home.successStoriesSubtitle')}
              </p>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {testimonials.map((tm) => (
                <div
                  key={tm.nameKey}
                  className="rounded-2xl border border-slate-200 bg-white p-8 shadow-lg dark:border-slate-800 dark:bg-slate-800"
                >
                  <div className="mb-4 flex text-yellow-400">
                    {'⭐'.repeat(5)}
                  </div>
                  <p className="mb-6 text-slate-700 dark:text-slate-300">
                    &quot;{t(tm.textKey)}&quot;
                  </p>
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 text-xl font-bold text-white">
                      {t(tm.nameKey)[0]}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {t(tm.nameKey)}
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400">
                        {t(tm.roleKey)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
              {stats.map((s) => (
                <div key={s.labelKey} className="text-center">
                  <div className="mb-2 text-5xl font-bold text-white sm:text-6xl">
                    {s.value}
                  </div>
                  <div className="text-lg font-medium text-blue-100">
                    {t(s.labelKey)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-slate-900 py-24 dark:bg-slate-950">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <div className="mb-6 inline-flex rounded-full bg-blue-600/20 px-4 py-2 text-sm font-semibold text-blue-300">
              🚀 {t('home.ctaBadge')}
            </div>
            <h2 className="mb-6 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              {t('home.ctaTitle')}
            </h2>
            <p className="mx-auto mb-10 max-w-2xl text-xl text-slate-300">
              {t('home.ctaDescription')}
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/register"
                className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 px-10 py-5 text-lg font-bold text-white shadow-xl shadow-blue-500/50 transition-all hover:scale-105 hover:from-blue-600 hover:to-indigo-600 hover:shadow-2xl hover:shadow-blue-500/60 sm:w-auto"
              >
                <span className="text-2xl">🎓</span>
                {t('home.getStartedFree')}
                <span className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

const features = [
  { icon: '📚', titleKey: 'home.expertLedTitle' as const, descKey: 'home.expertLedDesc' as const },
  { icon: '🎯', titleKey: 'home.handsOnTitle' as const, descKey: 'home.handsOnDesc' as const },
  { icon: '⏱️', titleKey: 'home.learnAtPaceTitle' as const, descKey: 'home.learnAtPaceDesc' as const },
  { icon: '🎓', titleKey: 'home.certificatesTitle' as const, descKey: 'home.certificatesDesc' as const },
  { icon: '💬', titleKey: 'home.communityTitle' as const, descKey: 'home.communityDesc' as const },
  { icon: '📱', titleKey: 'home.multiDeviceTitle' as const, descKey: 'home.multiDeviceDesc' as const },
];

const learningSteps = [
  { titleKey: 'home.step1Title' as const, descKey: 'home.step1Desc' as const },
  { titleKey: 'home.step2Title' as const, descKey: 'home.step2Desc' as const },
  { titleKey: 'home.step3Title' as const, descKey: 'home.step3Desc' as const },
];

const testimonials = [
  { nameKey: 'home.testimonial1Name' as const, roleKey: 'home.testimonial1Role' as const, textKey: 'home.testimonial1Text' as const },
  { nameKey: 'home.testimonial2Name' as const, roleKey: 'home.testimonial2Role' as const, textKey: 'home.testimonial2Text' as const },
  { nameKey: 'home.testimonial3Name' as const, roleKey: 'home.testimonial3Role' as const, textKey: 'home.testimonial3Text' as const },
];

const stats = [
  { value: '10K+', labelKey: 'home.statLearners' as const },
  { value: '500+', labelKey: 'home.statCourses' as const },
  { value: '98%', labelKey: 'home.statCompletion' as const },
  { value: '4.9/5', labelKey: 'home.statRating' as const },
];
