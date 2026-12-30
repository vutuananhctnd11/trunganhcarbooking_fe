import { apiClient } from './apiClient';

/**
 * Service kiểm tra và áp dụng mã giảm giá / Voucher
 */
export class DiscountService {
    /**
     * Xác thực mã giảm giá qua API (POST /discounts/validate)
     * @param {string} code - Mã giảm giá (VD: TRUNGANH50K)
     * @param {number|string} tripPrice - Giá cước ban đầu của chuyến đi
     * @param {string} customerPhone - Số điện thoại liên hệ dùng để đặt chuyến
     * @returns {Promise<any>} Response từ backend
     */
    async validateDiscount(code, tripPrice, customerPhone) {
        return apiClient.post('/discounts/validate', {
            code: String(code || '').trim().toUpperCase(),
            tripPrice: String(tripPrice || 0),
            customerPhone,
        }, {
            skipAuthHeaders: true,
            skipAuthRedirect: true,
        });
    }
}

export const discountService = new DiscountService();

