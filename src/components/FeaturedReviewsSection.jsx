import React, { useState, useEffect } from 'react';
import { reviewService, formatReviewedAt } from '../services/review.service';
import StarRating from './StarRating';

/**
 * Khối Đánh giá nổi bật trên Trang chủ (GET /api/v1/reviews/featured?limit=5)
 * Theo tài liệu API: Khi data là [], FE ẩn khối đánh giá nổi bật.
 */
export default function FeaturedReviewsSection({ onSelectDriverReviews }) {
    const [reviews, setReviews] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [hasLoaded, setHasLoaded] = useState(false);

    useEffect(() => {
        let isMounted = true;
        async function loadFeaturedReviews() {
            setIsLoading(true);
            try {
                const list = await reviewService.getFeaturedReviews({ limit: 5 });
                if (isMounted) {
                    setReviews(Array.isArray(list) ? list : []);
                }
            } catch (err) {
                console.warn('Không tải được đánh giá nổi bật:', err);
                if (isMounted) {
                    setReviews([]);
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                    setHasLoaded(true);
                }
            }
        }
        loadFeaturedReviews();
        return () => {
            isMounted = false;
        };
    }, []);

    // Khi đã tải xong mà API trả về mảng rỗng [], ẩn khối theo đúng tài liệu API
    if (hasLoaded && reviews.length === 0) {
        return null;
    }

    // Trong lúc đang tải lần đầu chưa có dữ liệu, không nháy layout thừa
    if (isLoading && reviews.length === 0) {
        return null;
    }

    return (
        <section id="featured-reviews-section" aria-label="Đánh giá nổi bật từ khách hàng">
            <div className="text-center max-w-2xl mx-auto mb-8">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-950/50 px-3.5 py-1 rounded-full border border-amber-700/50">
                    <span>★</span>
                    <span>Đánh Giá Nổi Bật</span>
                </span>
                <h2 className="text-xl sm:text-3xl font-extrabold text-white mt-2.5 tracking-tight">
                    Khách Hàng Đánh Giá Về{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-rose-400 to-amber-300">
                        Trung Anh Car
                    </span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
                    Những đánh giá 4–5 sao thực tế từ khách hàng sau khi hoàn thành chuyến đi và phản hồi qua Messenger.
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {reviews.map((item, idx) => {
                    const formattedTime = formatReviewedAt(item.reviewedAt);
                    return (
                        <div
                            key={`${item.driverId || 'drv'}_${item.reviewedAt || idx}_${idx}`}
                            className="rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 p-5 shadow-xl flex flex-col justify-between gap-4 transition-all duration-200"
                        >
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <StarRating rating={item.rating} sizeClass="w-4 h-4" />
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/70 text-emerald-400 border border-emerald-800/60">
                                        Chuyến hoàn thành
                                    </span>
                                </div>

                                {item.comment && (
                                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed italic bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                                        &ldquo;{item.comment}&rdquo;
                                    </p>
                                )}

                                <div className="flex items-center justify-between gap-2 pt-1">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600 to-rose-700 flex items-center justify-center text-white font-extrabold text-xs shrink-0 shadow-md shadow-red-950/50">
                                            {(item.driverName || 'TX').slice(0, 2).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[11px] text-slate-400">Tài xế phục vụ</p>
                                            <p className="text-sm font-bold text-white truncate">
                                                {item.driverName || `Tài xế #${item.driverId}`}
                                            </p>
                                        </div>
                                    </div>

                                    {formattedTime && (
                                        <span className="text-[11px] text-slate-400 font-mono shrink-0">
                                            {formattedTime}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {item.driverId && onSelectDriverReviews && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        onSelectDriverReviews({
                                            id: String(item.driverId),
                                            name: item.driverName || `Tài xế #${item.driverId}`,
                                        })
                                    }
                                    className="w-full py-2 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700/80 text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                                >
                                    <span>Xem tất cả đánh giá tài xế</span>
                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
