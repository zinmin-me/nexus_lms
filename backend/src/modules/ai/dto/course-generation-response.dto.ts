export interface Lesson {
  lesson_title: string;
  lesson_objective: string;
  estimated_duration: number; // in minutes
}

export interface Section {
  section_title: string;
  section_description: string;
  lessons: Lesson[];
}

export interface CourseImage {
  prompt: string;
  style: string;
  aspect_ratio: string;
  primary_colors: string[];
}

export interface CourseGenerationResponse {
  course_title: string;
  course_description: string;
  learning_outcomes: string[];
  course_image?: CourseImage;
  sections: Section[];
  thumbnail_image_url?: string; // Optional AI-generated thumbnail image URL (generated from course_image)
  suggested_category?: string; // Optional AI-suggested category name
}
