import React, { useEffect, useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import VietmapBookingDemo from '../components/VietmapBookingDemo';

export default function BookingPage() {
    const location = useLocation();
    const [searchParams] = useSearchParams();

    useEffect(() => {
        if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'instant' });
        }
        document.title = 'Đặt chuyến - Trung Anh Car';
        return () => {
            document.title = 'Trung Anh Car - Dịch vụ đặt xe trọn gói, đưa đón sân bay & đi tỉnh';
        };
    }, []);

    // Lấy dữ liệu từ router state hoặc sessionStorage / URL query để giữ nguyên khi F5
    const { bookingDraft, fixedTripData, driverId } = useMemo(() => {
        const state = location.state || {};
        const queryDriverId = searchParams.get('driverId');

        let resolvedDraft = state.bookingDraft || null;
        let resolvedFixed = state.fixedTripData || null;
        let resolvedDriver = state.driverId || queryDriverId || resolvedDraft?.driverId || '1';

        if (!resolvedDraft && !resolvedFixed && typeof window !== 'undefined') {
            try {
                const rawFixed = sessionStorage.getItem('tac_booking_fixed_trip');
                if (rawFixed) {
                    resolvedFixed = JSON.parse(rawFixed);
                }
            } catch { }

            if (!resolvedFixed) {
                try {
                    const rawDraft = sessionStorage.getItem('tac_booking_draft');
                    if (rawDraft) {
                        resolvedDraft = JSON.parse(rawDraft);
                        if (!state.driverId && !queryDriverId && resolvedDraft?.driverId) {
                            resolvedDriver = resolvedDraft.driverId;
                        }
                    }
                } catch { }
            }
        }

        return {
            bookingDraft: resolvedDraft,
            fixedTripData: resolvedFixed,
            driverId: String(resolvedDriver || '1'),
        };
    }, [location.state, searchParams]);

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-red-600 selection:text-white pb-16">
            {/* Header gọn gàng tập trung vào đặt xe */}
            <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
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

                        <Link to="/" className="hidden sm:flex items-center gap-2.5 no-underline group min-w-0">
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
                                    Xác nhận đặt chuyến
                                </span>
                            </div>
                        </Link>
                    </div>

                    <a
                        href="tel:0362.882.882"
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-600/90 hover:bg-red-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-red-950/50 transition-all no-underline shrink-0"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                        <span>0362.882.882</span>
                    </a>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
                <VietmapBookingDemo
                    mode="booking"
                    initialDriverId={driverId}
                    fixedTripData={fixedTripData}
                    initialBookingData={bookingDraft}
                />
            </main>
        </div>
    );
}
