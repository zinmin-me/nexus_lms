'use client';

import { useState } from 'react';

interface StarRatingProps {
  rating: number;
  onRatingChange?: (rating: number) => void;
  readonly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  allowHalfStars?: boolean;
  showLabel?: boolean;
}

export function StarRating({
  rating,
  onRatingChange,
  readonly = false,
  size = 'md',
  allowHalfStars = false,
  showLabel = false,
}: StarRatingProps) {
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [hoveredHalf, setHoveredHalf] = useState<boolean>(false);

  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  };

  const handleClick = (value: number) => {
    if (readonly || !onRatingChange) return;
    onRatingChange(value);
  };

  const handleMouseEnter = (value: number, isHalf: boolean = false) => {
    if (readonly) return;
    setHoveredRating(value);
    setHoveredHalf(isHalf);
  };

  const handleMouseLeave = () => {
    if (readonly) return;
    setHoveredRating(null);
    setHoveredHalf(false);
  };

  const getStarFill = (index: number): 'full' | 'half' | 'empty' => {
    const displayRating = hoveredRating ?? rating;
    const starValue = index + 1;

    if (allowHalfStars && hoveredRating !== null) {
      const halfValue = hoveredHalf ? starValue - 0.5 : starValue;
      if (displayRating >= halfValue) {
        return hoveredHalf && displayRating === halfValue ? 'half' : 'full';
      }
      return 'empty';
    }

    if (displayRating >= starValue) {
      return 'full';
    }
    if (allowHalfStars && displayRating >= starValue - 0.5) {
      return 'half';
    }
    return 'empty';
  };

  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center">
        {[0, 1, 2, 3, 4].map((index) => {
          const fill = getStarFill(index);
          const starValue = index + 1;

          return (
            <div
              key={index}
              className="relative inline-block"
              onMouseEnter={() => handleMouseEnter(starValue, false)}
              onMouseLeave={handleMouseLeave}
            >
              {allowHalfStars && !readonly && (
                <div
                  className="absolute left-0 top-0 h-full w-1/2 cursor-pointer overflow-hidden"
                  onMouseEnter={() => handleMouseEnter(starValue, true)}
                  onClick={() => handleClick(starValue - 0.5)}
                />
              )}
              <svg
                className={`${sizeClasses[size]} ${
                  readonly
                    ? ''
                    : 'cursor-pointer transition-transform hover:scale-110'
                } text-yellow-400`}
                fill={
                  fill === 'full'
                    ? 'currentColor'
                    : fill === 'half'
                      ? 'none'
                      : 'none'
                }
                stroke="currentColor"
                strokeWidth={fill === 'empty' ? 1.5 : 0}
                viewBox="0 0 24 24"
                onClick={() => handleClick(starValue)}
              >
                {fill === 'half' ? (
                  <>
                    <defs>
                      <linearGradient id={`half-${index}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="50%" stopColor="currentColor" />
                        <stop offset="50%" stopColor="transparent" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                      fill={`url(#half-${index})`}
                    />
                  </>
                ) : (
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                )}
              </svg>
            </div>
          );
        })}
      </div>
      {showLabel && (
        <span className="ml-2 text-sm text-slate-600 dark:text-slate-400">
          {rating > 0 ? rating.toFixed(1) : 'Not rated'}
        </span>
      )}
    </div>
  );
}
