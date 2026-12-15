import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { adminService } from '../services/adminService';

export default function AdminLoginPage() {
    const location = useLocation();
    const navigate = useNavigate();
    const state = location.state || {};
    const redirectPath = state.from && !state.from.startsWith('/admin/login') ? state.from : '/admin';

    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [authNotice, setAuthNotice] = useState(state.message || '');
    const [errorMessage, setErrorMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (state.message) {
            setAuthNotice(state.message);
        }
    }, [state.message]);

    const handleAdminLogin = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        setIsLoading(true);
        try {
            const res = await adminService.loginAdmin(phone.trim(), password);
            if (res.success) {
                navigate(redirectPath, { replace: true });
            } else {
                setErrorMessage(res.message || 'Thông tin đăng nhập Quản trị viên không chính xác.');
            }
        } catch (err) {
            setErrorMessage(err?.message || 'Lỗi kết nối máy chủ.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDemoAdminLogin = async () => {
        setErrorMessage('');
        setIsLoading(true);
        try {
            const res = await adminService.loginDemoAdmin();
            if (res.success) {
                navigate(redirectPath, { replace: true });
            } else {
                setErrorMessage(res.message || 'Không thể đăng nhập Admin mẫu (Demo).');
            }
        } catch (err) {
            setErrorMessage(err?.message || 'Lỗi kết nối máy chủ.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 selection:bg-red-600 selection:text-white">
            <div className="w-full max-w-md mb-4 flex items-center justify-between">
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors no-underline"
                >
                    <span>← Về trang chủ</span>
                </Link>
                <Link
                    to="/driver/login"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-red-400 transition-colors no-underline"
                >
                    <span>Cổng Tài Xế →</span>
                </Link>
            </div>

            <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl shadow-red-950/40 overflow-hidden">
                {/* Header */}
                <div className="px-6 pt-6 pb-4 border-b border-slate-800/80 bg-gradient-to-r from-slate-900 via-slate-900 to-red-950/40 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-red-600 via-rose-600 to-red-700 flex items-center justify-center text-white font-black text-lg shadow-lg shadow-red-950/60 shrink-0">
                        TA
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-lg font-extrabold text-white leading-tight">
                                Đăng nhập Quản Trị
                            </h1>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-800">
                                Admin
                            </span>
                        </div>
                        <p className="text-xs text-slate-400">
                            Trung Anh Car Control Panel
                        </p>
                    </div>
                </div>

                {/* Thông báo từ 401 hoặc guard */}
                {authNotice && (
                    <div
                        role="alert"
                        className="mx-6 mt-4 p-3.5 rounded-xl bg-amber-950/60 border border-amber-700/70 text-amber-200 text-xs flex items-start gap-2.5"
                    >
                        <svg className="w-4 h-4 flex-shrink-0 text-amber-400 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <span className="leading-relaxed">{authNotice}</span>
                    </div>
                )}

                {/* Thông báo lỗi */}
                {errorMessage && (
                    <div className="mx-6 mt-4 p-3 rounded-xl bg-red-950/60 border border-red-800/80 text-red-300 text-xs flex items-center gap-2">
                        <svg className="w-4 h-4 flex-shrink-0 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{errorMessage}</span>
                    </div>
                )}

                <form onSubmit={handleAdminLogin} className="p-6 space-y-4">
                    {/* Nút Demo Admin */}
                    <div className="p-3 rounded-xl bg-gradient-to-r from-red-950/40 via-slate-900 to-slate-900 border border-red-900/40 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                <p className="text-xs font-semibold text-white truncate">
                                    Tài khoản Admin mẫu
                                </p>
                            </div>
                            <p className="text-[11px] text-slate-400 truncate">
                                Đăng nhập nhanh lấy quyền Quản trị (Demo)
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={handleDemoAdminLogin}
                            disabled={isLoading}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-all shadow-md shadow-red-950/50 flex-shrink-0 cursor-pointer disabled:opacity-50"
                        >
                            Vào Admin mẫu
                        </button>
                    </div>

                    <div className="relative flex items-center justify-center">
                        <div className="border-t border-slate-800 w-full" />
                        <span className="bg-slate-900 px-3 text-[11px] text-slate-500 uppercase font-semibold whitespace-nowrap">
                            hoặc đăng nhập Admin
                        </span>
                        <div className="border-t border-slate-800 w-full" />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                            Số điện thoại Quản trị viên
                        </label>
                        <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="VD: 0362882882"
                            required
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-colors"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                            Mật khẩu
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Nhập mật khẩu Admin"
                            required
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-colors"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-bold text-sm shadow-xl shadow-red-950/60 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                        {isLoading ? (
                            <>
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                <span>Đang xác thực...</span>
                            </>
                        ) : (
                            <span>Đăng nhập Quản Trị</span>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
