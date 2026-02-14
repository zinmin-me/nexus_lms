'use client';

import { useState } from 'react';
import { API_BASE_URL } from '@/lib/api/api';

function buildThumbnailUrl(url: string | undefined): string | null {
  if (!url) return null;
  return url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
}

interface CourseThumbnailProps {
  /** Thumbnail URL (relative or absolute). Relative paths are prefixed with API_BASE_URL. */
  src: string | undefined;
  alt: string;
  /** Container: 'h-20 w-32' | 'h-16 w-24' | 'h-48 w-full' */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeClasses = {
  sm: 'h-16 w-24',
  md: 'h-20 w-32',
  lg: 'h-48 w-full',
};

export function CourseThumbnail({
  src,
  alt,
  size = 'md',
  className = '',
}: CourseThumbnailProps) {
  const [errored, setErrored] = useState(false);
  const url = buildThumbnailUrl(src);

  const containerClasses = `${sizeClasses[size]} flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-200 dark:bg-slate-700 ${className}`.trim();

  if (!url || errored) {
    return (
      <div className={containerClasses}>
        <span className="text-2xl md:text-4xl">📚</span>
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-md ${sizeClasses[size]} ${className}`.trim()}
    >
      <img
        src={url}
        alt={alt}
        className="h-full w-full object-cover"
        onError={() => setErrored(true)}
      />
    </div>
  );
}
