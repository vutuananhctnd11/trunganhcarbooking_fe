import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { reviewService } from '../services/review.service';
import StarRating from './StarRating';
import DriverReviewCard from './DriverReviewCard';

/**
 * Modal xem chi tiết đánh giá của một tài xế:
 * - Gọi GET /api/v1/drivers/{driverId}/reviews?page=0&size=10
 * - Gọi GET /api/v1/reviews/featured?driverId={driverId}&limit=3 để hiển thị phần Đánh giá nổi bật
 * - Khi includeAuth=true (màn Admin hoặc Tài xế), tự động đính kèm Bearer token để xem comment góp ý
 */
export default function DriverReviewsModal({
    isOpen,
    onClose,
    driver,
    includeAuth = false,
    authScope = 'admin',
}) {
    const [driverProfile, setDriverProfile] = useState(driver || null);
    const [averageRating, setAverageRating] = useState(null);
    const [totalReviews, setTotalReviews] = useState(0);
    const [reviews, setReviews] = useState([]);
    const [featuredReview, setFeaturedReview] = useState(null);
    const [page, setPage] = useState(0);
    const [size] = useState(10);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const driverId = driver?.id;
    const activeDriver = driverProfile || driver;
    const driverName = activeDriver?.fullName || activeDriver?.name || `Tài xế #${driverId || ''}`;
    const driverAvatar = activeDriver?.avatarUrl || activeDriver?.avatar || '';

    const fetchInitialReviews = useCallback(async () => {
        if (!driverId) return;
        setIsLoading(true);
        setErrorMessage('');
        setPage(0);
        setDriverProfile(driver || null);

        try {
            const reviewData = await reviewService.getDriverReviews(driverId, {
                page: 0,
                size,
                includeAuth,
                authScope,
            });

            if (reviewData.driver) {
                setDriverProfile((prev) => ({ ...(prev || {}), ...reviewData.driver }));
            }
            setAverageRating(reviewData.averageRating);
            setTotalReviews(reviewData.totalReviews);
            setPage(reviewData.page);
            setReviews(reviewData.reviews);
            setFeaturedReview(reviewData.featuredReview ?? null);
        } catch (err) {
            if (err?.status === 401 || err?.status === 403) {
                onClose?.();
                return;
            }
            const errCode = err?.data?.errorCode;
            if (errCode === 'DRIVER_NOT_FOUND') {
                setErrorMessage(err.message || 'Không tìm thấy thông tin tài xế hoặc tài xế không khả dụng.');
            } else {
                setErrorMessage(err?.message || 'Không thể tải danh sách đánh giá tài xế.');
            }
            setReviews([]);
            setFeaturedReview(null);
            setTotalReviews(0);
        } finally {
            setIsLoading(false);
        }
    }, [driverId, driver, size, includeAuth, authScope, onClose]);

    useEffect(() => {
        if (isOpen && driverId) {
            fetchInitialReviews();
        }
    }, [isOpen, driverId, fetchInitialReviews]);

    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    const handleLoadMore = async () => {
        if (isLoadingMore || !driverId) return;
        const nextPage = page + 1;
        setIsLoadingMore(true);
        setErrorMessage('');

        try {
            const nextData = await reviewService.getDriverReviews(driverId, {
                page: nextPage,
                size,
                includeAuth,
                authScope,
            });
            setPage(nextData.page);
            setTotalReviews(nextData.totalReviews);
            setAverageRating(nextData.averageRating);
            setReviews((prev) => [...prev, ...(nextData.reviews || [])]);
        } catch (err) {
            if (err?.status === 401 || err?.status === 403) {
                onClose?.();
                return;
            }
            setErrorMessage(err?.message || 'Không thể tải thêm đánh giá.');
        } finally {
            setIsLoadingMore(false);
        }
    };

    if (!isOpen || typeof document === 'undefined') return null;

    const hasMore = (page + 1) * size < totalReviews;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
            <div className="fixed inset-0" onClick={onClose} />

            <div className="bg-slate-900 border border-slate-700/90 rounded-t-3xl sm:rounded-3xl max-w-xl w-full shadow-2xl relative max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden z-10">
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-red-500 to-rose-600 rounded-t-3xl pointer-events-none z-30" />

                <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
                    <div className="w-10 h-1 rounded-full bg-slate-700" />
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-all border border-slate-700 z-30"
                    title="Đóng"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>

                {/* Header thông tin tài xế & điểm trung bình */}
                <div className="shrink-0 p-4 sm:p-5 border-b border-slate-800 bg-slate-900/95 pr-14">
                    <div className="flex items-center gap-3.5">
                        {driverAvatar ? (
                            <img
                                src={driverAvatar}
                                alt={driverName}
                                className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-amber-500/80 shadow-lg shrink-0"
                            />
                        ) : (
                            <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-red-600 to-rose-700 flex items-center justify-center text-white font-black text-lg shrink-0">
                                {driverName.slice(0, 2).toUpperCase()}
                            </div>
                        )}

                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                                    {driverName}
                                </h3>
                                {includeAuth && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-800">
                                        Xem góp ý chi tiết
                                    </span>
                                )}
                            </div>

                            {(activeDriver?.vehicleModel || activeDriver?.experienceYears) && (
                                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                    {[
                                        activeDriver?.vehicleModel,
                                        activeDriver?.experienceYears ? `${activeDriver.experienceYears} năm KN` : '',
                                    ].filter(Boolean).join(' • ')}
                                </p>
                            )}

                            {activeDriver?.bio && (
                                <p className="text-[11px] text-slate-300/90 line-clamp-1 mt-0.5">
                                    {activeDriver.bio}
                                </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                                {averageRating !== null ? (
                                    <>
                                        <StarRating rating={averageRating} sizeClass="w-3.5 h-3.5" />
                                        <span className="text-slate-400">
                                            {totalReviews > 0
                                                ? `(${totalReviews} đánh giá)`
                                                : '(Chưa có đánh giá)'}
                                        </span>
                                    </>
                                ) : !isLoading ? (
                                    <span className="text-slate-400 italic">Chưa có đánh giá</span>
                                ) : null}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Body danh sách đánh giá */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-4">
                    {isLoading ? (
                        <div className="py-10 text-center space-y-2.5">
                            <div className="w-8 h-8 mx-auto rounded-full border-2 border-slate-700 border-t-amber-400 animate-spin" />
                            <p className="text-xs text-slate-400">Đang tải danh sách đánh giá...</p>
                        </div>
                    ) : errorMessage ? (
                        <div className="p-4 rounded-2xl bg-red-950/50 border border-red-800/70 text-center space-y-2">
                            <p className="text-xs sm:text-sm font-semibold text-red-300">{errorMessage}</p>
                            <button
                                type="button"
                                onClick={fetchInitialReviews}
                                className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                            >
                                Thử lại
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* Đánh giá nổi bật của tài xế (data.featuredReview) */}
                            {featuredReview && (
                                <div className="space-y-1.5">
                                    <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                                        <span>★</span>
                                        <span>Đánh giá nổi bật</span>
                                    </span>
                                    <DriverReviewCard
                                        review={featuredReview}
                                        variant="featured"
                                    />
                                </div>
                            )}

                            {/* Toàn bộ danh sách đánh giá theo trang */}
                            <div className="space-y-2.5 pt-1">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-300">
                                        Tất cả đánh giá ({totalReviews})
                                    </span>
                                </div>

                                {totalReviews === 0 || reviews.length === 0 ? (
                                    <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800 text-center space-y-1.5">
                                        <p className="text-sm font-semibold text-slate-300">
                                            Chưa có đánh giá
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            Các đánh giá mới từ khách hàng sau chuyến đi sẽ hiển thị tại đây.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {reviews.map((rev, idx) => (
                                            <DriverReviewCard
                                                key={`rev_${idx}`}
                                                review={rev}
                                                variant="compact"
                                            />
                                        ))}

                                        {hasMore && (
                                            <div className="pt-2 text-center">
                                                <button
                                                    type="button"
                                                    onClick={handleLoadMore}
                                                    disabled={isLoadingMore}
                                                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition-all cursor-pointer disabled:opacity-50"
                                                >
                                                    {isLoadingMore ? 'Đang tải thêm...' : 'Tải thêm'}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="shrink-0 p-3.5 sm:p-4 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-400">
                        {totalReviews > 0 ? `Hiển thị ${reviews.length}/${totalReviews} đánh giá` : 'Chưa có đánh giá'}
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 cursor-pointer"
                    >
                        Đóng
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
