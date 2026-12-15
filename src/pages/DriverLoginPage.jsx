import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { driverService } from '../services/driverService';

export default function DriverLoginPage() {
    const location = useLocation();
    const navigate = useNavigate();
    const state = location.state || {};
    const redirectPath = state.from && state.from !== '/driver/login' ? state.from : '/driver/schedule';

    const [activeTab, setActiveTab] = useState('LOGIN');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');

    // State đăng ký
    const [registerName, setRegisterName] = useState('');
    const [registerPhone, setRegisterPhone] = useState('');
    const [registerPlate, setRegisterPlate] = useState('');
    const [registerCarModel, setRegisterCarModel] = useState('VinFast Limo Green');
    const [registerPassword, setRegisterPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const [authNotice, setAuthNotice] = useState(state.message || '');
    const [errorMessage, setErrorMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (state.message) {
            setAuthNotice(state.message);
        }
    }, [state.message]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        setIsLoading(true);
        try {
            const res = await driverService.login(phone, password);
            if (res.success && res.driver) {
                navigate(redirectPath, { replace: true });
            } else {
                setErrorMessage(res.message || 'Số điện thoại hoặc mật khẩu không chính xác.');
            }
        } catch (err) {
            setErrorMessage(err?.message || 'Không thể kết nối đến máy chủ.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDemoLogin = async () => {
        setErrorMessage('');
        setIsLoading(true);
        try {
            const driver = await driverService.loginAsDemo();
            if (driver) {
                navigate(redirectPath, { replace: true });
            } else {
                setErrorMessage('Không thể đăng nhập tài khoản mẫu.');
            }
        } catch (err) {
            setErrorMessage(err?.message || 'Lỗi kết nối máy chủ.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        if (!registerName.trim() || !registerPhone.trim() || !registerPlate.trim() || !registerPassword.trim()) {
            setErrorMessage('Vui lòng điền đầy đủ thông tin đăng ký tài xế.');
            return;
        }
        if (registerPassword !== confirmPassword) {
            setErrorMessage('Mật khẩu xác nhận không khớp.');
            return;
        }
        setIsLoading(true);
        try {
            const res = await driverService.register({
                fullName: registerName.trim(),
                phone: registerPhone.trim(),
                licensePlate: registerPlate.trim(),
                vehicleModel: registerCarModel.trim(),
                password: registerPassword.trim(),
            });
            if (res.success && res.driver) {
                navigate(redirectPath, { replace: true });
            } else {
                setErrorMessage(res.message || 'Đăng ký tài xế thất bại.');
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
                    to="/admin/login"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-red-400 transition-colors no-underline"
                >
                    <span>Đăng nhập Admin →</span>
                </Link>
            </div>

            <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl shadow-red-950/40 overflow-hidden">
                {/* Header */}
                <div className="px-6 pt-6 pb-4 border-b border-slate-800/80 bg-gradient-to-r from-slate-900 via-slate-900 to-red-950/30 flex items-center gap-3">
                    <img
                        src="/trunganhcar_logo.png"
                        alt="Trung Anh Car"
                        className="h-11 w-auto object-contain filter drop-shadow-[0_2px_10px_rgba(220,38,38,0.4)]"
                    />
                    <div>
                        <h1 className="text-lg font-extrabold text-white leading-tight">
                            Đăng nhập Cổng Tài Xế
                        </h1>
                        <p className="text-xs text-slate-400">
                            Quản lý lịch trình chạy xe Trung Anh Car
                        </p>
                    </div>
                </div>

                {/* Thông báo chuyển hướng từ lỗi 401 hoặc chưa login */}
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

                {/* Tab Switcher */}
                <div className="p-2 mx-6 mt-4 rounded-xl bg-slate-950/60 border border-slate-800 flex gap-1">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('LOGIN');
                            setErrorMessage('');
                        }}
                        className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                            activeTab === 'LOGIN'
                                ? 'bg-red-600 text-white shadow-md shadow-red-950/50'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                        }`}
                    >
                        Đăng nhập
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('REGISTER');
                            setErrorMessage('');
                        }}
                        className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                            activeTab === 'REGISTER'
                                ? 'bg-red-600 text-white shadow-md shadow-red-950/50'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                        }`}
                    >
                        Đăng ký tài xế
                    </button>
                </div>

                {/* Thông báo lỗi đăng nhập */}
                {errorMessage && (
                    <div className="mx-6 mt-4 p-3 rounded-xl bg-red-950/60 border border-red-800/80 text-red-300 text-xs flex items-center gap-2">
                        <svg className="w-4 h-4 flex-shrink-0 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{errorMessage}</span>
                    </div>
                )}

                {activeTab === 'LOGIN' ? (
                    <form onSubmit={handleLogin} className="p-6 space-y-4">
                        <div className="p-3 rounded-xl bg-gradient-to-r from-red-950/40 via-slate-900 to-amber-950/30 border border-red-900/40 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                    <p className="text-xs font-semibold text-white truncate">
                                        Tài xế mẫu: Trung Anh
                                    </p>
                                </div>
                                <p className="text-[11px] text-slate-400 truncate">
                                    SĐT: 0362.882.882 • Đăng nhập nhanh (Demo)
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleDemoLogin}
                                disabled={isLoading}
                                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-all shadow-md shadow-red-950/50 flex-shrink-0 cursor-pointer disabled:opacity-50"
                            >
                                Đăng nhập mẫu
                            </button>
                        </div>

                        <div className="relative flex items-center justify-center">
                            <div className="border-t border-slate-800 w-full" />
                            <span className="bg-slate-900 px-3 text-[11px] text-slate-500 uppercase font-semibold whitespace-nowrap">
                                hoặc nhập SĐT & Mật khẩu
                            </span>
                            <div className="border-t border-slate-800 w-full" />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                Số điện thoại tài xế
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
                                placeholder="Nhập mật khẩu"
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
                                    <span>Đang đăng nhập...</span>
                                </>
                            ) : (
                                <span>Đăng nhập Tài xế</span>
                            )}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleRegister} className="p-6 space-y-3.5">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Họ và tên tài xế
                            </label>
                            <input
                                type="text"
                                value={registerName}
                                onChange={(e) => setRegisterName(e.target.value)}
                                placeholder="VD: Vũ Tuấn Anh"
                                required
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Số điện thoại liên hệ
                            </label>
                            <input
                                type="tel"
                                value={registerPhone}
                                onChange={(e) => setRegisterPhone(e.target.value)}
                                placeholder="VD: 0988123456"
                                required
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">
                                    Biển số xe
                                </label>
                                <input
                                    type="text"
                                    value={registerPlate}
                                    onChange={(e) => setRegisterPlate(e.target.value)}
                                    placeholder="30K - 999.88"
                                    required
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">
                                    Dòng xe VinFast
                                </label>
                                <select
                                    value={registerCarModel}
                                    onChange={(e) => setRegisterCarModel(e.target.value)}
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500"
                                >
                                    <option value="VinFast Limo Green">VinFast Limo Green</option>
                                    <option value="VinFast VF e34">VinFast VF e34</option>
                                    <option value="VinFast VF 8">VinFast VF 8</option>
                                    <option value="VinFast VF 5">VinFast VF 5</option>
                                    <option value="VinFast VF 6">VinFast VF 6</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Mật khẩu
                            </label>
                            <input
                                type="password"
                                value={registerPassword}
                                onChange={(e) => setRegisterPassword(e.target.value)}
                                placeholder="Nhập mật khẩu"
                                required
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Xác nhận mật khẩu
                            </label>
                            <input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Nhập lại mật khẩu"
                                required
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-bold text-sm shadow-xl shadow-red-950/60 transition-all cursor-pointer disabled:opacity-50"
                        >
                            {isLoading ? 'Đang xử lý...' : 'Đăng ký tài xế'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
