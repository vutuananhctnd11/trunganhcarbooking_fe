import React from 'react';

/**
 * Hiển thị hàng sao đánh giá (1-5 sao). Trả về null nếu rating bằng null/undefined.
 */
export default function StarRating({
    rating,
    sizeClass = 'w-4 h-4',
    showScore = true,
    integerScore = false,
}) {
    if (rating === null || rating === undefined || isNaN(Number(rating))) {
        return null;
    }

    const numeric = Math.max(0, Math.min(5, Number(rating)));
    const fullStars = Math.round(numeric);
    const scoreText = integerScore
        ? String(fullStars)
        : (Number.isInteger(numeric) ? `${numeric}.0` : numeric.toFixed(1));

    return (
        <div className="inline-flex items-center gap-1.5">
            <div className="inline-flex items-center gap-0.5" aria-label={`Đánh giá ${numeric} trên 5 sao`}>
                {[1, 2, 3, 4, 5].map((star) => (
                    <svg
                        key={star}
                        className={`${sizeClass} ${star <= fullStars ? 'text-amber-400' : 'text-slate-700'}`}
                        fill="currentColor"
                        viewBox="0 0 20 20"
                        aria-hidden="true"
                    >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                ))}
            </div>
            {showScore && (
                <span className="text-xs font-bold text-amber-400 font-mono">
                    {scoreText}
                </span>
            )}
        </div>
    );
}
