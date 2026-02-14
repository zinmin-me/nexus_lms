'use client';

import { useEffect, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination, Autoplay, A11y, Keyboard } from 'swiper/modules';
import { coursesApi, type Course } from '@/lib/api/courses';
import { CourseCard, CourseCardSkeleton } from './course-card';

import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/autoplay';

export function CoursesCarousel() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const data = await coursesApi.getFeatured();
        setCourses(data);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load courses');
        setCourses([]);
      } finally {
        setLoading(false);
      }
    };
    void fetchCourses();
  }, []);

  if (loading) {
    return (
      <section
        className="w-full overflow-hidden border-y border-slate-200 bg-white/80 py-12 sm:py-16 dark:border-slate-800 dark:bg-slate-900/80"
        aria-label="Featured courses"
      >
        <div className="mx-auto w-full px-4 sm:px-6 lg:px-8 2xl:px-12">
          <h2 className="mb-8 text-center text-2xl font-bold text-slate-900 dark:text-slate-100 sm:mb-10 sm:text-3xl">
            Featured Courses
          </h2>
          <div className="mx-auto w-full">
            <Swiper
              modules={[A11y, Keyboard]}
              spaceBetween={24}
              slidesPerView={1}
              breakpoints={{
                // 0–767px: 1 card (default)
                640: { slidesPerView: 1 },
                // 768–1023px: 2 cards
                768: { slidesPerView: 2 },
                // 1024–1279px: 3 cards
                1024: { slidesPerView: 3 },
                // 1280–1499px: 4 cards
                1280: { slidesPerView: 4 },
                // ≥1500px: 5 cards
                1500: { slidesPerView: 5 },
              }}
              className="!overflow-visible"
            >
              {[1, 2, 3, 4].map((i) => (
                <SwiperSlide key={i}>
                  <div className="p-1">
                    <div className="h-[460px]">
                      <CourseCardSkeleton />
                    </div>
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
          </div>
        </div>
      </section>
    );
  }

  if (error || courses.length === 0) {
    return (
      <section
        className="w-full border-y border-slate-200 bg-white/80 py-12 sm:py-16 dark:border-slate-800 dark:bg-slate-900/80"
        aria-label="Featured courses"
      >
        <div className="mx-auto max-w-8xl px-4 py-12 text-center sm:px-6 lg:px-8">
          <p className="text-slate-600 dark:text-slate-400">
            {error ?? 'No featured courses available.'}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      className="w-full overflow-hidden border-y border-slate-200 bg-white/80 py-12 sm:py-16 dark:border-slate-800 dark:bg-slate-900/80"
      aria-label="Featured courses"
    >
      <div className="relative mx-auto w-full px-4 sm:px-6 lg:px-8 2xl:px-12">
        <h2 className="mb-8 text-center text-2xl font-bold text-slate-900 dark:text-slate-100 sm:mb-10 sm:text-3xl">
          Featured Courses
        </h2>

        <div className="relative">
          <div className="mx-auto w-full">
            <Swiper
              modules={[Pagination, Autoplay, A11y, Keyboard]}
              spaceBetween={20}
              slidesPerView={1}
              slidesPerGroup={1}
              breakpoints={{
                // 0–767px: 1 card
                640: { slidesPerView: 1, spaceBetween: 16 },
                // 768–1023px: 2 cards
                768: { slidesPerView: 2, spaceBetween: 20 },
                // 1024–1279px: 3 cards
                1024: { slidesPerView: 3, spaceBetween: 24 },
                // 1280–1499px: 4 cards
                1280: { slidesPerView: 4, spaceBetween: 24 },
                // ≥1500px: 5 cards
                1500: { slidesPerView: 5, spaceBetween: 24 },
              }}
              pagination={{
                clickable: true,
                el: '.courses-carousel-pagination',
              }}
              autoplay={{
                delay: 4000,
                disableOnInteraction: false,
              }}
              keyboard={{
                enabled: true,
              }}
              a11y={{
                firstSlideMessage: 'This is the first slide',
                lastSlideMessage: 'This is the last slide',
              }}
              className="overflow-hidden"
            >
              {courses.map((course) => (
                <SwiperSlide key={course.id} className="!h-auto">
                  <div className="p-1">
                    <div className="h-[460px]">
                      <CourseCard course={course} currency="MMK" />
                    </div>
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
          </div>
        </div>

        {/* Pagination dots */}
        <div className="courses-carousel-pagination mt-8 flex justify-center gap-2" />
      </div>
    </section>
  );
}
