import React, { useState, useEffect, useRef, useCallback } from 'react';
import { reviewService } from '../services/review.service';
import DriverReviewCard from './DriverReviewCard';

/**
 * Khối Đánh giá nổi bật trên Trang chủ (GET /api/v1/reviews/featured?limit=5)
 * - Hiển thị tối đa 5 đánh giá.
 * - Căn giữa khi có ít đánh giá; trượt tự động mượt mà khi có nhiều đánh giá.
 * - Theo tài liệu API: Khi data là [], FE ẩn khối đánh giá nổi bật.
 */
export default function FeaturedReviewsSection({ onSelectDriverReviews }) {
    const [reviews, setReviews] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [isScrollable, setIsScrollable] = useState(false);
    const trackRef = useRef(null);

    useEffect(() => {
        let isMounted = true;
        async function loadFeaturedReviews() {
            setIsLoading(true);
            try {
                const list = await reviewService.getFeaturedReviews({ limit: 5 });
                if (isMounted) {
                    setReviews(Array.isArray(list) ? list.slice(0, 5) : []);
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

    // Kiểm tra xem container có cần trượt ngang không (tùy theo số lượng thẻ & kích thước màn hình)
    const updateScrollability = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        setIsScrollable(el.scrollWidth > el.clientWidth + 8);
    }, []);

    useEffect(() => {
        updateScrollability();
        window.addEventListener('resize', updateScrollability);
        return () => window.removeEventListener('resize', updateScrollability);
    }, [reviews, updateScrollability]);

    const scrollToCard = useCallback((index) => {
        const el = trackRef.current;
        if (!el) return;
        const cards = el.children;
        if (!cards || cards.length === 0) return;

        const safeIdx = ((index % cards.length) + cards.length) % cards.length;
        const target = cards[safeIdx];
        if (target) {
            el.scrollTo({
                left: target.offsetLeft - el.offsetLeft,
                behavior: 'smooth',
            });
            setActiveIndex(safeIdx);
        }
    }, []);

    // Trượt tự động mỗi 4 giây nếu danh sách có thể cuộn và không bị tạm dừng
    useEffect(() => {
        if (!isScrollable || reviews.length <= 1 || isPaused) return;
        const timer = setInterval(() => {
            const el = trackRef.current;
            if (!el) return;
            const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 12;
            if (atEnd) {
                scrollToCard(0);
            } else {
                scrollToCard(activeIndex + 1);
            }
        }, 4000);
        return () => clearInterval(timer);
    }, [isScrollable, reviews.length, isPaused, activeIndex, scrollToCard]);

    const handleScroll = () => {
        const el = trackRef.current;
        if (!el || !el.children.length) return;
        const scrollLeft = el.scrollLeft;
        let closestIdx = 0;
        let minDist = Infinity;
        for (let i = 0; i < el.children.length; i++) {
            const child = el.children[i];
            const dist = Math.abs(child.offsetLeft - el.offsetLeft - scrollLeft);
            if (dist < minDist) {
                minDist = dist;
                closestIdx = i;
            }
        }
        setActiveIndex(closestIdx);
    };

    // Khi đã tải xong mà API trả về mảng rỗng [], ẩn khối theo đúng tài liệu API
    if (hasLoaded && reviews.length === 0) {
        return null;
    }

    // Trong lúc đang tải lần đầu chưa có dữ liệu, không nháy layout thừa
    if (isLoading && reviews.length === 0) {
        return null;
    }

    const isFewOnDesktop = reviews.length <= 2;

    return (
        <section id="featured-reviews-section" aria-label="Đánh giá nổi bật từ khách hàng">
            <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8 px-1">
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
                <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
                    Những đánh giá thực tế từ khách hàng sẽ giúp chúng tôi cố gắng cải thiện và duy trì chất lượng phục vụ
                </p>
            </div>

            <div
                className="relative"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
                onTouchStart={() => setIsPaused(true)}
                onTouchEnd={() => setIsPaused(false)}
            >
                {/* Nút điều hướng trái/phải trên desktop khi có nhiều thẻ */}
                {isScrollable && reviews.length > 1 && (
                    <>
                        <button
                            type="button"
                            onClick={() => scrollToCard(activeIndex - 1)}
                            aria-label="Đánh giá trước"
                            className="hidden sm:flex absolute -left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-slate-200 items-center justify-center shadow-lg cursor-pointer transition-all active:scale-95"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                            </svg>
                        </button>
                        <button
                            type="button"
                            onClick={() => scrollToCard(activeIndex + 1)}
                            aria-label="Đánh giá tiếp theo"
                            className="hidden sm:flex absolute -right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-slate-200 items-center justify-center shadow-lg cursor-pointer transition-all active:scale-95"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    </>
                )}

                <div
                    ref={trackRef}
                    onScroll={handleScroll}
                    className={`flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
                        reviews.length === 1
                            ? 'justify-center'
                            : isFewOnDesktop
                                ? 'sm:justify-center'
                                : reviews.length === 3
                                    ? 'lg:justify-center'
                                    : ''
                    }`}
                >
                    {reviews.map((item, idx) => (
                        <div
                            key={`${item.driverId || 'drv'}_${item.reviewedAt || idx}_${idx}`}
                            className={`shrink-0 snap-center ${
                                reviews.length === 1
                                    ? 'w-full max-w-md'
                                    : 'w-[86%] sm:w-[calc((100%-16px)/2)] lg:w-[calc((100%-32px)/3)]'
                            }`}
                        >
                            <DriverReviewCard
                                review={item}
                                showDriverName
                                showCompletedBadge
                                onSelectDriver={onSelectDriverReviews}
                            />
                        </div>
                    ))}
                </div>

                {/* Dấu chấm chỉ thị slide khi có trượt */}
                {isScrollable && reviews.length > 1 && (
                    <div className="flex items-center justify-center gap-1.5 mt-3">
                        {reviews.map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => scrollToCard(idx)}
                                aria-label={`Xem đánh giá ${idx + 1}`}
                                className={`h-2 rounded-full transition-all cursor-pointer ${
                                    activeIndex === idx
                                        ? 'w-6 bg-amber-400'
                                        : 'w-2 bg-slate-700 hover:bg-slate-600'
                                }`}
                            />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
