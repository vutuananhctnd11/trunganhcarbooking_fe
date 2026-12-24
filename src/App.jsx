import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import HomePage from './pages/HomePage';
import BookingPage from './pages/BookingPage';
import TripHistoryPage from './pages/TripHistoryPage';
import TripTrackingPage from './pages/TripTrackingPage';
import DemoMapPage from './pages/DemoMapPage';
import DriverSchedulePage from './pages/DriverSchedulePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import DriverLoginPage from './pages/DriverLoginPage';
import AdminLoginPage from './pages/AdminLoginPage';
import ForbiddenPage from './pages/ForbiddenPage';
import FloatingMessengerButton from './components/FloatingMessengerButton';

/**
 * Component lắng nghe sự kiện lỗi xác thực chung (401 Unauthorized & 403 Forbidden)
 * được phát ra từ ApiClient / driverService / adminService để chuyển hướng tập trung.
 */
function AuthNavigationHandler() {
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        const handleUnauthorized = (event) => {
            const detail = event?.detail || {};
            const scope = detail.scope || (location.pathname.startsWith('/admin') ? 'admin' : 'driver');
            const targetLogin = scope === 'admin' ? '/admin/login' : '/driver/login';
            if (location.pathname === targetLogin) return;

            navigate(targetLogin, {
                replace: true,
                state: {
                    message:
                        detail.message ||
                        'Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập. Vui lòng đăng nhập lại.',
                    from: detail.from || location.pathname,
                },
            });
        };

        const handleForbidden = (event) => {
            const detail = event?.detail || {};
            if (location.pathname === '/forbidden' || location.pathname === '/403') return;

            navigate('/forbidden', {
                replace: true,
                state: {
                    message:
                        detail.message ||
                        'Bạn không có quyền truy cập vào trang hoặc thực hiện thao tác này.',
                    from: detail.from || location.pathname,
                    scope: detail.scope || (location.pathname.startsWith('/admin') ? 'admin' : 'driver'),
                },
            });
        };

        window.addEventListener('api:unauthorized', handleUnauthorized);
        window.addEventListener('api:forbidden', handleForbidden);
        return () => {
            window.removeEventListener('api:unauthorized', handleUnauthorized);
            window.removeEventListener('api:forbidden', handleForbidden);
        };
    }, [navigate, location.pathname]);

    return null;
}

/**
 * Gắn động meta robots & canonical URL theo route hiện tại:
 * - noindex, nofollow cho các trang nội bộ/phụ (/driver, /admin, /trip, /history, /demo-map, /forbidden, /403)
 * - index, follow + canonical URL cho các trang công khai (/, /booking)
 */
function SeoRobotsHandler() {
    const location = useLocation();

    useEffect(() => {
        if (typeof document === 'undefined') return;
        const path = location.pathname || '/';
        const isNoIndexPage =
            path.startsWith('/driver') ||
            path.startsWith('/admin') ||
            path.startsWith('/trip') ||
            path.startsWith('/history') ||
            path.startsWith('/demo-map') ||
            path.startsWith('/forbidden') ||
            path.startsWith('/403');

        let robotsMeta = document.head.querySelector('meta[name="robots"]');
        if (!robotsMeta) {
            robotsMeta = document.createElement('meta');
            robotsMeta.setAttribute('name', 'robots');
            document.head.appendChild(robotsMeta);
        }
        robotsMeta.setAttribute('content', isNoIndexPage ? 'noindex, nofollow' : 'index, follow');

        const canonicalUrl = `https://trunganhcar.io.vn${path === '/' ? '/' : path}`;
        let canonicalLink = document.head.querySelector('link[rel="canonical"]');
        if (!canonicalLink) {
            canonicalLink = document.createElement('link');
            canonicalLink.setAttribute('rel', 'canonical');
            document.head.appendChild(canonicalLink);
        }
        canonicalLink.setAttribute('href', canonicalUrl);
    }, [location.pathname]);

    return null;
}

function App() {
    return (
        <BrowserRouter>
            <SeoRobotsHandler />
            <AuthNavigationHandler />
            <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/booking" element={<BookingPage />} />
                <Route path="/history" element={<TripHistoryPage />} />
                <Route path="/trip/:code" element={<TripTrackingPage />} />
                <Route path="/demo-map" element={<DemoMapPage />} />
                <Route path="/driver/login" element={<DriverLoginPage />} />
                <Route path="/driver/schedule" element={<DriverSchedulePage />} />
                <Route path="/driver" element={<Navigate to="/driver/schedule" replace />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="/admin/*" element={<AdminDashboardPage />} />
                <Route path="/forbidden" element={<ForbiddenPage />} />
                <Route path="/403" element={<ForbiddenPage />} />
            </Routes>
            <FloatingMessengerButton />
        </BrowserRouter>
    );
}
export default App;
