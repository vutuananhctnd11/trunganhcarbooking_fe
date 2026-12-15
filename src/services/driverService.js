import { ENV } from '../config/env.config';
import { uploadService } from './upload.service';
/**
 * Dịch vụ Quản lý Tài xế & Lịch trình Chuyến đi (Driver Service)
 * Lưu trữ dữ liệu an toàn trên localStorage, hỗ trợ xem lịch trình 30 ngày,
 * chỉnh sửa giá cước, thời gian đón và phát hiện các chuyến sắp xuất phát.
 */
const STORAGE_KEYS = {
    CURRENT_DRIVER: 'tac_current_driver',
    AUTH_TOKEN: 'tac_driver_token',
    ACCESS_TOKEN: 'accessToken',
    DRIVER_TOKEN: 'driverToken',
    DRIVERS_LIST: 'tac_registered_drivers',
    TRIPS_LIST: 'tac_driver_trips_data',
};
// Tài xế mẫu mặc định của Trung Anh Car
export const DEFAULT_DRIVERS = [
    {
        id: 'driver_trung_anh',
        name: 'Trung Anh (Chủ xe)',
        phone: '0362882882',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
        carModel: 'VinFast Limo Green (VF e34)',
        plateNumber: '30K - 868.86',
        rating: 5.0,
        totalTrips: 1420,
    },
    {
        id: 'driver_tuan_hung',
        name: 'Tuấn Hưng',
        phone: '0988123456',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
        carModel: 'VinFast VF 8 Plus Đỏ',
        plateNumber: '30L - 123.45',
        rating: 4.9,
        totalTrips: 980,
    },
];
// Định dạng ngày theo chuẩn YYYY-MM-DD
export function formatDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}
// Khởi tạo danh sách chuyến đi mẫu trải dài trong 30 ngày tới
function generateInitialTrips(driverId) {
    const trips = [];
    const now = new Date();
    // 1. Chuyến sắp xuất phát ngay hôm nay (sau thời điểm hiện tại khoảng 35 phút)
    const urgentTime = new Date(now.getTime() + 35 * 60 * 1000);
    const urgentHour = String(urgentTime.getHours()).padStart(2, '0');
    const urgentMin = String(urgentTime.getMinutes()).padStart(2, '0');
    trips.push({
        id: 'trip_urgent_1',
        tripCode: 'TAC-' + Math.floor(1000 + Math.random() * 9000),
        driverId,
        customerName: 'Anh Vũ Hoàng (Khách VIP)',
        customerPhone: '0912.888.999',
        customerZalo: '0912888999',
        pickupAddress: 'Thị trấn Cổ Lễ, Huyện Trực Ninh, Nam Định',
        dropoffAddress: 'Sân bay Quốc tế Nội Bài - Nhà ga T1',
        pickupDate: formatDateKey(now),
        pickupTime: `${urgentHour}:${urgentMin}`,
        estimatedPrice: 900000,
        distanceKm: 135,
        passengers: 3,
        carModel: 'VinFast Limo Green (VF e34)',
        status: 'ACCEPTED',
        note: 'Khách mang 2 vali to đi công tác nước ngoài. Cần đón đúng giờ sảnh T1.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    });
    // 2. Chuyến chiều tối nay (sau 4 tiếng nữa)
    const laterToday = new Date(now.getTime() + 4 * 60 * 60 * 1000);
    trips.push({
        id: 'trip_today_2',
        tripCode: 'TAC-' + Math.floor(1000 + Math.random() * 9000),
        driverId,
        customerName: 'Chị Mai Linh',
        customerPhone: '0983.456.789',
        pickupAddress: 'Vinhomes Smart City, Tây Mỗ, Nam Từ Liêm, Hà Nội',
        dropoffAddress: 'Thị trấn Liễu Đề, Huyện Nghĩa Hưng, Nam Định',
        pickupDate: formatDateKey(now),
        pickupTime: `${String(laterToday.getHours()).padStart(2, '0')}:00`,
        estimatedPrice: 750000,
        distanceKm: 110,
        passengers: 2,
        carModel: 'VinFast Limo Green (VF e34)',
        status: 'PENDING',
        note: 'Gia đình có trẻ nhỏ, lái xe êm ái.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    });
    // 3. Khởi tạo các chuyến đi trong 30 ngày tiếp theo
    const sampleRoutes = [
        {
            cust: 'Bác Nguyễn Văn Thành',
            phone: '0977.112.233',
            pickup: 'Xã Liêm Hải, Huyện Trực Ninh, Nam Định',
            drop: 'Bệnh viện Bạch Mai, Đống Đa, Hà Nội',
            price: 650000,
            km: 95,
            time: '06:00',
            note: 'Đi khám định kỳ, mang theo xe lăn gấp gọn.',
        },
        {
            cust: 'Đoàn gia đình Anh Tuấn',
            phone: '0904.333.555',
            pickup: 'Khu đô thị Times City, Hai Bà Trưng, Hà Nội',
            drop: 'Thị trấn Cổ Lễ, Huyện Trực Ninh, Nam Định',
            price: 700000,
            km: 105,
            time: '14:30',
            note: 'Xe êm ái, điều hòa mát vừa phải.',
        },
        {
            cust: 'Chị Bích Ngọc',
            phone: '0915.678.901',
            pickup: 'Xã Trực Cường, Trực Ninh, Nam Định',
            drop: 'Sân bay Quốc tế Nội Bài - Sảnh Quốc tế T2',
            price: 900000,
            km: 140,
            time: '08:00',
            note: 'Đi chuyến bay 12h trưa, đón sớm tránh tắc đường vành đai 3.',
        },
        {
            cust: 'Anh Đức Mạnh',
            phone: '0936.789.123',
            pickup: 'Sân bay Quốc tế Nội Bài, Hà Nội',
            drop: 'Xã Trực Nội, Trực Ninh, Nam Định',
            price: 900000,
            km: 138,
            time: '16:00',
            note: 'Chuyến bay đáp lúc 15:30. Biển tên đón khách tại cột 10.',
        },
        {
            cust: 'Doanh nhân Trần Quang',
            phone: '0989.999.888',
            pickup: 'Khách sạn Daewoo, Ba Đình, Hà Nội',
            drop: 'KCN Bảo Minh, Vụ Bản, Nam Định',
            price: 600000,
            km: 88,
            time: '07:30',
            note: 'Gặp đối tác sản xuất, tài xế trang phục lịch sự.',
        },
        {
            cust: 'Gia đình Chị Hương Giang',
            phone: '0944.222.111',
            pickup: 'Xã Phương Định, Trực Ninh, Nam Định',
            drop: 'Ga Hà Nội, Hoàn Kiếm, Hà Nội',
            price: 650000,
            km: 100,
            time: '11:00',
            note: 'Đi tàu hỏa chiều lúc 15:00.',
        },
    ];
    for (let i = 1; i <= 30; i++) {
        const tripDate = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
        if (i % 2 === 0 || i % 3 === 0 || i === 1) {
            const route = sampleRoutes[(i * 3) % sampleRoutes.length];
            trips.push({
                id: `trip_day_${i}_1`,
                tripCode: 'TAC-' + (7000 + i * 17),
                driverId,
                customerName: route.cust,
                customerPhone: route.phone,
                customerZalo: route.phone.replace(/[^0-9]/g, ''),
                pickupAddress: route.pickup,
                dropoffAddress: route.drop,
                pickupDate: formatDateKey(tripDate),
                pickupTime: route.time,
                estimatedPrice: route.price,
                distanceKm: route.km,
                passengers: 2 + (i % 3),
                carModel: 'VinFast Limo Green (VF e34)',
                status: i === 1 ? 'ACCEPTED' : 'PENDING',
                note: route.note,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            });
            if (tripDate.getDay() === 0 || tripDate.getDay() === 6) {
                const returnRoute = sampleRoutes[(i * 2 + 1) % sampleRoutes.length];
                trips.push({
                    id: `trip_day_${i}_2`,
                    tripCode: 'TAC-' + (8000 + i * 19),
                    driverId,
                    customerName: returnRoute.cust,
                    customerPhone: returnRoute.phone,
                    customerZalo: returnRoute.phone.replace(/[^0-9]/g, ''),
                    pickupAddress: returnRoute.pickup,
                    dropoffAddress: returnRoute.drop,
                    pickupDate: formatDateKey(tripDate),
                    pickupTime: '17:30',
                    estimatedPrice: returnRoute.price,
                    distanceKm: returnRoute.km,
                    passengers: 3,
                    carModel: 'VinFast Limo Green (VF e34)',
                    status: 'PENDING',
                    note: returnRoute.note,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                });
            }
        }
    }
    return trips;
}
// ---------------- API FUNCTIONS CHO TÀI XẾ ----------------
export const driverService = {
    /**
     * Lấy danh sách tài xế từ Backend API (GET http://localhost:8080/api/v1/drivers?isActive=true)
     */
    async getDrivers(isActive = true) {
        try {
            const url = `${ENV.API_BASE_URL}/drivers?isActive=${isActive}`;
            const res = await fetch(url, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
            });
            if (res.ok) {
                const json = await res.json();
                let list = [];
                if (Array.isArray(json)) {
                    list = json;
                } else if (Array.isArray(json?.data?.content)) {
                    list = json.data.content;
                } else if (Array.isArray(json?.data)) {
                    list = json.data;
                } else if (Array.isArray(json?.content)) {
                    list = json.content;
                }

                if (Array.isArray(list) && list.length > 0) {
                    return list.map((d) => {
                        const isMainDriver = d.id === 1 || String(d.id) === '1' || (d.fullName && d.fullName.toLowerCase().includes('trung anh'));
                        let avatar = d.avatar || d.avatarUrl;
                        if (!avatar || avatar.includes('example.com')) {
                            avatar = isMainDriver
                                ? 'https://res.cloudinary.com/dzueehiwb/image/upload/v1793693693/profile_driver_fcgfb8.png'
                                : 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80';
                        }

                        return {
                            id: String(d.id),
                            name: d.fullName || d.name || 'Tài xế',
                            fullName: d.fullName || d.name,
                            phone: d.phone || '0362.882.882',
                            avatar,
                            carModel: d.vehicleModel || d.carModel || 'VinFast Limo Green (VF e34)',
                            vehicleModel: d.vehicleModel || d.carModel,
                            plateNumber: d.licensePlate || d.plateNumber || '30K - 868.86',
                            licensePlate: d.licensePlate || d.plateNumber,
                            rating: typeof d.rating === 'number' ? d.rating : 5.0,
                            tripsCount: d.totalTrips || d.tripsCount || 1420,
                            totalTrips: d.totalTrips || d.tripsCount || 1420,
                            experienceYears: d.experienceYears || 5,
                            seatCount: d.seatCount || 5,
                            isActive: d.isActive !== undefined ? d.isActive : true,
                            telegramChatId: d.telegramChatId || null,
                            tag: isMainDriver ? 'Được đánh giá cao nhất' : 'Tài xế chuyên nghiệp, đúng giờ',
                            experience: `${d.experienceYears || 5} năm kinh nghiệm • Lái xe cẩn thận, chu đáo`,
                        };
                    });
                }
            }
        } catch (err) {
            console.warn('Lỗi kết nối API danh sách tài xế, sử dụng danh sách mặc định:', err);
        }
        return null;
    },

    /**
     * Lấy tài xế đang đăng nhập hiện tại
     */
    getCurrentDriver() {
        if (typeof window === 'undefined')
            return null;
        const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_DRIVER);
        if (!raw)
            return null;
        try {
            return JSON.parse(raw);
        }
        catch {
            return null;
        }
    },

    /**
     * Lưu trữ accessToken đồng bộ vào localStorage dưới nhiều khóa phổ biến
     */
    saveAuthToken(token) {
        if (typeof window === 'undefined' || !token) return;
        try {
            localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
            localStorage.setItem('accessToken', token);
            localStorage.setItem('driverToken', token);
            localStorage.setItem('token', token);
        } catch (e) {
            console.warn('Cannot save token to localStorage:', e);
        }
    },

    /**
     * Xóa sạch token xác thực khi tài xế đăng xuất
     */
    clearAuthToken() {
        if (typeof window === 'undefined') return;
        try {
            localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
            localStorage.removeItem('accessToken');
            localStorage.removeItem('driverToken');
            localStorage.removeItem('token');
        } catch (e) {
            console.warn('Cannot clear token from localStorage:', e);
        }
    },

    /**
     * Lấy token JWT xác thực của tài xế (quét qua mọi khóa dự phòng)
     */
    getAuthToken() {
        if (typeof window === 'undefined') return null;
        return (
            localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) ||
            localStorage.getItem('accessToken') ||
            localStorage.getItem('driverToken') ||
            localStorage.getItem('token') ||
            null
        );
    },

    /**
     * Tạo headers đầy đủ Authorization Bearer và accessToken
     */
    getAuthHeaders(customHeaders = {}) {
        const token = this.getAuthToken();
        const headers = {
            'Accept': 'application/json',
            ...customHeaders,
        };
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
            headers['accessToken'] = token;
            headers['token'] = token;
            headers['x-access-token'] = token;
        }
        return headers;
    },

    /**
     * Đăng nhập tài xế qua Backend API (POST /api/v1/auth/driver/login - API 4.2)
     */
    async login(phone, password) {
        const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
        const baseUrl = (ENV.API_BASE_URL || 'http://localhost:8080/api/v1').replace(/\/+$/, '');
        try {
            const response = await fetch(`${baseUrl}/auth/driver/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    phone: cleanPhone || (phone ? phone.trim() : ''),
                    password: password || '123456',
                }),
            });
            let responseData = null;
            try {
                responseData = await response.json();
            }
            catch { }

            // Trích xuất driver data linh hoạt:
            const d = responseData?.data?.driver || 
                      responseData?.driver || 
                      (responseData?.data && (responseData?.data?.id || responseData?.data?.phone || responseData?.data?.fullName) ? responseData?.data : null) ||
                      (responseData && (responseData?.id || responseData?.phone) ? responseData : null);

            const token = responseData?.data?.token || responseData?.token || responseData?.data?.accessToken || responseData?.accessToken;

            const isSuccess = response.ok && (
                (responseData?.code >= 200 && responseData?.code < 300) ||
                responseData?.success === true ||
                responseData?.status === 200 ||
                Boolean(d)
            );

            if (isSuccess && (d || token)) {
                const rawDriver = d || {};
                const mappedDriver = {
                    id: String(rawDriver.id || 'driver_default'),
                    name: rawDriver.fullName || rawDriver.name || 'Tài xế',
                    fullName: rawDriver.fullName || rawDriver.name || 'Tài xế',
                    phone: rawDriver.phone || cleanPhone,
                    avatar: rawDriver.avatar || rawDriver.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
                    carModel: rawDriver.vehicleModel || 'VinFast Limo Green (VF e34)',
                    vehicleModel: rawDriver.vehicleModel || 'VinFast Limo Green (VF e34)',
                    plateNumber: rawDriver.licensePlate || '30K - 868.86',
                    licensePlate: rawDriver.licensePlate || '30K - 868.86',
                    rating: typeof rawDriver.rating === 'number' ? rawDriver.rating : 5.0,
                    totalTrips: rawDriver.totalTrips || 0,
                    token: token,
                    tokenType: responseData?.data?.tokenType || responseData?.tokenType || 'Bearer',
                    seatCount: rawDriver.seatCount || 5,
                    experienceYears: rawDriver.experienceYears || 5,
                    isActive: rawDriver.isActive !== false,
                };
                if (token) {
                    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
                }
                localStorage.setItem(STORAGE_KEYS.CURRENT_DRIVER, JSON.stringify(mappedDriver));
                this.ensureTripsInitialized(mappedDriver.id);
                return { success: true, driver: mappedDriver };
            }
            else {
                // Nếu tài khoản là tài xế mẫu Trung Anh (0362882882) nhưng backend bị lỗi mật khẩu, tự động chuyển tiếp qua login demo
                if (cleanPhone === '0362882882') {
                    console.info('Auto fallback to demo login for driver Trung Anh...');
                    const demoDriver = await this.loginAsDemo();
                    if (demoDriver && demoDriver.token) {
                        return { success: true, driver: demoDriver };
                    }
                }
                const errorMsg = responseData?.message || responseData?.error || `Đăng nhập thất bại (HTTP ${response.status})`;
                return { success: false, message: errorMsg };
            }
        }
        catch (err) {
            console.warn('Backend login error, checking local fallback:', err);
            // Nếu là tài xế Trung Anh, thử demo login API trước
            if (cleanPhone === '0362882882') {
                try {
                    const demoDriver = await this.loginAsDemo();
                    if (demoDriver && demoDriver.token) {
                        return { success: true, driver: demoDriver };
                    }
                } catch {}
            }
            const drivers = this.getAllDrivers();
            const found = drivers.find((d) => d.phone.replace(/[^0-9]/g, '') === cleanPhone);
            if (found) {
                localStorage.setItem(STORAGE_KEYS.CURRENT_DRIVER, JSON.stringify(found));
                this.ensureTripsInitialized(found.id);
                return { success: true, driver: found };
            }
            return {
                success: false,
                message: 'Không thể kết nối đến máy chủ backend (http://localhost:8080). Vui lòng thử lại sau.',
            };
        }
    },

    /**
     * Đăng nhập nhanh tài xế Trung Anh mẫu (API 4.3: POST /api/v1/auth/driver/demo)
     * Trả về JWT token đầy đủ để các API cá nhân không bị 403 Forbidden
     */
    async loginAsDemo() {
        try {
            const url = `${ENV.API_BASE_URL}/auth/driver/demo`;
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            });
            if (res.ok) {
                const json = await res.json();
                const payload = json?.data || json;
                const token = payload?.accessToken || payload?.token || json?.accessToken || json?.token;
                const d = payload?.driver || payload?.user || payload;
                if (token) {
                    this.saveAuthToken(token);
                }
                const mappedDriver = {
                    id: String(d.id || '1'),
                    name: d.fullName || d.name || 'Trung Anh (Chủ xe)',
                    fullName: d.fullName || 'Vũ Văn Trung',
                    phone: d.phone || '0362882882',
                    avatar: d.avatarUrl || d.avatar || 'https://res.cloudinary.com/dzueehiwb/image/upload/v1793693693/profile_driver_fcgfb8.png',
                    carModel: d.vehicleModel || 'VinFast Limo Green (VF e34)',
                    vehicleModel: d.vehicleModel,
                    plateNumber: d.licensePlate || '35H - 182.29',
                    licensePlate: d.licensePlate,
                    rating: d.rating || 5.0,
                    totalTrips: d.totalTrips || 1420,
                    token,
                    accessToken: token,
                    tokenType: payload?.token_type || payload?.tokenType || 'Bearer',
                };
                localStorage.setItem(STORAGE_KEYS.CURRENT_DRIVER, JSON.stringify(mappedDriver));
                this.ensureTripsInitialized(mappedDriver.id);
                return mappedDriver;
            }
        } catch (err) {
            console.warn('Backend demo login error, using local fallback:', err);
        }
        return this.loginAsDefault();
    },

    /**
     * Đăng nhập nhanh tài xế Trung Anh mẫu (cục bộ fallback)
     */
    loginAsDefault() {
        const defaultDriver = DEFAULT_DRIVERS[0];
        localStorage.setItem(STORAGE_KEYS.CURRENT_DRIVER, JSON.stringify(defaultDriver));
        this.ensureTripsInitialized(defaultDriver.id);
        return defaultDriver;
    },

    /**
     * API 6.1: Xem số chuyến mỗi ngày trong 30 ngày tới
     * GET /api/v1/driver/my-schedule/next-30-days
     * Truyền token an toàn qua Header (Authorization Bearer & accessToken)
     */
    async getMyScheduleNext30Days() {
        try {
            let token = this.getAuthToken();
            if (!token) {
                // Tự động gọi login demo để lấy accessToken thật từ backend
                const demo = await this.loginAsDemo();
                token = demo?.token || this.getAuthToken();
            }

            const fetchFromBackend = async (tk) => {
                const headers = {
                    'Accept': 'application/json',
                };
                if (tk) {
                    headers['Authorization'] = `Bearer ${tk}`;
                    headers['accessToken'] = tk;
                    headers['token'] = tk;
                }
                const url = `${ENV.API_BASE_URL}/driver/my-schedule/next-30-days`;
                return await fetch(url, {
                    method: 'GET',
                    headers,
                });
            };

            let res = await fetchFromBackend(token);
            // Nếu bị 401 hoặc 403 (token hết hạn hoặc chưa đồng bộ), tự động refresh accessToken
            if (res.status === 401 || res.status === 403) {
                console.warn('API 6.1 got 403 Forbidden, refreshing accessToken via demo login...');
                const refreshed = await this.loginAsDemo();
                const freshToken = refreshed?.token || this.getAuthToken();
                if (freshToken) {
                    res = await fetchFromBackend(freshToken);
                }
            }

            if (res.ok) {
                const json = await res.json();
                const list = json?.data || json;
                if (Array.isArray(list) && list.length > 0) {
                    return list;
                }
            }
        } catch (err) {
            console.warn('API 6.1 (next-30-days) error, using local calculation:', err);
        }
        return null;
    },

    /**
     * API 6.2: Xem chi tiết lịch trình hôm nay
     * GET /api/v1/driver/my-schedule/today
     * Truyền token an toàn qua Header (Authorization Bearer & accessToken)
     */
    async getMyScheduleToday() {
        try {
            let token = this.getAuthToken();
            if (!token) {
                const demo = await this.loginAsDemo();
                token = demo?.token || this.getAuthToken();
            }

            const fetchFromBackend = async (tk) => {
                const headers = {
                    'Accept': 'application/json',
                };
                if (tk) {
                    headers['Authorization'] = `Bearer ${tk}`;
                    headers['accessToken'] = tk;
                    headers['token'] = tk;
                }
                const url = `${ENV.API_BASE_URL}/driver/my-schedule/today`;
                return await fetch(url, {
                    method: 'GET',
                    headers,
                });
            };

            let res = await fetchFromBackend(token);
            if (res.status === 401 || res.status === 403) {
                console.warn('API 6.2 got 403 Forbidden, refreshing accessToken via demo login...');
                const refreshed = await this.loginAsDemo();
                const freshToken = refreshed?.token || this.getAuthToken();
                if (freshToken) {
                    res = await fetchFromBackend(freshToken);
                }
            }

            if (res.ok) {
                const json = await res.json();
                return json?.data || json;
            }
        } catch (err) {
            console.warn('API 6.2 (today) error, using local store:', err);
        }
        return null;
    },

    /**
     * API 6.3: Xem chi tiết lịch trình theo ngày tùy chọn
     * GET /api/v1/driver/my-schedule/by-date?date=YYYY-MM-DD
     * Truyền token an toàn qua Header (Authorization Bearer & accessToken)
     */
    async getMyScheduleByDate(dateStr) {
        try {
            let token = this.getAuthToken();
            if (!token) {
                const demo = await this.loginAsDemo();
                token = demo?.token || this.getAuthToken();
            }

            const fetchFromBackend = async (tk) => {
                const headers = {
                    'Accept': 'application/json',
                };
                if (tk) {
                    headers['Authorization'] = `Bearer ${tk}`;
                    headers['accessToken'] = tk;
                    headers['token'] = tk;
                }
                const url = `${ENV.API_BASE_URL}/driver/my-schedule/by-date?date=${encodeURIComponent(dateStr)}`;
                return await fetch(url, {
                    method: 'GET',
                    headers,
                });
            };

            let res = await fetchFromBackend(token);
            if (res.status === 401 || res.status === 403) {
                console.warn(`API 6.3 for date ${dateStr} got 403 Forbidden, refreshing accessToken...`);
                const refreshed = await this.loginAsDemo();
                const freshToken = refreshed?.token || this.getAuthToken();
                if (freshToken) {
                    res = await fetchFromBackend(freshToken);
                }
            }

            if (res.ok) {
                const json = await res.json();
                return json?.data || json;
            }
        } catch (err) {
            console.warn(`API 6.3 (by-date ${dateStr}) error, using local store:`, err);
        }
        return null;
    },
    /**
     * Đăng ký tài xế mới qua Backend API (POST /api/v1/auth/driver/register)
     */
    async register(data) {
        const cleanPhone = data.phone.replace(/[^0-9]/g, '');
        if (!cleanPhone || cleanPhone.length < 9) {
            return { success: false, message: 'Số điện thoại không hợp lệ.' };
        }
        try {
            const baseUrl = (ENV.API_BASE_URL || 'http://localhost:8080/api/v1').replace(/\/+$/, '');
            const response = await fetch(`${baseUrl}/auth/driver/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fullName: data.fullName.trim(),
                    phone: cleanPhone,
                    licensePlate: data.licensePlate.trim(),
                    vehicleModel: data.vehicleModel?.trim() || 'VinFast Limo Green (VF e34)',
                    vehicleColor: data.vehicleColor?.trim() || '🔴 Đỏ Crimson (Đỏ đô ánh kim)',
                    password: data.password || 'MatKhauCuaToi123',
                }),
            });
            let responseData = null;
            try {
                responseData = await response.json();
            }
            catch { }
            const regToken = responseData?.accessToken || responseData?.token || responseData?.data?.accessToken || responseData?.data?.token;
            if (response.ok && (responseData?.driver || responseData?.data?.driver)) {
                const d = responseData.driver || responseData.data.driver;
                const mappedDriver = {
                    id: String(d.id),
                    name: d.fullName || data.fullName.trim(),
                    fullName: d.fullName || data.fullName.trim(),
                    phone: d.phone || cleanPhone,
                    avatar: d.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80',
                    carModel: d.vehicleModel || data.vehicleModel.trim(),
                    vehicleModel: d.vehicleModel || data.vehicleModel.trim(),
                    plateNumber: d.licensePlate || data.licensePlate.trim(),
                    licensePlate: d.licensePlate || data.licensePlate.trim(),
                    rating: typeof d.rating === 'number' ? d.rating : 5.0,
                    totalTrips: 1,
                    token: regToken,
                    accessToken: regToken,
                    tokenType: responseData.token_type || responseData.tokenType || 'Bearer',
                    seatCount: d.seatCount,
                    isActive: d.isActive,
                };
                if (regToken) {
                    this.saveAuthToken(regToken);
                }
                localStorage.setItem(STORAGE_KEYS.CURRENT_DRIVER, JSON.stringify(mappedDriver));
                const trips = generateInitialTrips(mappedDriver.id);
                this.saveAllTrips(trips);
                return { success: true, driver: mappedDriver };
            }
            else {
                const errorMsg = responseData?.message || responseData?.error || `Đăng ký thất bại (HTTP ${response.status})`;
                return { success: false, message: errorMsg };
            }
        }
        catch (err) {
            console.warn('Backend register error, fallback to local register:', err);
            const drivers = this.getAllDrivers();
            const exists = drivers.find((d) => d.phone.replace(/[^0-9]/g, '') === cleanPhone);
            if (exists) {
                return { success: false, message: 'Số điện thoại này đã được đăng ký tài xế.' };
            }
            const newDriver = {
                id: 'driver_' + Date.now(),
                name: data.fullName.trim() || 'Tài xế Trung Anh',
                fullName: data.fullName.trim(),
                phone: cleanPhone,
                avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80',
                carModel: data.vehicleModel.trim() || 'VinFast Limo Green (VF e34)',
                vehicleModel: data.vehicleModel.trim(),
                plateNumber: data.licensePlate.trim() || '30K - 888.99',
                licensePlate: data.licensePlate.trim(),
                rating: 5.0,
                totalTrips: 1,
            };
            drivers.push(newDriver);
            localStorage.setItem(STORAGE_KEYS.DRIVERS_LIST, JSON.stringify(drivers));
            localStorage.setItem(STORAGE_KEYS.CURRENT_DRIVER, JSON.stringify(newDriver));
            const trips = generateInitialTrips(newDriver.id);
            this.saveAllTrips(trips);
            return { success: true, driver: newDriver };
        }
    },
    /**
     * Đăng xuất tài xế
     */
    logout() {
        if (typeof window !== 'undefined') {
            localStorage.removeItem(STORAGE_KEYS.CURRENT_DRIVER);
            this.clearAuthToken();
        }
    },
    /**
     * Lấy toàn bộ tài xế đăng ký
     */
    getAllDrivers() {
        if (typeof window === 'undefined')
            return DEFAULT_DRIVERS;
        const raw = localStorage.getItem(STORAGE_KEYS.DRIVERS_LIST);
        if (!raw) {
            localStorage.setItem(STORAGE_KEYS.DRIVERS_LIST, JSON.stringify(DEFAULT_DRIVERS));
            return DEFAULT_DRIVERS;
        }
        try {
            return JSON.parse(raw);
        }
        catch {
            return DEFAULT_DRIVERS;
        }
    },
    /**
     * Đảm bảo dữ liệu chuyến đi được khởi tạo
     */
    ensureTripsInitialized(driverId) {
        const trips = this.getAllTrips();
        const driverTrips = trips.filter((t) => t.driverId === driverId);
        if (driverTrips.length === 0) {
            const newTrips = generateInitialTrips(driverId);
            const combined = [...trips, ...newTrips];
            this.saveAllTrips(combined);
        }
    },
    /**
     * Lấy toàn bộ chuyến đi trong hệ thống
     */
    getAllTrips() {
        if (typeof window === 'undefined')
            return [];
        const raw = localStorage.getItem(STORAGE_KEYS.TRIPS_LIST);
        if (!raw) {
            const initial = generateInitialTrips(DEFAULT_DRIVERS[0].id);
            this.saveAllTrips(initial);
            return initial;
        }
        try {
            return JSON.parse(raw);
        }
        catch {
            return [];
        }
    },
    /**
     * Lưu toàn bộ chuyến đi
     */
    saveAllTrips(trips) {
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.TRIPS_LIST, JSON.stringify(trips));
        }
    },
    /**
     * Lấy các chuyến đi của tài xế theo ngày cụ thể (YYYY-MM-DD)
     */
    getTripsByDate(driverId, dateKey) {
        const all = this.getAllTrips();
        return all
            .filter((t) => t.driverId === driverId && t.pickupDate === dateKey)
            .sort((a, b) => a.pickupTime.localeCompare(b.pickupTime));
    },
    /**
     * Lấy toàn bộ chuyến trong phạm vi 30 ngày sắp tới
     */
    getUpcoming30DaysTrips(driverId) {
        const all = this.getAllTrips();
        const now = new Date();
        const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const endDate = new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);
        return all
            .filter((t) => {
            if (t.driverId !== driverId)
                return false;
            const [year, month, day] = t.pickupDate.split('-').map(Number);
            const tripDate = new Date(year, month - 1, day);
            return tripDate >= startDate && tripDate <= endDate;
        })
            .sort((a, b) => {
            if (a.pickupDate !== b.pickupDate) {
                return a.pickupDate.localeCompare(b.pickupDate);
            }
            return a.pickupTime.localeCompare(b.pickupTime);
        });
    },
    /**
     * Cập nhật thông tin chuyến đi (Giá tiền, Thời gian xuất phát, Trạng thái, Ghi chú)
     */
    updateTrip(tripId, updates) {
        const trips = this.getAllTrips();
        const index = trips.findIndex((t) => t.id === tripId);
        if (index === -1) {
            return { success: false, message: 'Không tìm thấy chuyến đi.' };
        }
        const current = trips[index];
        const updatedTrip = {
            ...current,
            ...(updates.estimatedPrice !== undefined && { estimatedPrice: updates.estimatedPrice }),
            ...(updates.pickupDate && { pickupDate: updates.pickupDate }),
            ...(updates.pickupTime && { pickupTime: updates.pickupTime }),
            ...(updates.status && { status: updates.status }),
            ...(updates.note !== undefined && { note: updates.note }),
            updatedAt: new Date().toISOString(),
        };
        trips[index] = updatedTrip;
        this.saveAllTrips(trips);
        if (typeof window !== 'undefined') {
            sessionStorage.setItem(`trip_${updatedTrip.tripCode}`, JSON.stringify(updatedTrip));
        }
        return { success: true, trip: updatedTrip };
    },
    /**
     * Phát hiện các chuyến đi sắp đến giờ xuất phát (trong vòng 120 phút hoặc hôm nay chưa chạy)
     */
    getImminentTrips(driverId) {
        const all = this.getAllTrips();
        const now = new Date();
        const todayKey = formatDateKey(now);
        const results = [];
        all.forEach((trip) => {
            if (trip.driverId !== driverId)
                return;
            if (trip.status === 'COMPLETED' || trip.status === 'CANCELLED')
                return;
            if (trip.pickupDate === todayKey) {
                const [hours, minutes] = trip.pickupTime.split(':').map(Number);
                const tripDateTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0);
                const diffMinutes = Math.round((tripDateTime.getTime() - now.getTime()) / (1000 * 60));
                if (diffMinutes >= -60 && diffMinutes <= 180) {
                    results.push({
                        trip,
                        minutesUntilDeparture: diffMinutes,
                        isUrgent: diffMinutes <= 60,
                    });
                }
            }
        });
        return results.sort((a, b) => a.minutesUntilDeparture - b.minutesUntilDeparture);
    },
    /**
     * Tải ảnh đại diện tài xế lên Cloudinary (POST /api/v1/uploads?folder=drivers)
     * @param {File|Blob} file
     * @returns {Promise<{ url: string, publicId: string }>}
     */
    async uploadAvatar(file) {
        return uploadService.uploadImage(file, 'drivers');
    },
};
