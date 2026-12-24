import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { bookingService } from '../services/booking.service';
import { TripStatusBadge } from '../components/TripLookupModal';

const PAGE_SIZE = 9;

export default function TripHistoryPage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const initialPhone = searchParams.get('phone') || '';

    const [phoneInput, setPhoneInput] = useState(initialPhone);
    const [searchedPhone, setSearchedPhone] = useState(initialPhone);
    const [trips, setTrips] = useState([]);
    const [page, setPage] = useState(0);
    const [totalElements, setTotalElements] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [isLoading, setIsLoading] = useState(false);
    const [hasSearched, setHasSearched] = useState(Boolean(initialPhone));
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        document.title = 'Lịch sử chuyến đi - Trung Anh Car';
        return () => {
            document.title = 'Trung Anh Car - Dịch vụ đặt xe trọn gói, đưa đón sân bay & đi tỉnh';
        };
    }, []);

    const fetchHistory = useCallback(async (targetPhone, targetPage = 0) => {
        const clean = String(targetPhone || '').replace(/\D/g, '');
        if (!clean || clean.length < 8) {
            setErrorMsg('Vui lòng nhập số điện thoại hợp lệ (tối thiểu 8-10 chữ số).');
            return;
        }

        setErrorMsg('');
        setIsLoading(true);
        setHasSearched(true);
        setSearchedPhone(clean);

        try {
            const res = await bookingService.getBookingHistoryPaginated(clean, targetPage, PAGE_SIZE);
            setTrips(res.trips);
            setPage(res.page);
            setTotalElements(res.totalElements);
            setTotalPages(res.totalPages);
        } catch (err) {
            console.error('Lỗi tải lịch sử chuyến đi:', err);
            setTrips([]);
            setTotalElements(0);
            setTotalPages(1);
            setErrorMsg(err?.message || 'Không thể tải lịch sử chuyến đi. Vui lòng thử lại sau.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (initialPhone) {
            fetchHistory(initialPhone, 0);
        }
    }, [initialPhone, fetchHistory]);

    const handleSubmitSearch = (e) => {
        e.preventDefault();
        const clean = phoneInput.replace(/\D/g, '');
        if (!clean || clean.length < 8) {
            setErrorMsg('Vui lòng nhập số điện thoại hợp lệ (tối thiểu 8-10 chữ số).');
            return;
        }
        setSearchParams({ phone: clean });
        fetchHistory(clean, 0);
    };

    const handlePageChange = (nextPage) => {
        if (nextPage < 0 || nextPage >= totalPages || isLoading) return;
        fetchHistory(searchedPhone, nextPage);
        if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const filteredTrips = useMemo(() => {
        if (statusFilter === 'ALL') return trips;
        return trips.filter((t) => {
            const s = String(t.status || 'PENDING').toUpperCase();
            if (statusFilter === 'CONFIRMED') {
                return s === 'CONFIRM' || s === 'CONFIRMED' || s === 'ACCEPTED';
            }
            return s === statusFilter;
        });
    }, [trips, statusFilter]);

    const pageNumbers = useMemo(() => {
        const start = Math.max(0, page - 2);
        const end = Math.min(totalPages, start + 5);
        const adjustedStart = Math.max(0, end - 5);
        return Array.from({ length: end - adjustedStart }, (_, idx) => adjustedStart + idx);
    }, [page, totalPages]);

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-red-600 selection:text-white pb-20">
            {/* Header */}
            <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <Link
                            to="/"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-xs sm:text-sm font-semibold text-slate-200 hover:text-white transition-colors no-underline shrink-0"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                            <span>Trang chủ</span>
                        </Link>

                        <div className="hidden sm:flex items-center gap-2.5 min-w-0">
                            <img
                                src="https://res.cloudinary.com/dzueehiwb/image/upload/v1798085255/trunganhcar_logo_exw8xj.png"
                                alt="Trung Anh Car Logo"
                                className="h-10 w-auto object-contain filter drop-shadow-[0_2px_10px_rgba(220,38,38,0.4)]"
                            />
                            <div className="min-w-0">
                                <span className="text-sm sm:text-base font-black tracking-wide text-white block leading-tight truncate">
                                    TRUNG ANH CAR
                                </span>
                                <span className="text-[10px] text-red-400 font-semibold tracking-wider uppercase block">
                                    Lịch Sử Chuyến Đi
                                </span>
                            </div>
                        </div>
                    </div>

                    <Link
                        to="/booking"
                        className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-red-950/50 transition-all no-underline shrink-0"
                    >
                        Đặt xe mới
                    </Link>
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
                {/* Khối tìm kiếm SĐT */}
                <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 sm:p-6 shadow-xl space-y-4">
                    <div>
                        <h1 className="text-lg sm:text-2xl font-extrabold text-white">
                            Tra Cứu Toàn Bộ Lịch Sử Chuyến Đi
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-400 mt-1">
                            Nhập số điện thoại bạn đã dùng khi đặt xe để xem lại toàn bộ các chuyến đi.
                        </p>
                    </div>

                    <form onSubmit={handleSubmitSearch} className="flex flex-col sm:flex-row gap-2.5">
                        <input
                            type="tel"
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(e.target.value)}
                            placeholder="Nhập số điện thoại đặt xe..."
                            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-red-500 transition-colors"
                        />
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md cursor-pointer transition-all shrink-0"
                        >
                            {isLoading ? 'Đang tra cứu...' : 'Xem lịch sử'}
                        </button>
                    </form>

                    {errorMsg && (
                        <p className="text-xs text-rose-400 font-medium">{errorMsg}</p>
                    )}
                </section>

                {/* Kết quả & Bộ lọc */}
                {hasSearched && (
                    <section className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="text-xs sm:text-sm text-slate-300">
                                SĐT <span className="font-mono font-bold text-white">{searchedPhone}</span>:{' '}
                                <span className="text-slate-400">
                                    {totalElements} chuyến đi
                                </span>
                            </div>

                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="self-start sm:self-auto px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200 focus:outline-none focus:border-red-500"
                            >
                                <option value="ALL">Tất cả trạng thái</option>
                                <option value="PENDING">Chờ xác nhận</option>
                                <option value="CONFIRMED">Tài xế đã nhận</option>
                                <option value="COMPLETED">Hoàn tất</option>
                                <option value="CANCELLED">Đã hủy</option>
                            </select>
                        </div>

                        {isLoading ? (
                            <div className="py-16 text-center rounded-2xl border border-slate-800 bg-slate-900/50 space-y-2.5">
                                <div className="w-8 h-8 mx-auto rounded-full border-2 border-slate-700 border-t-red-500 animate-spin" />
                                <p className="text-xs text-slate-400">Đang tải lịch sử chuyến đi...</p>
                            </div>
                        ) : filteredTrips.length === 0 ? (
                            <div className="py-14 text-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 space-y-2">
                                <p className="text-sm font-semibold text-slate-300">
                                    Không tìm thấy chuyến đi nào
                                </p>
                                <p className="text-xs text-slate-500">
                                    Vui lòng kiểm tra lại số điện thoại hoặc bộ lọc trạng thái.
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {filteredTrips.map((trip) => (
                                        <div
                                            key={trip.tripCode || trip.id}
                                            onClick={() => navigate(`/trip/${trip.tripCode}`)}
                                            className="p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-all cursor-pointer group flex flex-col justify-between gap-3 shadow-lg"
                                        >
                                            <div className="space-y-3">
                                                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                                                    <span className="font-mono text-xs font-bold text-red-400 bg-red-950/80 px-2.5 py-0.5 rounded-lg border border-red-900/60">
                                                        #{trip.tripCode}
                                                    </span>
                                                    <TripStatusBadge status={trip.status} />
                                                </div>

                                                <p className="text-xs text-slate-400 font-mono">
                                                    {[trip.pickupDate, trip.pickupTime].filter(Boolean).join(' • ') || '---'}
                                                </p>

                                                <div className="space-y-2 text-xs">
                                                    <p className="text-slate-200 line-clamp-2">
                                                        <span className="text-emerald-400 font-bold">Đón:</span> {trip.pickupAddress}
                                                    </p>
                                                    <p className="text-slate-300 line-clamp-2">
                                                        <span className="text-rose-400 font-bold">Trả:</span> {trip.dropoffAddress}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                                                <span className="font-bold text-amber-400">
                                                    {trip.estimatedPrice
                                                        ? `${Number(trip.estimatedPrice).toLocaleString('vi-VN')} đ`
                                                        : 'Thỏa thuận'}
                                                </span>
                                                <span className="text-red-400 font-semibold group-hover:underline">
                                                    Xem chi tiết →
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Thanh phân trang đầy đủ */}
                                <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                                    <span className="text-slate-400">
                                        Trang <strong className="text-white">{page + 1}</strong> / {totalPages} • Tổng {totalElements} chuyến
                                    </span>

                                    <div className="flex items-center gap-1.5 flex-wrap justify-center">
                                        <button
                                            type="button"
                                            disabled={page <= 0 || isLoading}
                                            onClick={() => handlePageChange(0)}
                                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
                                        >
                                            Đầu
                                        </button>

                                        <button
                                            type="button"
                                            disabled={page <= 0 || isLoading}
                                            onClick={() => handlePageChange(page - 1)}
                                            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
                                        >
                                            ← Trước
                                        </button>

                                        {pageNumbers.map((pIdx) => (
                                            <button
                                                key={pIdx}
                                                type="button"
                                                disabled={isLoading}
                                                onClick={() => handlePageChange(pIdx)}
                                                className={`min-w-[34px] px-2.5 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                                                    pIdx === page
                                                        ? 'bg-red-600 text-white border-red-500'
                                                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                                                }`}
                                            >
                                                {pIdx + 1}
                                            </button>
                                        ))}

                                        <button
                                            type="button"
                                            disabled={page + 1 >= totalPages || isLoading}
                                            onClick={() => handlePageChange(page + 1)}
                                            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
                                        >
                                            Sau →
                                        </button>

                                        <button
                                            type="button"
                                            disabled={page + 1 >= totalPages || isLoading}
                                            onClick={() => handlePageChange(totalPages - 1)}
                                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
                                        >
                                            Cuối
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </section>
                )}
            </main>
        </div>
    );
}
