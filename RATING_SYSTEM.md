# Rating & Review System - Implementation Guide

## ✅ Completed Components

### Backend
- ✅ **Entities**: `CourseRating`, `InstructorRating`
- ✅ **DTOs**: Create/Update DTOs with validation
- ✅ **Service**: `RatingService` with business logic
  - Permission checks (enrollment, progress threshold)
  - 24-hour edit window
  - Aggregation and statistics
  - Admin moderation methods
- ✅ **Controllers**: Student and Admin endpoints
- ✅ **Module**: Fully wired and registered

### Frontend
- ✅ **API Client**: `frontend/src/lib/api/ratings.ts`
- ✅ **Star Rating Component**: `components/rating/star-rating.tsx`
- ✅ **Rating Form**: `components/rating/course-rating-form.tsx`
- ✅ **Rating Display**: `components/rating/rating-display.tsx`
- ✅ **Rating Stats**: `components/rating/rating-display.tsx` (RatingStatsDisplay)

## 📋 Integration Steps

### 1. Course Page Integration

Add ratings section to course detail pages:

```tsx
// Example: frontend/src/app/courses/[id]/page.tsx or similar
'use client';

import { useState, useEffect } from 'react';
import { CourseRatingForm } from '@/components/rating/course-rating-form';
import { RatingDisplay } from '@/components/rating/rating-display';
import { RatingStatsDisplay } from '@/components/rating/rating-display';
import { StarRating } from '@/components/rating/star-rating';
import {
  getCourseRatings,
  getCourseRatingStats,
  getMyCourseRating,
  type CourseRating,
  type RatingStats,
} from '@/lib/api/ratings';
import { useAuth } from '@/contexts/auth-context';

export function CourseRatingsSection({ courseId }: { courseId: string }) {
  const { user } = useAuth();
  const [stats, setStats] = useState<RatingStats | null>(null);
  const [ratings, setRatings] = useState<CourseRating[]>([]);
  const [myRating, setMyRating] = useState<CourseRating | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'highest' | 'lowest'>('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadData();
  }, [courseId, sortBy, page]);

  const loadData = async () => {
    try {
      const [statsData, ratingsData, myRatingData] = await Promise.all([
        getCourseRatingStats(courseId),
        getCourseRatings(courseId, { page, limit: 10, sortBy }),
        user ? getMyCourseRating(courseId).catch(() => null) : Promise.resolve(null),
      ]);
      setStats(statsData);
      setRatings(ratingsData.ratings);
      setMyRating(myRatingData);
    } catch (error) {
      console.error('Failed to load ratings:', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Rating Stats */}
      {stats && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
            Course Ratings
          </h3>
          <RatingStatsDisplay stats={stats} />
        </div>
      )}

      {/* Rate This Course Button */}
      {user && !myRating && !showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Rate This Course
        </button>
      )}

      {/* Rating Form */}
      {showForm && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-lg font-semibold">
            {myRating ? 'Update Your Rating' : 'Rate This Course'}
          </h3>
          <CourseRatingForm
            courseId={courseId}
            existingRating={myRating}
            onSuccess={() => {
              setShowForm(false);
              loadData();
            }}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {/* Sort Controls */}
      {ratings.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600 dark:text-slate-400">Sort by:</span>
          {(['newest', 'highest', 'lowest'] as const).map((option) => (
            <button
              key={option}
              onClick={() => setSortBy(option)}
              className={`rounded px-3 py-1 text-sm ${
                sortBy === option
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {option.charAt(0).toUpperCase() + option.slice(1)}
            </button>
          ))}
        </div>
      )}

      {/* Ratings List */}
      <div className="space-y-4">
        {ratings.map((rating) => (
          <RatingDisplay key={rating.id} rating={rating} />
        ))}
      </div>
    </div>
  );
}
```

### 2. Instructor Profile Integration

Add ratings to instructor profile pages:

```tsx
// Example: frontend/src/app/instructors/[slug]/page.tsx
import {
  getInstructorRatings,
  getInstructorRatingStats,
} from '@/lib/api/ratings';
// Similar pattern to course ratings
```

### 3. Course Card Integration

Show rating on course cards:

```tsx
// In course card component
import { StarRating } from '@/components/rating/star-rating';

{course.rating && (
  <div className="flex items-center gap-2">
    <StarRating rating={course.rating} readonly size="sm" />
    <span className="text-sm text-slate-600">
      {course.rating.toFixed(1)} ({course.reviewCount})
    </span>
  </div>
)}
```

## 🔧 Configuration

### Progress Threshold

The minimum progress required to rate is set in:
`backend/src/modules/rating/rating.service.ts`

```typescript
const MIN_PROGRESS_THRESHOLD = 20; // 20%
```

Change this value to adjust the threshold.

### Edit Window

Ratings can be edited within 24 hours. This is enforced in the entity's `canBeEdited()` method.

## 🎨 Features

### Course Ratings
- ✅ Star rating (1-5, supports half-stars)
- ✅ Optional text review (max 500 chars)
- ✅ Category ratings (Content Quality, Clarity, Practical Value, Satisfaction)
- ✅ One rating per student per course
- ✅ 20% progress threshold requirement
- ✅ 24-hour edit window
- ✅ Rating aggregation and statistics
- ✅ Distribution charts

### Instructor Ratings
- ✅ Star rating (1-5)
- ✅ Optional text review
- ✅ Category ratings (Teaching Clarity, Communication, Knowledge, Supportiveness)
- ✅ Requires completed course by instructor
- ✅ Auto-aggregated from all courses

### Admin Features
- ✅ View all ratings
- ✅ Hide/unhide reviews
- ✅ Delete abusive reviews
- ✅ Flag suspicious patterns (manual review)

## 📡 API Endpoints

### Student Endpoints
- `POST /ratings/courses/:courseId` - Create course rating
- `PUT /ratings/courses/:courseId` - Update course rating
- `GET /ratings/courses/:courseId` - Get course ratings (paginated)
- `GET /ratings/courses/:courseId/stats` - Get rating statistics
- `GET /ratings/courses/:courseId/my-rating` - Get student's rating
- `POST /ratings/instructors/:instructorId` - Create instructor rating
- `PUT /ratings/instructors/:instructorId` - Update instructor rating
- `GET /ratings/instructors/:instructorId` - Get instructor ratings
- `GET /ratings/instructors/:instructorId/stats` - Get instructor stats

### Admin Endpoints
- `GET /admin/ratings/courses` - List all course ratings
- `PATCH /admin/ratings/courses/:ratingId/visibility` - Toggle visibility
- `DELETE /admin/ratings/courses/:ratingId` - Delete rating
- `GET /admin/ratings/instructors` - List all instructor ratings
- `PATCH /admin/ratings/instructors/:ratingId/visibility` - Toggle visibility
- `DELETE /admin/ratings/instructors/:ratingId` - Delete rating

## 🚀 Next Steps

### To Complete Integration:

1. **Course Pages**: Add `CourseRatingsSection` to course detail pages
2. **Instructor Profiles**: Add instructor ratings display
3. **Course Cards**: Show ratings in course listings
4. **Admin Panel**: Create moderation interface (see below)

### Admin Moderation Panel (TODO)

Create a page at `/admin/ratings` with:
- List of all ratings (course and instructor)
- Filters (hidden, by course, by instructor)
- Bulk actions (hide, delete)
- Search functionality

Example structure:
```tsx
// frontend/src/app/(admin)/admin/ratings/page.tsx
// Use AdminRatingController endpoints
```

## 🔒 Security & Permissions

- ✅ Only enrolled students can rate
- ✅ Progress threshold enforced (20%)
- ✅ One rating per student per course/instructor
- ✅ 24-hour edit window
- ✅ Admin can moderate all ratings
- ✅ Hidden reviews excluded from public stats

## 📊 Database Schema

### CourseRating
- `id`, `courseId`, `studentId`
- `rating` (1-5, decimal)
- `reviewText` (optional, max 500 chars)
- `contentQuality`, `clarity`, `practicalValue`, `overallSatisfaction` (optional)
- `isHidden` (admin moderation)
- `createdAt`, `updatedAt`

### InstructorRating
- `id`, `instructorId`, `studentId`
- `rating` (1-5, decimal)
- `reviewText` (optional, max 500 chars)
- `teachingClarity`, `communication`, `knowledge`, `supportiveness` (optional)
- `isHidden` (admin moderation)
- `createdAt`, `updatedAt`

## 🎯 Usage Examples

### Basic Star Rating Display
```tsx
<StarRating rating={4.5} readonly size="md" showLabel />
```

### Interactive Rating Input
```tsx
<StarRating
  rating={rating}
  onRatingChange={setRating}
  allowHalfStars
  size="lg"
/>
```

### Rating Form
```tsx
<CourseRatingForm
  courseId={courseId}
  existingRating={myRating}
  onSuccess={() => console.log('Rated!')}
/>
```

### Display Rating with Stats
```tsx
<RatingStatsDisplay stats={stats} showDistribution />
```

## 🐛 Troubleshooting

### "You must be enrolled" error
- Verify student has active enrollment
- Check enrollment status is ACTIVE

### "Progress threshold not met" error
- Student must have at least 20% progress
- Check `enrollment.progress` field

### "Already rated" error
- One rating per student per course
- Use update endpoint if within 24 hours

### Ratings not showing
- Check `isHidden` flag (admin may have hidden)
- Verify course/instructor exists
- Check pagination parameters

## 📝 Notes

- Ratings are denormalized on Course entity (`rating`, `reviewCount`)
- Instructor ratings are calculated on-the-fly (can be denormalized if needed)
- Half-stars supported (1.0, 1.5, 2.0, etc.)
- Anonymous display option available
- All timestamps in ISO format
