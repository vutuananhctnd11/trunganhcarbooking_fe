import React from 'react';
import StarRating from './StarRating';
import { formatReviewedAt } from '../services/review.service';

/**
 * Thẻ đánh giá dùng chung cho:
 * - featuredReview trong GET /api/v1/drivers
 * - data[] trong GET /api/v1/reviews/featured
 * - data.reviews[] trong GET /api/v1/drivers/{driverId}/reviews
 */
export default function DriverReviewCard({
    review,
    showDriverName = false,
    showCompletedBadge = false,
    variant = 'default', // 'default' | 'featured' | 'compact'
    onSelectDriver = null,
    actionLabel = '',
}) {
    if (!review) return null;

    const formattedTime = formatReviewedAt(review.reviewedAt);
    const hasRating = review.rating !== null && review.rating !== undefined;
    const isCompact = variant === 'compact';
    const isFeatured = variant === 'featured';

    const containerClass = isCompact
        ? 'p-2.5 sm:p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-1.5 text-xs'
        : isFeatured
            ? 'p-3 sm:p-3.5 rounded-xl bg-gradient-to-r from-amber-950/35 to-slate-950/80 border border-amber-700/40 space-y-2'
            : 'rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 p-4 sm:p-5 shadow-xl flex flex-col justify-between gap-3 sm:gap-4 transition-all duration-200 h-full';

    return (
        <div className={containerClass}>
            <div className="space-y-2.5">
                {/* Hàng trên: Số sao + SĐT khách ẩn / Badge */}
                <div className="flex items-center justify-between gap-1.5 sm:gap-2 flex-wrap">
                    {hasRating ? (
                        <StarRating rating={review.rating} sizeClass={isCompact ? 'w-3 h-3' : 'w-4 h-4'} integerScore />
                    ) : (
                        <span className="text-[11px] font-semibold text-slate-400">
                            Đánh giá chuyến đi
                        </span>
                    )}

                    <div className="flex items-center gap-1.5 flex-wrap">
                        {review.customerPhone && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-800/90 border border-slate-700/80 text-[10px] font-mono text-slate-300 whitespace-nowrap">
                                {review.customerPhone}
                            </span>
                        )}
                        {showCompletedBadge && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/70 text-emerald-400 border border-emerald-800/60 whitespace-nowrap">
                                Chuyến hoàn thành
                            </span>
                        )}
                        {(isCompact || isFeatured) && formattedTime && (
                            <span className="text-[10px] text-slate-400 font-mono shrink-0 whitespace-nowrap">
                                {formattedTime}
                            </span>
                        )}
                    </div>
                </div>

                {/* Nội dung bình luận (chỉ hiển thị khi có comment) */}
                {review.comment && (
                    <p
                        className={
                            isCompact
                                ? 'text-[11px] text-slate-300 italic line-clamp-2 leading-relaxed'
                                : 'text-xs sm:text-sm text-slate-200 leading-relaxed italic bg-slate-950/60 p-3 rounded-xl border border-slate-800/80'
                        }
                    >
                        &ldquo;{review.comment}&rdquo;
                    </p>
                )}

                {/* Thông tin tài xế (không dùng ô avatar) + thời gian đánh giá */}
                {(showDriverName || (!isCompact && !isFeatured && formattedTime)) && (
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                        {showDriverName ? (
                            <p className="text-slate-400 truncate">
                                Tài xế:{' '}
                                <span className="font-bold text-white">
                                    {review.driverName || (review.driverId ? `#${review.driverId}` : '---')}
                                </span>
                            </p>
                        ) : (
                            <span />
                        )}

                        {formattedTime && (
                            <span className="text-[11px] text-slate-400 font-mono shrink-0">
                                {formattedTime}
                            </span>
                        )}
                    </div>
                )}
            </div>

            {onSelectDriver && review.driverId && (
                <button
                    type="button"
                    onClick={() =>
                        onSelectDriver({
                            id: String(review.driverId),
                            name: review.driverName || `Tài xế #${review.driverId}`,
                        })
                    }
                    className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700/80 text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
                >
                    <span className="truncate">
                        {actionLabel || `Xem đánh giá tài xế ${review.driverName || `#${review.driverId}`}`}
                    </span>
                    <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            )}
        </div>
    );
}
