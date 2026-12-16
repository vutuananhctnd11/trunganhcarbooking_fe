/**
 * Cấu hình biến môi trường tập trung (Environment Configuration)
 * Ưu tiên đọc từ window.APP_CONFIG (runtime config.js), nếu không có mới lấy từ .env của Vite.
 */
const runtimeConfig = typeof window !== 'undefined' && window.APP_CONFIG ? window.APP_CONFIG : {};
const viteEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

function getConfigValue(key, fallback = '') {
    const runtimeVal = runtimeConfig[key];
    if (runtimeVal !== undefined && runtimeVal !== null && runtimeVal !== '') {
        return runtimeVal;
    }
    const envVal = viteEnv[key];
    if (envVal !== undefined && envVal !== null && envVal !== '') {
        return envVal;
    }
    return fallback;
}

function normalizeApiBaseUrl(rawUrl) {
    const value = String(rawUrl || '/api/v1').trim();
    if (/^https?:\/\//i.test(value)) {
        return value.replace(/\/+$/, '');
    }
    const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
    return withLeadingSlash.replace(/\/+$/, '');
}

export const ENV = {
    // Base URL của Backend Spring Boot API
    API_BASE_URL: normalizeApiBaseUrl(getConfigValue('VITE_API_BASE_URL', '/api/v1')),
    // Khóa API hiển thị bản đồ VIETMAP (Style Map)
    VIETMAP_VIEW_KEY: getConfigValue(
        'VITE_VIEW_VIETMAP_API_KEY',
        '548b3461922df3f33402daeaed39c5bf2790b2b496540844'
    ),
    // Khóa API dịch vụ VIETMAP (Routing, Autocomplete, Place, Reverse Geocoding)
    VIETMAP_SERVICES_KEY: getConfigValue(
        'VITE_VIETMAP_API_KEY',
        'cbe88ab71880326cd8d59361805f6bde4adeb92d50777849'
    ),
};
