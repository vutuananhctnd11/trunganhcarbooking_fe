import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

export default function ForbiddenPage() {
    const location = useLocation();
    const navigate = useNavigate();
    const state = location.state || {};
    const errorMessage =
        state.message ||
        'Bạn không có quyền truy cập vào trang hoặc thực hiện thao tác này (HTTP 403 Forbidden).';
    const fromPath = state.from || '';
    const scope = state.scope || (fromPath.startsWith('/admin') ? 'admin' : 'driver');

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6 selection:bg-red-600 selection:text-white">
            <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-red-950/40 relative overflow-hidden text-center space-y-5">
                {/* Viền trên cảnh báo */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-amber-500 to-rose-600" />

                {/* Icon ổ khóa / cấm */}
                <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-950/50">
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        />
                    </svg>
                </div>

                <div className="space-y-2">
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-bold bg-rose-950/90 text-rose-300 border border-rose-800/80">
                        403 • KHÔNG CÓ QUYỀN TRUY CẬP
                    </span>
                    <h1 className="text-xl sm:text-2xl font-extrabold text-white pt-1">
                        Truy cập bị từ chối
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {errorMessage}
                    </p>
                    {fromPath && (
                        <p className="text-[11px] text-slate-500 font-mono">
                            Đường dẫn yêu cầu: {fromPath}
                        </p>
                    )}
                </div>

                <div className="pt-2 flex flex-col gap-2.5">
                    <Link
                        to={scope === 'admin' ? '/admin/login' : '/driver/login'}
                        state={{
                            message: 'Vui lòng đăng nhập bằng tài khoản có quyền truy cập phù hợp.',
                            from: fromPath || (scope === 'admin' ? '/admin' : '/driver/schedule'),
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-950/60 transition-all no-underline flex items-center justify-center gap-2"
                    >
                        <span>
                            {scope === 'admin'
                                ? 'Đăng nhập tài khoản Quản trị viên (Admin)'
                                : 'Đăng nhập tài khoản Tài xế khác'}
                        </span>
                    </Link>

                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-all cursor-pointer"
                        >
                            ← Quay lại
                        </button>
                        <Link
                            to="/"
                            className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold transition-all no-underline flex items-center justify-center"
                        >
                            Về Trang Chủ
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
