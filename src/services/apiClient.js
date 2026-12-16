import { ENV } from '../config/env.config';

export class ApiException extends Error {
    constructor(message, status = 500, data = null) {
        super(message);
        this.name = 'ApiException';
        this.status = status;
        this.data = data;
    }
}

const AUTH_ENDPOINTS = [
    '/auth/driver/login',
    '/auth/driver/register',
    '/auth/driver/demo',
    '/auth/admin/login',
    '/auth/admin/demo',
];

export class ApiClient {
    constructor(baseUrl = ENV.API_BASE_URL) {
        this.baseUrl = baseUrl.replace(/\/+$/, '');
        this.lastAuthDispatchAt = 0;
    }

    getAuthToken(scope = 'auto') {
        if (typeof window === 'undefined')
            return null;
        const resolvedScope = this.resolveAuthScope('', scope);
        if (resolvedScope === 'admin') {
            return (
                localStorage.getItem('tac_admin_token') ||
                localStorage.getItem('tac_driver_token') ||
                localStorage.getItem('accessToken') ||
                localStorage.getItem('driverToken') ||
                localStorage.getItem('token') ||
                null
            );
        }
        return (
            localStorage.getItem('tac_driver_token') ||
            localStorage.getItem('accessToken') ||
            localStorage.getItem('driverToken') ||
            localStorage.getItem('token') ||
            null
        );
    }

    clearAuthTokens(scope = 'auto') {
        if (typeof window === 'undefined')
            return;
        try {
            if (scope === 'admin') {
                localStorage.removeItem('tac_admin_token');
                // Nếu admin đang dùng chung token với fallback key, không xóa tac_current_driver nếu là driver khác,
                // nhưng nếu không có tac_admin_token thì xóa các key fallback để tránh gửi token hỏng gây loop 401.
                localStorage.removeItem('accessToken');
                localStorage.removeItem('token');
            } else {
                localStorage.removeItem('tac_driver_token');
                localStorage.removeItem('tac_current_driver');
                localStorage.removeItem('accessToken');
                localStorage.removeItem('driverToken');
                localStorage.removeItem('token');
            }
        } catch (err) {
            console.warn('Cannot clear auth tokens:', err);
        }
    }

    resolveAuthScope(url = '', explicitScope = 'auto') {
        if (explicitScope && explicitScope !== 'auto') {
            return explicitScope;
        }
        if (url && url.includes('/admin')) {
            return 'admin';
        }
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
            return 'admin';
        }
        return 'driver';
    }

    isAuthEndpoint(url = '') {
        return AUTH_ENDPOINTS.some((ep) => url.includes(ep));
    }

    /**
     * Xử lý chung (Common handler) cho các lỗi xác thực HTTP 401 & 403
     */
    handleAuthErrorStatus(status, data = null, options = {}) {
        const url = options.url || '';
        if (options.skipAuthRedirect || this.isAuthEndpoint(url)) {
            return;
        }

        if (status !== 401 && status !== 403) {
            return;
        }

        const scope = this.resolveAuthScope(url, options.authScope);
        const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
        const backendMsg = data && typeof data === 'object' ? (data.message || data.error) : '';

        if (status === 401) {
            this.clearAuthTokens(scope);
            const message =
                backendMsg ||
                (scope === 'admin'
                    ? 'Phiên đăng nhập Quản trị viên đã hết hạn hoặc bạn chưa đăng nhập. Vui lòng đăng nhập lại.'
                    : 'Phiên đăng nhập tài xế đã hết hạn hoặc bạn chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.');

            if (typeof window !== 'undefined') {
                const now = Date.now();
                // Tránh dispatch trùng lặp liên tiếp khi nhiều API chạy song song (Promise.all)
                if (now - this.lastAuthDispatchAt > 500) {
                    this.lastAuthDispatchAt = now;
                    window.dispatchEvent(
                        new CustomEvent('api:unauthorized', {
                            detail: {
                                status: 401,
                                message,
                                scope,
                                from: currentPath,
                            },
                        })
                    );
                }
            }
            return message;
        }

        if (status === 403) {
            const message =
                backendMsg ||
                'Bạn không có quyền thực hiện thao tác hoặc truy cập chức năng này (403 Forbidden).';

            if (typeof window !== 'undefined') {
                const now = Date.now();
                if (now - this.lastAuthDispatchAt > 500) {
                    this.lastAuthDispatchAt = now;
                    window.dispatchEvent(
                        new CustomEvent('api:forbidden', {
                            detail: {
                                status: 403,
                                message,
                                scope,
                                from: currentPath,
                            },
                        })
                    );
                }
            }
            return message;
        }
    }

    buildHeaders(customHeaders, scope = 'auto', skipAuthHeaders = false, hasJsonBody = false) {
        const baseHeaders = {
            Accept: 'application/json',
            ...(hasJsonBody || !skipAuthHeaders ? { 'Content-Type': 'application/json' } : {}),
            ...customHeaders,
        };
        const headers = new Headers(baseHeaders);
        if (skipAuthHeaders) {
            return headers;
        }
        const token = this.getAuthToken(scope);
        if (token) {
            if (!headers.has('Authorization')) {
                headers.set('Authorization', `Bearer ${token}`);
            }
            if (!headers.has('accessToken')) {
                headers.set('accessToken', token);
            }
            if (!headers.has('token')) {
                headers.set('token', token);
            }
        }
        return headers;
    }

    buildUrl(endpoint, params) {
        const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
        const rawPath = `${this.baseUrl}${cleanEndpoint}`;
        const url = /^https?:\/\//i.test(rawPath)
            ? new URL(rawPath)
            : new URL(rawPath, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined && value !== null && value !== '') {
                    url.searchParams.append(key, String(value));
                }
            });
        }
        return url.toString();
    }

    /**
     * Hàm parse response & xử lý chung 401/403 cho cả fetch bên ngoài (driverService, adminService)
     */
    async parseResponseData(response) {
        let data = null;
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            try {
                data = await response.json();
            }
            catch {
                data = null;
            }
        }
        else {
            try {
                data = await response.text();
            }
            catch {
                data = null;
            }
        }
        return data;
    }

    /**
     * Kiểm tra riêng HTTP 401/403 từ một Response bất kỳ và ném ApiException để dừng fallback
     */
    async assertAuthorized(response, metaOptions = {}) {
        if (response.status === 401 || response.status === 403) {
            const data = await this.parseResponseData(response.clone ? response.clone() : response);
            const authMsg = this.handleAuthErrorStatus(response.status, data, {
                url: response.url || metaOptions.url,
                authScope: metaOptions.authScope,
                skipAuthRedirect: metaOptions.skipAuthRedirect,
            });
            const errorMessage =
                authMsg ||
                (data && typeof data === 'object' && (data.message || data.error)) ||
                `Lỗi xác thực API: HTTP ${response.status}`;
            throw new ApiException(errorMessage, response.status, data);
        }
        return response;
    }

    async get(endpoint, params, options = {}) {
        const { headers: customHeaders, authScope, skipAuthRedirect, skipAuthHeaders, ...fetchOptions } = options;
        const url = this.buildUrl(endpoint, params);
        const headers = this.buildHeaders(customHeaders, authScope, Boolean(skipAuthHeaders));
        const response = await fetch(url, {
            cache: 'no-store',
            ...fetchOptions,
            method: 'GET',
            headers,
        });
        return this.handleResponse(response, { url, authScope, skipAuthRedirect });
    }

    async post(endpoint, body, options = {}) {
        const { headers: customHeaders, authScope, skipAuthRedirect, skipAuthHeaders, ...fetchOptions } = options;
        const url = this.buildUrl(endpoint);
        const headers = this.buildHeaders(customHeaders, authScope, Boolean(skipAuthHeaders), body !== undefined);
        const response = await fetch(url, {
            ...fetchOptions,
            method: 'POST',
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        return this.handleResponse(response, { url, authScope, skipAuthRedirect });
    }

    async upload(endpoint, formData, params, options = {}) {
        const { headers: customHeaders, authScope, skipAuthRedirect, ...fetchOptions } = options;
        const url = this.buildUrl(endpoint, params);
        const headers = new Headers(customHeaders);
        const token = this.getAuthToken(authScope);
        if (token && !headers.has('Authorization')) {
            headers.set('Authorization', `Bearer ${token}`);
        }
        if (token && !headers.has('accessToken')) {
            headers.set('accessToken', token);
        }
        if (token && !headers.has('token')) {
            headers.set('token', token);
        }
        // Không set 'Content-Type': 'application/json' để fetch tự tạo multipart/form-data kèm boundary
        const response = await fetch(url, {
            ...fetchOptions,
            method: 'POST',
            headers,
            body: formData,
        });
        return this.handleResponse(response, { url, authScope, skipAuthRedirect });
    }

    async put(endpoint, body, options = {}) {
        const { headers: customHeaders, authScope, skipAuthRedirect, skipAuthHeaders, ...fetchOptions } = options;
        const url = this.buildUrl(endpoint);
        const headers = this.buildHeaders(customHeaders, authScope, Boolean(skipAuthHeaders), body !== undefined);
        const response = await fetch(url, {
            ...fetchOptions,
            method: 'PUT',
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        return this.handleResponse(response, { url, authScope, skipAuthRedirect });
    }

    async delete(endpoint, options = {}) {
        const { headers: customHeaders, authScope, skipAuthRedirect, skipAuthHeaders, ...fetchOptions } = options;
        const url = this.buildUrl(endpoint);
        const headers = this.buildHeaders(customHeaders, authScope, Boolean(skipAuthHeaders), false);
        const response = await fetch(url, {
            ...fetchOptions,
            method: 'DELETE',
            headers,
        });
        return this.handleResponse(response, { url, authScope, skipAuthRedirect });
    }

    async handleResponse(response, metaOptions = {}) {
        const data = await this.parseResponseData(response);
        if (!response.ok) {
            const authMsg = this.handleAuthErrorStatus(response.status, data, {
                url: response.url || metaOptions.url,
                authScope: metaOptions.authScope,
                skipAuthRedirect: metaOptions.skipAuthRedirect,
            });
            const errorMessage =
                authMsg ||
                (data && typeof data === 'object' && (data.message || data.error)) ||
                `Lỗi gọi API: HTTP ${response.status} (${response.statusText})`;
            throw new ApiException(errorMessage, response.status, data);
        }
        return data;
    }
}
// Singleton API client dùng chung
export const apiClient = new ApiClient();
