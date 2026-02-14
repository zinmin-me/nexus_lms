'use client';

import { sanitizeHtml } from '@/lib/utils/sanitize';
import { API_BASE_URL } from '@/lib/api/api';

interface RichTextRendererProps {
  content: string;
  className?: string;
}

/**
 * Read-only component for safely rendering rich text content
 */
export function RichTextRenderer({
  content,
  className = '',
}: RichTextRendererProps) {
  if (!content) {
    return null;
  }

  const sanitized = sanitizeHtml(content);

  // Process image URLs to ensure they're absolute
  const processedHtml = sanitized.replace(
    /src="(\/uploads\/[^"]+)"/g,
    (match, path) => {
      return `src="${API_BASE_URL}${path}"`;
    },
  );

  return (
    <div
      className={`prose prose-slate max-w-none dark:prose-invert ${className}`}
      dangerouslySetInnerHTML={{ __html: processedHtml }}
    />
  );
}
