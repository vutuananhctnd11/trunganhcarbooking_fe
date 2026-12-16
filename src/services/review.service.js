import { apiClient, ApiException } from './apiClient';

/**
 * Định dạng thời gian đánh giá yyyy-MM-dd'T'HH:mm:ss -> HH:mm • dd/MM/yyyy
 * Trả về chuỗi rỗng nếu reviewedAt bị null hoặc không hợp lệ.
 */
export function formatReviewedAt(reviewedAt) {
    if (!reviewedAt) return '';
    try {
        const str = String(reviewedAt).trim();
        if (str.includes('T')) {
            const [datePart, timePart] = str.split('T');
            const [y, m, d] = datePart.split('-');
            const hhmm = timePart ? timePart.slice(0, 5) : '';
            if (y && m && d) {
                return hhmm ? `${hhmm} • ${d}/${m}/${y}` : `${d}/${m}/${y}`;
            }
        }
        const dateObj = new Date(str);
        if (isNaN(dateObj.getTime())) return str;
        const time = dateObj.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        const date = dateObj.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
        return `${time} • ${date}`;
    } catch {
        return '';
    }
}

export class ReviewService {
    buildBearerHeader(includeAuth = false, authScope = 'admin') {
        if (!includeAuth) return {};
        const token = apiClient.getAuthToken(authScope);
        return token ? { Authorization: `Bearer ${token}` } : {};
    }

    /**
     * 11.1 Đánh giá chuyến đi (Công khai, không cần Bearer token)
     * GET /api/v1/trips/{code}/review
     */
    async getTripReview(tripCode) {
        if (!tripCode) {
            return { tripCode: '', review: null };
        }
        try {
            const res = await apiClient.get(
                `/trips/${encodeURIComponent(tripCode)}/review`,
                undefined,
                { skipAuthHeaders: true, skipAuthRedirect: true }
            );
            const data = res?.data || res;
            return {
                tripCode: data?.tripCode || tripCode,
                review: data?.review ?? null,
            };
        } catch (err) {
            if (err instanceof ApiException) {
                const defaultCode = err.status === 404 ? 'TRIP_NOT_FOUND' : err.status === 401 ? 'UNAUTHORIZED' : err.status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST';
                const errorCode = err.data?.errorCode || defaultCode;
                throw new ApiException(err.message, err.status, { ...err.data, errorCode });
            }
            throw err;
        }
    }

    /**
     * 11.2 Lấy danh sách đánh giá tài xế theo trang
     * GET /api/v1/drivers/{driverId}/reviews?page=0&size=10
     * Gửi Bearer token khi ở màn Admin hoặc Tài xế để nhận thêm trường comment.
     */
    async getDriverReviews(driverId, options = {}) {
        const {
            page = 0,
            size = 10,
            includeAuth = false,
            authScope = 'admin',
        } = options;

        const safePage = Math.max(0, parseInt(page, 10) || 0);
        const safeSize = Math.min(50, Math.max(1, parseInt(size, 10) || 10));
        const headers = this.buildBearerHeader(includeAuth, authScope);

        try {
            const res = await apiClient.get(
                `/drivers/${encodeURIComponent(driverId)}/reviews`,
                { page: safePage, size: safeSize },
                {
                    skipAuthHeaders: true,
                    skipAuthRedirect: !includeAuth,
                    authScope,
                    headers,
                }
            );
            const data = res?.data || res || {};
            return {
                driverId: data.driverId ?? driverId,
                driver: data.driver || null,
                averageRating: data.averageRating ?? null,
                totalReviews: typeof data.totalReviews === 'number' ? data.totalReviews : 0,
                page: typeof data.page === 'number' ? data.page : safePage,
                size: typeof data.size === 'number' ? data.size : safeSize,
                featuredReview: data.featuredReview ?? null,
                reviews: Array.isArray(data.reviews) ? data.reviews : [],
            };
        } catch (err) {
            if (err instanceof ApiException) {
                const defaultCode = err.status === 404 ? 'DRIVER_NOT_FOUND' : err.status === 401 ? 'UNAUTHORIZED' : err.status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST';
                const errorCode = err.data?.errorCode || defaultCode;
                throw new ApiException(err.message, err.status, { ...err.data, errorCode });
            }
            throw err;
        }
    }

    /**
     * 11.3 Lấy danh sách đánh giá nổi bật (4-5 sao của các chuyến đã hoàn thành)
     * GET /api/v1/reviews/featured?limit=5 hoặc kèm driverId
     */
    async getFeaturedReviews(options = {}) {
        const {
            limit = 5,
            driverId = null,
            includeAuth = false,
            authScope = 'admin',
        } = options;

        const safeLimit = Math.min(10, Math.max(1, parseInt(limit, 10) || 5));
        const params = { limit: safeLimit };
        if (driverId !== null && driverId !== undefined && driverId !== '') {
            params.driverId = driverId;
        }

        const headers = this.buildBearerHeader(includeAuth, authScope);

        try {
            const res = await apiClient.get('/reviews/featured', params, {
                skipAuthHeaders: true,
                skipAuthRedirect: !includeAuth,
                authScope,
                headers,
            });
            const list = res?.data ?? res;
            return Array.isArray(list) ? list : [];
        } catch (err) {
            if (err instanceof ApiException) {
                const defaultCode = err.status === 404 ? 'DRIVER_NOT_FOUND' : err.status === 401 ? 'UNAUTHORIZED' : err.status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST';
                const errorCode = err.data?.errorCode || defaultCode;
                throw new ApiException(err.message, err.status, { ...err.data, errorCode });
            }
            throw err;
        }
    }
}

export const reviewService = new ReviewService();
