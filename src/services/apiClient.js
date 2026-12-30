import { ENV } from '../config/env.config';

export class ApiException extends Error {
    constructor(message, status = 500, data = null) {
        super(message);
        this.name = 'ApiException';
        this.status = status;
        this.data = data;
    }
}

const PUBLIC_REQUEST = { skipAuthHeaders: true, skipAuthRedirect: true };

export class ApiClient {
    constructor(baseUrl = ENV.API_BASE_URL) {
        this.baseUrl = baseUrl.replace(/\/+$/, '');
        this.refreshes = new Map();
        this.logouts = new Map();
        this.sessionVersions = { admin: 0, driver: 0 };
    }

    getSession(scope) {
        try {
            return JSON.parse(localStorage.getItem(`tac_${scope}_session`) || 'null');
        } catch {
            return null;
        }
    }

    getAuthToken(scope) {
        return this.getSession(scope)?.token ?? null;
    }

    saveSession(scope, data) {
        if (!data?.token || !data?.refreshToken) {
            throw new ApiException('Máy chủ chưa trả về đầy đủ thông tin phiên đăng nhập.');
        }
        localStorage.setItem(`tac_${scope}_session`, JSON.stringify({
            token: data.token,
            refreshToken: data.refreshToken,
        }));
    }

    clearSession(scope) {
        this.sessionVersions[scope] += 1;
        localStorage.removeItem(`tac_${scope}_session`);
        localStorage.removeItem(`tac_${scope}_token`);
        if (scope === 'driver') {
            localStorage.removeItem('tac_current_driver');
            localStorage.removeItem('tac_driver_trips_data');
        }
    }

    async login(scope, credentials, action = 'login') {
        const response = await this.post(`/auth/${scope}/${action}`, credentials, PUBLIC_REQUEST);
        const data = response?.data;
        if (data?.driver?.role !== `ROLE_${scope.toUpperCase()}`) {
            throw new ApiException('Thông tin tài khoản trả về không đúng vai trò.');
        }
        this.saveSession(scope, data);
        this.sessionVersions[scope] += 1;
        return data.driver;
    }

    refresh(scope, version) {
        const pending = this.refreshes.get(scope);
        if (pending?.version === version) return pending.promise;

        const refreshToken = this.getSession(scope)?.refreshToken;
        if (!refreshToken) return Promise.resolve(null);
        const promise = this.post('/auth/refresh', { refreshToken }, PUBLIC_REQUEST)
            .then((response) => {
                if (this.sessionVersions[scope] !== version) return null;
                const latest = this.getSession(scope);
                if (latest?.refreshToken !== refreshToken) return latest?.token ?? null;
                this.saveSession(scope, response?.data);
                return response.data.token;
            })
            .catch((error) => {
                if (error.status !== 401) throw error;
                const latest = this.getSession(scope);
                return latest?.refreshToken !== refreshToken ? latest?.token ?? null : null;
            })
            .finally(() => {
                if (this.refreshes.get(scope)?.promise === promise) this.refreshes.delete(scope);
            });
        this.refreshes.set(scope, { version, promise });
        return promise;
    }

    logout(scope) {
        if (this.logouts.has(scope)) return this.logouts.get(scope);
        const version = this.sessionVersions[scope];
        const pending = this.refreshes.get(scope)?.promise;
        const logout = (async () => {
            await pending?.catch(() => {});
            if (this.sessionVersions[scope] !== version) return;
            const refreshToken = this.getSession(scope)?.refreshToken;
            if (refreshToken) await this.post('/auth/logout', { refreshToken }, PUBLIC_REQUEST);
            if (this.sessionVersions[scope] === version) this.clearSession(scope);
        })().finally(() => this.logouts.delete(scope));
        this.logouts.set(scope, logout);
        return logout;
    }

    buildUrl(endpoint, params) {
        const url = new URL(`${this.baseUrl}/${endpoint.replace(/^\/+/, '')}`,
            typeof window === 'undefined' ? 'http://localhost' : window.location.origin);
        for (const [key, value] of Object.entries(params || {})) {
            if (value !== undefined && value !== null && value !== '') {
                url.searchParams.set(key, String(value));
            }
        }
        return url.toString();
    }

    isExpired(token) {
        try {
            const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            const { exp } = JSON.parse(atob(encoded));
            return typeof exp === 'number' && exp * 1000 <= Date.now();
        } catch {
            return false;
        }
    }

    notifyAuthError(status, scope, message) {
        if (status === 401) this.clearSession(scope);
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(status === 401 ? 'api:unauthorized' : 'api:forbidden', {
                detail: { status, scope, message, from: window.location.pathname },
            }));
        }
    }

    async request(endpoint, params, options = {}) {
        const {
            authScope = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? 'admin' : 'driver',
            skipAuthHeaders = false,
            skipAuthRedirect = false,
            requireAuth = false,
            headers: customHeaders,
            ...fetchOptions
        } = options;
        const url = this.buildUrl(endpoint, params);
        const version = this.sessionVersions[authScope];
        const send = (token) => {
            const headers = new Headers(customHeaders);
            if (!headers.has('Accept')) headers.set('Accept', 'application/json');
            if (token) headers.set('Authorization', `Bearer ${token}`);
            return fetch(url, { ...fetchOptions, headers });
        };
        const checkSession = () => {
            if (version !== this.sessionVersions[authScope] || this.logouts.has(authScope)) {
                throw new ApiException('Phiên đăng nhập đã thay đổi.', 409);
            }
        };
        const expired = () => {
            const message = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
            if (!skipAuthRedirect) this.notifyAuthError(401, authScope, message);
            throw new ApiException(message, 401);
        };
        let token = skipAuthHeaders ? null : this.getAuthToken(authScope);
        let refreshed = false;

        if (!skipAuthHeaders && (requireAuth || token)) {
            checkSession();
            if (!token || this.isExpired(token)) {
                token = await this.refresh(authScope, version);
                checkSession();
                if (!token) expired();
                refreshed = true;
            }
        }

        let response = await send(token);
        if (!skipAuthHeaders && response.status === 401 && token && !refreshed) {
            checkSession();
            const latest = this.getAuthToken(authScope);
            token = latest && latest !== token ? latest : await this.refresh(authScope, version);
            checkSession();
            if (!token) expired();
            response = await send(token);
        }

        const data = response.status === 204 ? null
            : response.headers.get('content-type')?.includes('application/json')
                ? await response.json().catch(() => null)
                : await response.text().catch(() => null);
        if (!response.ok || data?.success === false) {
            const status = response.ok ? (Number(data.status) >= 400 ? Number(data.status) : 400) : response.status;
            const message = data?.message || data?.error || `Lỗi gọi API (HTTP ${status})`;
            if (!skipAuthRedirect && (status === 401 || status === 403)) {
                checkSession();
                this.notifyAuthError(status, authScope, message);
            }
            throw new ApiException(message, status, data);
        }
        return data;
    }

    get(endpoint, params, options = {}) {
        return this.request(endpoint, params, { cache: 'no-store', ...options, method: 'GET' });
    }

    sendJson(method, endpoint, body, options) {
        const headers = new Headers(options?.headers);
        if (body !== undefined) headers.set('Content-Type', 'application/json');
        return this.request(endpoint, undefined, {
            ...options, method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        });
    }

    post(endpoint, body, options) {
        return this.sendJson('POST', endpoint, body, options);
    }

    put(endpoint, body, options) {
        return this.sendJson('PUT', endpoint, body, options);
    }

    patch(endpoint, body, options) {
        return this.sendJson('PATCH', endpoint, body, options);
    }

    upload(endpoint, formData, params, options = {}) {
        return this.request(endpoint, params, { requireAuth: true, ...options, method: 'POST', body: formData });
    }

    delete(endpoint, options = {}) {
        return this.request(endpoint, undefined, { ...options, method: 'DELETE' });
    }
}

export const apiClient = new ApiClient();
