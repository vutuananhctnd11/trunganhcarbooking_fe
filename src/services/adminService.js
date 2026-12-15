import { ENV } from '../config/env.config';
import { driverService } from './driverService';
import { uploadService } from './upload.service';
import { apiClient, ApiException } from './apiClient';

/**
 * Service Quản Trị Hệ Thống (Admin Service)
 * Quản lý toàn bộ API theo tài liệu OpenAPI 3.1.0 Trung Anh Car:
 * - 6. Admin Authentication APIs (Đăng nhập Admin)
 * - 4. Driver Management APIs (CRUD Tài xế & Phương tiện)
 * - 5. Promotion Trip APIs (CRUD Gói cước chuyến cố định)
 * - 8. Discount / Voucher APIs (CRUD Mã giảm giá)
 * - 7. Banner Management APIs (CRUD Banner chiến dịch)
 * - 8. Upload APIs (Cloudinary Upload)
 */

const STORAGE_KEYS = {
    ADMIN_TOKEN: 'tac_admin_token',
    ADMIN_DRIVERS: 'tac_admin_drivers_list',
    ADMIN_PROMOTIONS: 'tac_admin_promotions_list',
    ADMIN_DISCOUNTS: 'tac_admin_discounts_list',
    ADMIN_BANNERS: 'tac_admin_banners_list',
};

// Dữ liệu mẫu ban đầu cho Drivers
const DEFAULT_ADMIN_DRIVERS = [
    {
        id: 1,
        fullName: 'Trung Anh (Chủ xe)',
        phone: '0362882882',
        experienceYears: 8,
        vehicleModel: 'VinFast Limo Green (VF e34)',
        vehicleColor: '🔴 Đỏ Crimson (Đỏ đô ánh kim)',
        seatCount: 5,
        licensePlate: '35H - 182.29',
        telegramChatId: '123456789',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
        rating: 5.0,
        isActive: true,
        role: 'ADMIN',
        createdAt: '2026-11-01T08:00:00',
    },
    {
        id: 2,
        fullName: 'Tuấn Hưng',
        phone: '0988123456',
        experienceYears: 6,
        vehicleModel: 'VinFast VF 8 Plus',
        vehicleColor: '⚪ Trắng ngọc trai',
        seatCount: 5,
        licensePlate: '30L - 123.45',
        telegramChatId: '987654321',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
        rating: 4.9,
        isActive: true,
        role: 'DRIVER',
        createdAt: '2026-11-07T14:30:00',
    },
];

// Dữ liệu mẫu ban đầu cho Promotion Trips
const DEFAULT_ADMIN_PROMOTIONS = [
    {
        id: 1,
        badgeText: 'ĐẶT NHIỀU NHẤT',
        title: 'Đưa Đón Sân Bay Nội Bài',
        slug: 'dua-don-san-bay-noi-bai',
        description: 'Chuyến bay kịp giờ, khoang cốp rộng chứa 3-4 vali lớn',
        dropoffAddress: 'Sân bay Quốc tế Nội Bài, Phú Cường, Sóc Sơn, Hà Nội',
        travelTime: 45,
        price: 250000,
        priceUnit: '/ Trọn gói từ nội thành',
        extraKmPrice: 11900,
        extraKmNote: '11.900 đ/km cự ly xa',
        waitingFeeNote: 'Miễn phí chờ khi delay',
        features: [
            'Theo dõi giờ hạ cánh qua số hiệu chuyến bay',
            'Tài xế chủ động đến sớm 10 phút hỗ trợ hành lý',
            'Miễn phí chờ đợi khi chuyến bay bị delay',
            'Đón trả chuẩn sảnh ga T1 (Quốc nội) & T2 (Quốc tế)',
        ],
        buttonText: 'Chọn gói cước này',
        displayOrder: 1,
        isFeatured: true,
        isActive: true,
    },
    {
        id: 2,
        badgeText: 'HOT DEAL 900K',
        title: 'Trực Ninh ⇄ Sân Bay Nội Bài',
        slug: 'truc-ninh-san-bay-noi-bai',
        description: 'Đưa đón tận nhà, trọn gói bao vé cầu đường cao tốc, xe VinFast Limo Green điều hòa êm ái',
        dropoffAddress: 'Sân bay Quốc tế Nội Bài, Phú Cường, Sóc Sơn, Hà Nội',
        travelTime: 120,
        price: 900000,
        priceUnit: '/ Trọn gói 1 chiều',
        extraKmPrice: 10000,
        extraKmNote: '10.000 đ/km cự ly phát sinh',
        waitingFeeNote: 'Miễn phí chờ 45 phút sảnh sân bay',
        features: [
            'Bao trọn vé cầu đường cao tốc Pháp Vân - Cầu Giẽ',
            'Nước suối đóng chai & khăn lạnh miễn phí',
            'Hỗ trợ mang vác hành lý cẩn thận',
            'Cam kết không tăng giá giờ cao điểm',
        ],
        buttonText: 'Đặt chuyến ngay',
        displayOrder: 2,
        isFeatured: true,
        isActive: true,
    },
];

// Dữ liệu mẫu ban đầu cho Discounts
const DEFAULT_ADMIN_DISCOUNTS = [
    {
        id: 1,
        code: 'TRUNGANH50K',
        title: 'Giảm 50K cho chuyến đi sân bay',
        description: 'Áp dụng cho mọi chuyến xe có giá trị từ 200.000đ trở lên',
        discountType: 'FIXED_AMOUNT',
        discountValue: 50000,
        maxDiscountAmount: 100000,
        minTripPrice: 200000,
        usageLimit: 100,
        usedCount: 15,
        startAt: '2026-11-01T00:00:00',
        endAt: '2026-12-31T23:59:59',
        isActive: true,
    },
    {
        id: 2,
        code: 'VIP10',
        title: 'Ưu đãi khách hàng VIP 10%',
        description: 'Giảm 10% tổng cước chuyến đi đường dài',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        maxDiscountAmount: 150000,
        minTripPrice: 400000,
        usageLimit: 200,
        usedCount: 32,
        startAt: '2026-11-01T00:00:00',
        endAt: '2026-12-31T23:59:59',
        isActive: true,
    },
];

// Dữ liệu mẫu ban đầu cho Banners
const DEFAULT_ADMIN_BANNERS = [
    {
        id: 1,
        title: 'Trực Ninh ⇄ Nội Bài - Chỉ 900K',
        tagline: 'Đặt xe VinFast Limo Green trọn gói 900k/chuyến (Bao trọn xe) • Đón trả tận nơi',
        badge: 'HOT DEAL 900K',
        image: 'https://res.cloudinary.com/dzueehiwb/image/upload/v1793693689/banner_truc_ninh_noi_bai_zwoaat.png',
        alt: 'Đặt xe VinFast Limo Green từ Trực Ninh đến Nội Bài chỉ 900k Trung Anh Car',
        actionText: 'Đặt xe đi sân bay ngay',
        actionUrl: '/booking?route=truc-ninh-noi-bai',
        isGraphicBanner: true,
        displayOrder: 1,
        status: 'ACTIVE',
        startAt: '2026-11-01T00:00:00',
        endAt: '2026-12-31T23:59:59',
    },
    {
        id: 2,
        title: 'Hành Trình Du Lịch & Về Quê Êm Ái',
        tagline: 'Không gian tĩnh lặng, không mùi say xe • Cả gia đình thoải mái suốt chuyến đi xa',
        badge: 'GIA ĐÌNH YÊU THÍCH',
        image: 'https://res.cloudinary.com/dzueehiwb/image/upload/v1793692013/photo_2026-11-02_23-00-22_jsarg5.jpg',
        alt: 'Chiến dịch xe gia đình về quê du lịch',
        actionText: 'Xem báo giá đường dài',
        actionUrl: '/booking?route=du-lich-ve-que',
        isGraphicBanner: false,
        displayOrder: 2,
        status: 'ACTIVE',
        startAt: '2026-11-01T00:00:00',
        endAt: '2026-12-31T23:59:59',
    },
];

class AdminService {
    /**
     * Lấy token xác thực cho Admin (ưu tiên tac_admin_token, fallback sang token tài xế nếu có để BE kiểm tra phân quyền 403)
     */
    getAdminToken() {
        if (typeof window === 'undefined') return null;
        return localStorage.getItem(STORAGE_KEYS.ADMIN_TOKEN) || driverService.getAuthToken();
    }

    /**
     * Lưu token Admin vào localStorage
     */
    saveAdminToken(token) {
        if (typeof window === 'undefined' || !token) return;
        localStorage.setItem(STORAGE_KEYS.ADMIN_TOKEN, token);
    }

    /**
     * Đăng xuất Quản trị viên
     */
    logoutAdmin() {
        if (typeof window === 'undefined') return;
        localStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
    }

    /**
     * Tạo headers an toàn, tự động đính kèm accessToken vào header
     */
    getHeaders(custom = {}) {
        const token = this.getAdminToken();
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...custom,
        };
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
            headers['accessToken'] = token;
            headers['token'] = token;
        }
        return headers;
    }

    /**
     * Helper gọi fetch cho Admin APIs và kiểm tra common lỗi 401/403
     */
    async adminFetch(url, options = {}) {
        const res = await fetch(url, {
            ...options,
            headers: this.getHeaders(options.headers),
        });
        await apiClient.assertAuthorized(res, { authScope: 'admin', url });
        return res;
    }

    // ==========================================
    // 6. ADMIN AUTHENTICATION APIS
    // ==========================================

    /**
     * Đăng nhập Quản trị viên (POST /api/v1/auth/admin/login)
     */
    async loginAdmin(phone, password) {
        try {
            const res = await fetch(`${ENV.API_BASE_URL}/auth/admin/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ phone, password }),
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && (json.status === 200 || json.success || json.code === 200 || json.token || json.accessToken || json?.data?.token || json?.data?.accessToken)) {
                const data = json.data || json;
                const token = data?.accessToken || data?.token || json?.accessToken || json?.token;
                if (token) {
                    this.saveAdminToken(token);
                }
                return { success: true, data };
            }
            return { success: false, message: json.message || `Đăng nhập Admin thất bại (HTTP ${res.status})` };
        } catch (e) {
            return { success: false, message: e.message || 'Lỗi kết nối máy chủ' };
        }
    }

    /**
     * Đăng nhập nhanh Admin mẫu (POST /api/v1/auth/admin/demo)
     */
    async loginDemoAdmin() {
        try {
            const res = await fetch(`${ENV.API_BASE_URL}/auth/admin/demo`, {
                method: 'POST',
                headers: { 'Accept': 'application/json' },
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && (json.status === 200 || json.success || json.code === 200 || json.token || json.accessToken || json?.data?.token || json?.data?.accessToken)) {
                const data = json.data || json;
                const token = data?.accessToken || data?.token || json?.accessToken || json?.token;
                if (token) {
                    this.saveAdminToken(token);
                }
                return { success: true, data };
            }
            return { success: false, message: json.message || `Đăng nhập Admin mẫu thất bại (HTTP ${res.status})` };
        } catch (e) {
            return { success: false, message: e.message || 'Lỗi kết nối máy chủ' };
        }
    }

    // ==========================================
    // 8. UPLOAD APIS (CLOUDINARY)
    // ==========================================

    /**
     * Tải file ảnh lên Cloudinary trước khi tạo/sửa tài xế hoặc banner
     * @param {File|Blob} file
     * @param {'drivers'|'banners'|'promotions'|'general'} folder
     * @returns {Promise<{ url: string, publicId: string }>}
     */
    async uploadImage(file, folder = 'general') {
        return uploadService.uploadImage(file, folder);
    }

    // ==========================================
    // 4. DRIVER MANAGEMENT APIS (CRUD TÀI XẾ)
    // ==========================================

    /**
     * Lấy danh sách tài xế (GET /api/v1/drivers?isActive=...)
     */
    async getDrivers(filters = {}) {
        try {
            const params = new URLSearchParams();
            if (filters.isActive !== undefined && filters.isActive !== null && filters.isActive !== '') {
                params.append('isActive', filters.isActive);
            }

            const queryStr = params.toString() ? `?${params.toString()}` : '';
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/drivers${queryStr}`);
            if (res.ok) {
                const json = await res.json();
                const list = json?.data || json;
                if (Array.isArray(list)) {
                    localStorage.setItem(STORAGE_KEYS.ADMIN_DRIVERS, JSON.stringify(list));
                    return list;
                }
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('API /drivers error, fallback to local:', e);
        }

        const local = localStorage.getItem(STORAGE_KEYS.ADMIN_DRIVERS);
        let list = local ? JSON.parse(local) : DEFAULT_ADMIN_DRIVERS;
        if (filters.isActive !== undefined && filters.isActive !== null && filters.isActive !== '') {
            const boolVal = String(filters.isActive) === 'true';
            list = list.filter((d) => Boolean(d.isActive) === boolVal);
        }
        return list;
    }

    /**
     * Lấy chi tiết tài xế theo ID (GET /api/v1/drivers/{id})
     */
    async getDriverById(id) {
        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/drivers/${id}`);
            if (res.ok) {
                const json = await res.json();
                return json?.data || json;
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`API /drivers/${id} error:`, e);
        }
        const drivers = await this.getDrivers();
        return drivers.find((d) => String(d.id) === String(id)) || null;
    }

    /**
     * Tạo mới tài xế (POST /api/v1/drivers)
     * Request body: DriverRequest { fullName, phone, experienceYears, vehicleModel, vehicleColor, seatCount, licensePlate, telegramChatId, avatarUrl, rating, isActive }
     */
    async createDriver(driverData) {
        const payload = {
            fullName: driverData.fullName?.trim() || '',
            phone: driverData.phone?.trim() || '',
            experienceYears: Number(driverData.experienceYears) || 0,
            vehicleModel: driverData.vehicleModel?.trim() || '',
            vehicleColor: driverData.vehicleColor?.trim() || '🔴 Đỏ Crimson',
            seatCount: Number(driverData.seatCount) || 5,
            licensePlate: driverData.licensePlate?.trim() || '',
            telegramChatId: driverData.telegramChatId ? String(driverData.telegramChatId).trim() : null,
            avatarUrl: driverData.avatarUrl?.trim() || '',
            rating: typeof driverData.rating === 'number' ? driverData.rating : 5.0,
            isActive: driverData.isActive !== false,
        };

        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/drivers`, {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const json = await res.json();
                const newDriver = json?.data || json;
                await this.refreshLocalDrivers();
                return { success: true, data: newDriver };
            }
            const errJson = await res.json().catch(() => null);
            return { success: false, message: errJson?.message || `Lỗi tạo tài xế (HTTP ${res.status})` };
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('Backend createDriver failed, saving local:', e);
        }

        const drivers = await this.getDrivers();
        const newD = {
            ...payload,
            id: Date.now(),
            createdAt: new Date().toISOString(),
        };
        drivers.unshift(newD);
        localStorage.setItem(STORAGE_KEYS.ADMIN_DRIVERS, JSON.stringify(drivers));
        return { success: true, data: newD };
    }

    /**
     * Cập nhật tài xế (PUT /api/v1/drivers/{id})
     */
    async updateDriver(id, updateData) {
        const payload = {
            fullName: updateData.fullName?.trim() || '',
            phone: updateData.phone?.trim() || '',
            experienceYears: Number(updateData.experienceYears) || 0,
            vehicleModel: updateData.vehicleModel?.trim() || '',
            vehicleColor: updateData.vehicleColor?.trim() || '🔴 Đỏ Crimson',
            seatCount: Number(updateData.seatCount) || 5,
            licensePlate: updateData.licensePlate?.trim() || '',
            telegramChatId: updateData.telegramChatId ? String(updateData.telegramChatId).trim() : null,
            avatarUrl: updateData.avatarUrl?.trim() || '',
            rating: typeof updateData.rating === 'number' ? updateData.rating : 5.0,
            isActive: updateData.isActive !== false,
        };

        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/drivers/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const json = await res.json();
                await this.refreshLocalDrivers();
                return { success: true, data: json?.data || json };
            }
            const errJson = await res.json().catch(() => null);
            return { success: false, message: errJson?.message || `Lỗi cập nhật tài xế (HTTP ${res.status})` };
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`Backend updateDriver ${id} failed:`, e);
        }

        const drivers = await this.getDrivers();
        const idx = drivers.findIndex((d) => String(d.id) === String(id));
        if (idx !== -1) {
            drivers[idx] = { ...drivers[idx], ...payload, updatedAt: new Date().toISOString() };
            localStorage.setItem(STORAGE_KEYS.ADMIN_DRIVERS, JSON.stringify(drivers));
            return { success: true, data: drivers[idx] };
        }
        return { success: false, message: 'Không tìm thấy tài xế' };
    }

    /**
     * Xóa tài xế (DELETE /api/v1/drivers/{id})
     */
    async deleteDriver(id) {
        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/drivers/${id}`, {
                method: 'DELETE',
            });
            if (res.ok) {
                await this.refreshLocalDrivers();
                return { success: true };
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`Backend deleteDriver ${id} failed:`, e);
        }

        const drivers = await this.getDrivers();
        const filtered = drivers.filter((d) => String(d.id) !== String(id));
        localStorage.setItem(STORAGE_KEYS.ADMIN_DRIVERS, JSON.stringify(filtered));
        return { success: true };
    }

    /**
     * Kích hoạt hoặc vô hiệu hóa tài xế
     */
    async toggleDriverActive(id, isActive) {
        const driver = await this.getDriverById(id);
        if (!driver) return { success: false, message: 'Không tìm thấy tài xế' };
        return this.updateDriver(id, { ...driver, isActive });
    }

    async refreshLocalDrivers() {
        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/drivers`);
            if (res.ok) {
                const json = await res.json();
                const list = json?.data || json;
                if (Array.isArray(list)) {
                    localStorage.setItem(STORAGE_KEYS.ADMIN_DRIVERS, JSON.stringify(list));
                }
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
        }
    }

    // ==========================================
    // 5. PROMOTION TRIP APIS (CRUD GÓI CƯỚC CHUYẾN CỐ ĐỊNH)
    // ==========================================

    /**
     * Lấy danh sách tất cả gói cước chuyến cố định (GET /api/v1/promotion-trips/all)
     */
    async getPromotionTrips(page = 0, size = 50, isActive = null) {
        try {
            const params = new URLSearchParams({
                page: String(page),
                size: String(size),
                sort: 'displayOrder,asc',
            });
            if (isActive !== null && isActive !== undefined) {
                params.append('isActive', String(isActive));
            }

            const res = await this.adminFetch(`${ENV.API_BASE_URL}/promotion-trips/all?${params.toString()}`);
            if (res.ok) {
                const json = await res.json();
                const list = json?.data?.content || json?.data || json;
                if (Array.isArray(list)) {
                    localStorage.setItem(STORAGE_KEYS.ADMIN_PROMOTIONS, JSON.stringify(list));
                    return list;
                }
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('API /promotion-trips/all error, fallback local:', e);
        }
        const local = localStorage.getItem(STORAGE_KEYS.ADMIN_PROMOTIONS);
        return local ? JSON.parse(local) : DEFAULT_ADMIN_PROMOTIONS;
    }

    /**
     * Tạo mới gói cước chuyến cố định quảng cáo (POST /api/v1/promotion-trips)
     */
    async createPromotionTrip(data) {
        const payload = {
            badgeText: data.badgeText || '',
            title: data.title?.trim() || '',
            slug: data.slug?.trim() || data.title?.toLowerCase().replace(/[^a-z0-9]/g, '-'),
            description: data.description || '',
            dropoffAddress: data.dropoffAddress || '',
            travelTime: Number(data.travelTime) || 45,
            price: Number(data.price) || 0,
            priceUnit: data.priceUnit || '/ Trọn gói từ nội thành',
            extraKmPrice: Number(data.extraKmPrice) || 11900,
            extraKmNote: data.extraKmNote || '',
            waitingFeeNote: data.waitingFeeNote || '',
            features: Array.isArray(data.features)
                ? data.features
                : (data.features || '').split('\n').map((s) => s.trim()).filter(Boolean),
            buttonText: data.buttonText || 'Chọn gói cước này',
            displayOrder: Number(data.displayOrder) || 1,
            isFeatured: data.isFeatured !== false,
            isActive: data.isActive !== false,
        };

        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/promotion-trips`, {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const json = await res.json();
                return { success: true, data: json?.data || json };
            }
            const errJson = await res.json().catch(() => null);
            return { success: false, message: errJson?.message || `Lỗi tạo gói cước (HTTP ${res.status})` };
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('Backend createPromotionTrip error, saving local:', e);
        }

        const list = await this.getPromotionTrips();
        const newItem = { ...payload, id: Date.now() };
        list.push(newItem);
        localStorage.setItem(STORAGE_KEYS.ADMIN_PROMOTIONS, JSON.stringify(list));
        return { success: true, data: newItem };
    }

    /**
     * Cập nhật thông tin gói cước chuyến cố định (PUT /api/v1/promotion-trips/{id})
     */
    async updatePromotionTrip(id, data) {
        const payload = {
            badgeText: data.badgeText || '',
            title: data.title?.trim() || '',
            slug: data.slug?.trim() || data.title?.toLowerCase().replace(/[^a-z0-9]/g, '-'),
            description: data.description || '',
            dropoffAddress: data.dropoffAddress || '',
            travelTime: Number(data.travelTime) || 45,
            price: Number(data.price) || 0,
            priceUnit: data.priceUnit || '/ Trọn gói từ nội thành',
            extraKmPrice: Number(data.extraKmPrice) || 11900,
            extraKmNote: data.extraKmNote || '',
            waitingFeeNote: data.waitingFeeNote || '',
            features: Array.isArray(data.features)
                ? data.features
                : (data.features || '').split('\n').map((s) => s.trim()).filter(Boolean),
            buttonText: data.buttonText || 'Chọn gói cước này',
            displayOrder: Number(data.displayOrder) || 1,
            isFeatured: data.isFeatured !== false,
            isActive: data.isActive !== false,
        };

        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/promotion-trips/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const json = await res.json();
                return { success: true, data: json?.data || json };
            }
            const errJson = await res.json().catch(() => null);
            return { success: false, message: errJson?.message || `Lỗi cập nhật gói cước (HTTP ${res.status})` };
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`Backend updatePromotionTrip ${id} error:`, e);
        }

        const list = await this.getPromotionTrips();
        const idx = list.findIndex((item) => String(item.id) === String(id));
        if (idx !== -1) {
            list[idx] = { ...list[idx], ...payload, updatedAt: new Date().toISOString() };
            localStorage.setItem(STORAGE_KEYS.ADMIN_PROMOTIONS, JSON.stringify(list));
            return { success: true, data: list[idx] };
        }
        return { success: false, message: 'Không tìm thấy gói cước' };
    }

    /**
     * Xóa gói cước chuyến cố định (DELETE /api/v1/promotion-trips/{id})
     */
    async deletePromotionTrip(id) {
        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/promotion-trips/${id}`, {
                method: 'DELETE',
            });
            if (res.ok) {
                return { success: true };
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`Backend deletePromotionTrip ${id} error:`, e);
        }

        const list = await this.getPromotionTrips();
        const filtered = list.filter((item) => String(item.id) !== String(id));
        localStorage.setItem(STORAGE_KEYS.ADMIN_PROMOTIONS, JSON.stringify(filtered));
        return { success: true };
    }

    // ==========================================
    // 8. DISCOUNT / VOUCHER APIS (CRUD MÃ GIẢM GIÁ)
    // ==========================================

    /**
     * Lấy danh sách mã giảm giá (GET /api/v1/discounts)
     */
    async getDiscounts(page = 0, size = 50, isActive = null) {
        try {
            const params = new URLSearchParams({
                page: String(page),
                size: String(size),
                sort: 'createdAt,desc',
            });
            if (isActive !== null && isActive !== undefined) {
                params.append('isActive', String(isActive));
            }

            const res = await this.adminFetch(`${ENV.API_BASE_URL}/discounts?${params.toString()}`);
            if (res.ok) {
                const json = await res.json();
                const list = json?.data?.content || json?.data || json;
                if (Array.isArray(list)) {
                    localStorage.setItem(STORAGE_KEYS.ADMIN_DISCOUNTS, JSON.stringify(list));
                    return list;
                }
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('API /discounts error, fallback local:', e);
        }

        const local = localStorage.getItem(STORAGE_KEYS.ADMIN_DISCOUNTS);
        return local ? JSON.parse(local) : DEFAULT_ADMIN_DISCOUNTS;
    }

    /**
     * Tạo mới mã giảm giá (POST /api/v1/discounts)
     */
    async createDiscount(data) {
        const payload = {
            code: (data.code || '').toUpperCase().trim(),
            title: data.title?.trim() || '',
            description: data.description || '',
            discountType: data.discountType || 'FIXED_AMOUNT',
            discountValue: Number(data.discountValue) || 0,
            maxDiscountAmount: data.maxDiscountAmount ? Number(data.maxDiscountAmount) : null,
            minTripPrice: Number(data.minTripPrice) || 0,
            usageLimit: data.usageLimit ? Number(data.usageLimit) : null,
            startAt: data.startAt || '2026-11-01T00:00:00',
            endAt: data.endAt || '2026-12-31T23:59:59',
            isActive: data.isActive !== false,
        };

        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/discounts`, {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const json = await res.json();
                return { success: true, data: json?.data || json };
            }
            const errJson = await res.json().catch(() => null);
            return { success: false, message: errJson?.message || `Lỗi tạo voucher (HTTP ${res.status})` };
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('Backend createDiscount error, saving local:', e);
        }

        const list = await this.getDiscounts();
        const newD = { ...payload, id: Date.now(), usedCount: 0 };
        list.unshift(newD);
        localStorage.setItem(STORAGE_KEYS.ADMIN_DISCOUNTS, JSON.stringify(list));
        return { success: true, data: newD };
    }

    /**
     * Cập nhật mã giảm giá (PUT /api/v1/discounts/{id})
     */
    async updateDiscount(id, data) {
        const payload = {
            code: (data.code || '').toUpperCase().trim(),
            title: data.title?.trim() || '',
            description: data.description || '',
            discountType: data.discountType || 'FIXED_AMOUNT',
            discountValue: Number(data.discountValue) || 0,
            maxDiscountAmount: data.maxDiscountAmount ? Number(data.maxDiscountAmount) : null,
            minTripPrice: Number(data.minTripPrice) || 0,
            usageLimit: data.usageLimit ? Number(data.usageLimit) : null,
            startAt: data.startAt || '2026-11-01T00:00:00',
            endAt: data.endAt || '2026-12-31T23:59:59',
            isActive: data.isActive !== false,
        };

        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/discounts/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const json = await res.json();
                return { success: true, data: json?.data || json };
            }
            const errJson = await res.json().catch(() => null);
            return { success: false, message: errJson?.message || `Lỗi cập nhật voucher (HTTP ${res.status})` };
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`Backend updateDiscount ${id} error:`, e);
        }

        const list = await this.getDiscounts();
        const idx = list.findIndex((item) => String(item.id) === String(id));
        if (idx !== -1) {
            list[idx] = { ...list[idx], ...payload, updatedAt: new Date().toISOString() };
            localStorage.setItem(STORAGE_KEYS.ADMIN_DISCOUNTS, JSON.stringify(list));
            return { success: true, data: list[idx] };
        }
        return { success: false, message: 'Không tìm thấy mã giảm giá' };
    }

    /**
     * Xóa mã giảm giá (DELETE /api/v1/discounts/{id})
     */
    async deleteDiscount(id) {
        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/discounts/${id}`, {
                method: 'DELETE',
            });
            if (res.ok) {
                return { success: true };
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`Backend deleteDiscount ${id} error:`, e);
        }

        const list = await this.getDiscounts();
        const filtered = list.filter((item) => String(item.id) !== String(id));
        localStorage.setItem(STORAGE_KEYS.ADMIN_DISCOUNTS, JSON.stringify(filtered));
        return { success: true };
    }

    // ==========================================
    // 7. BANNER MANAGEMENT APIS (CRUD BANNER)
    // ==========================================

    /**
     * Lấy danh sách tất cả banner (GET /api/v1/banners/all)
     */
    async getBanners(page = 0, size = 50, status = null) {
        try {
            const params = new URLSearchParams({
                page: String(page),
                size: String(size),
                sort: 'displayOrder,asc',
            });
            if (status) {
                params.append('status', status);
            }

            const res = await this.adminFetch(`${ENV.API_BASE_URL}/banners/all?${params.toString()}`);
            if (res.ok) {
                const json = await res.json();
                const list = json?.data?.content || json?.data || json;
                if (Array.isArray(list)) {
                    localStorage.setItem(STORAGE_KEYS.ADMIN_BANNERS, JSON.stringify(list));
                    return list;
                }
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('API /banners/all error, fallback local:', e);
        }

        const local = localStorage.getItem(STORAGE_KEYS.ADMIN_BANNERS);
        return local ? JSON.parse(local) : DEFAULT_ADMIN_BANNERS;
    }

    /**
     * Tạo mới banner (POST /api/v1/banners)
     */
    async createBanner(data) {
        const payload = {
            title: data.title?.trim() || '',
            tagline: data.tagline || '',
            badge: data.badge || '',
            image: data.image?.trim() || '',
            alt: data.alt?.trim() || data.title?.trim() || 'Banner Trung Anh Car',
            actionText: data.actionText || 'Đặt xe ngay',
            actionUrl: data.actionUrl || '/#booking-trip-info',
            isGraphicBanner: data.isGraphicBanner !== false,
            displayOrder: Number(data.displayOrder) || 1,
            status: data.status || 'ACTIVE',
            startAt: data.startAt || '2026-11-01T00:00:00',
            endAt: data.endAt || '2026-12-31T23:59:59',
        };

        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/banners`, {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const json = await res.json();
                return { success: true, data: json?.data || json };
            }
            const errJson = await res.json().catch(() => null);
            return { success: false, message: errJson?.message || `Lỗi tạo banner (HTTP ${res.status})` };
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('Backend createBanner error, saving local:', e);
        }

        const list = await this.getBanners();
        const newB = { ...payload, id: Date.now() };
        list.push(newB);
        localStorage.setItem(STORAGE_KEYS.ADMIN_BANNERS, JSON.stringify(list));
        return { success: true, data: newB };
    }

    /**
     * Cập nhật banner (PUT /api/v1/banners/{id})
     */
    async updateBanner(id, data) {
        const payload = {
            title: data.title?.trim() || '',
            tagline: data.tagline || '',
            badge: data.badge || '',
            image: data.image?.trim() || '',
            alt: data.alt?.trim() || data.title?.trim() || 'Banner Trung Anh Car',
            actionText: data.actionText || 'Đặt xe ngay',
            actionUrl: data.actionUrl || '/#booking-trip-info',
            isGraphicBanner: data.isGraphicBanner !== false,
            displayOrder: Number(data.displayOrder) || 1,
            status: data.status || 'ACTIVE',
            startAt: data.startAt || '2026-11-01T00:00:00',
            endAt: data.endAt || '2026-12-31T23:59:59',
        };

        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/banners/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const json = await res.json();
                return { success: true, data: json?.data || json };
            }
            const errJson = await res.json().catch(() => null);
            return { success: false, message: errJson?.message || `Lỗi cập nhật banner (HTTP ${res.status})` };
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`Backend updateBanner ${id} error:`, e);
        }

        const list = await this.getBanners();
        const idx = list.findIndex((item) => String(item.id) === String(id));
        if (idx !== -1) {
            list[idx] = { ...list[idx], ...payload, updatedAt: new Date().toISOString() };
            localStorage.setItem(STORAGE_KEYS.ADMIN_BANNERS, JSON.stringify(list));
            return { success: true, data: list[idx] };
        }
        return { success: false, message: 'Không tìm thấy banner' };
    }

    /**
     * Xóa banner (DELETE /api/v1/banners/{id})
     */
    async deleteBanner(id) {
        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/banners/${id}`, {
                method: 'DELETE',
            });
            if (res.ok) {
                return { success: true };
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn(`Backend deleteBanner ${id} error:`, e);
        }

        const list = await this.getBanners();
        const filtered = list.filter((item) => String(item.id) !== String(id));
        localStorage.setItem(STORAGE_KEYS.ADMIN_BANNERS, JSON.stringify(filtered));
        return { success: true };
    }

    // ==========================================
    // 1 & 2. BOOKINGS & TRIP TRACKING (TRA CỨU ĐƠN HÀNG)
    // ==========================================

    async lookupBookingsByPhone(phone) {
        const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
        if (!cleanPhone) return [];
        try {
            const res = await this.adminFetch(`${ENV.API_BASE_URL}/bookings/upcoming?phone=${encodeURIComponent(cleanPhone)}`);
            if (res.ok) {
                const json = await res.json();
                const list = json?.data || json;
                if (Array.isArray(list) && list.length > 0) return list;
            }
        } catch (e) {
            if (e instanceof ApiException && (e.status === 401 || e.status === 403)) throw e;
            console.warn('API /bookings/upcoming error:', e);
        }
        const allTrips = driverService.getAllTrips();
        return allTrips.filter((t) => (t.customerPhone || '').replace(/[^0-9]/g, '') === cleanPhone);
    }
}

export const adminService = new AdminService();
