import { apiClient, ApiException } from './apiClient';
import { uploadService } from './upload.service';

const ADMIN_REQUEST = { authScope: 'admin', requireAuth: true };

async function getData(endpoint, params) {
    return (await apiClient.get(endpoint, params, ADMIN_REQUEST))?.data;
}

async function getList(endpoint, params) {
    const data = await getData(endpoint, params);
    if (!Array.isArray(data)) throw new ApiException('Dữ liệu danh sách từ máy chủ không hợp lệ.');
    return data;
}

async function getAllPages(endpoint, filters = {}) {
    const items = [];
    let page = 0;
    let totalPages;
    do {
        const data = await getData(endpoint, { ...filters, page, size: 50 });
        totalPages = data?.totalPages ?? data?.page?.totalPages;
        if (!Array.isArray(data?.content) || !Number.isInteger(totalPages)) {
            throw new ApiException('Dữ liệu phân trang từ máy chủ không hợp lệ.');
        }
        items.push(...data.content);
        page += 1;
    } while (page < totalPages);
    return items;
}

async function save(endpoint, payload, id) {
    const response = id == null
        ? await apiClient.post(endpoint, payload, ADMIN_REQUEST)
        : await apiClient.put(`${endpoint}/${id}`, payload, ADMIN_REQUEST);
    if (!response?.data) throw new ApiException('Máy chủ chưa trả về dữ liệu đã lưu.');
    return response.data;
}

function driverPayload(data) {
    const { password, ...fields } = data;
    return {
        ...fields,
        fullName: fields.fullName.trim(),
        phone: fields.phone.trim(),
        licensePlate: fields.licensePlate.trim(),
        ...(password?.trim() ? { password } : {}),
    };
}

export const adminService = {
    getAdminToken: () => apiClient.getAuthToken('admin'),
    logoutAdmin: () => apiClient.logout('admin'),

    async loginAdmin(phone, password) {
        const profile = await apiClient.login('admin', { phone, password });
        return { success: true, profile };
    },

    uploadImage: (file, folder) => uploadService.uploadImage(file, folder, ADMIN_REQUEST),

    getDrivers: (filters) => getList('/drivers', filters),
    getDriverById: (id) => getData(`/drivers/${id}`),
    createDriver: (data) => save('/drivers', driverPayload(data)),
    updateDriver: (id, data) => save('/drivers', driverPayload(data), id),
    deleteDriver: (id) => apiClient.delete(`/drivers/${id}`, ADMIN_REQUEST),
    toggleDriverActive: (id, isActive) => save('/drivers', { isActive }, id),
    approveDriver: async (id) => (await apiClient.post(`/drivers/${id}/approve`, undefined, ADMIN_REQUEST)).data,
    rejectDriver: async (id, reason) => (await apiClient.post(`/drivers/${id}/reject`, { reason }, ADMIN_REQUEST)).data,

    getPromotionTrips: () => getAllPages('/promotion-trips/all'),
    createPromotionTrip: (data) => save('/promotion-trips', data),
    updatePromotionTrip: (id, data) => save('/promotion-trips', data, id),
    deletePromotionTrip: (id) => apiClient.delete(`/promotion-trips/${id}`, ADMIN_REQUEST),

    getDiscounts: () => getAllPages('/discounts'),
    createDiscount: (data) => save('/discounts', data),
    updateDiscount: (id, data) => save('/discounts', data, id),
    deleteDiscount: (id) => apiClient.delete(`/discounts/${id}`, ADMIN_REQUEST),

    getBanners: () => getAllPages('/banners/all'),
    createBanner: (data) => save('/banners', data),
    updateBanner: (id, data) => save('/banners', data, id),
    deleteBanner: (id) => apiClient.delete(`/banners/${id}`, ADMIN_REQUEST),

    lookupBookingsByPhone: (phone) => getList('/bookings/history', { phone: phone.trim() }),
};
