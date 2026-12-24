import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { tripService } from '../services/trip.service';
import { reviewService, formatReviewedAt } from '../services/review.service';
import MessengerNotifyCard, { getMessengerTripUrl } from '../components/MessengerNotifyCard';
import StarRating from '../components/StarRating';

// Định nghĩa 4 bước tiến trình chuyến đi theo quy trình
export const TIMELINE_STEPS = [
    { key: 'PENDING', label: 'Chờ xác nhận', desc: 'Hệ thống đang gửi điều phối' },
    { key: 'CONFIRM', label: 'Tài xế đã nhận', desc: 'Tài xế đã nhận chuyến' },
    { key: 'ARRIVING', label: 'Đang đến đón', desc: 'Xe đang trên đường đến điểm hẹn' },
    { key: 'COMPLETED', label: 'Hoàn tất', desc: 'Chuyến đi kết thúc an toàn' },
];

/**
 * Phát âm thanh thông báo du dương qua Web Audio API (C5 -> G5)
 */
function playArrivingChime() {
    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(783.99, now + 0.15);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.3, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.8);
    } catch (err) {
        console.warn('Không thể phát âm thanh Web Audio:', err);
    }
}

/**
 * Chuẩn hóa mã trạng thái để map đúng vào step timeline
 */
function normalizeStatusKey(status) {
    if (!status) return '';
    const s = String(status).toUpperCase();
    if (s === 'CONFIRMED') return 'CONFIRM';
    return s;
}

/**
 * Khởi tạo dữ liệu chuyến đi trống (không điền cứng dữ liệu giả)
 */
function createEmptyTrip(code) {
    return {
        id: null,
        code: code || '',
        customerName: '',
        phone: '',
        pickupAddress: '',
        dropoffAddress: '',
        pickupDate: '',
        pickupTime: '',
        distanceKm: null,
        travelTime: null,
        waitHours: 0,
        isRoundTrip: false,
        luggageOption: '',
        note: '',
        discountCode: '',
        discountAmount: 0,
        estimatedPrice: '',
        status: '',
        statusDescription: '',
        messengerLink: '',
        messengerLinked: false,
        hasMessengerLinked: false,
        messengerPsid: null,
        createdAt: '',
        updatedAt: '',
        driver: null,
    };
}

/**
 * Định dạng yyyy-MM-dd -> dd/MM/yyyy
 */
function formatDateVi(dateStr) {
    if (!dateStr) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const [y, m, d] = dateStr.split('-');
        return `${d}/${m}/${y}`;
    }
    return dateStr;
}

/**
 * Định dạng ISO datetime -> HH:mm - dd/MM/yyyy
 */
function formatDateTimeVi(isoString) {
    if (!isoString) return '';
    try {
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return isoString;
        const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        const date = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
        return `${time} - ${date}`;
    } catch {
        return isoString || '';
    }
}

export default function TripTrackingPage() {
    const { code } = useParams();
    const tripCode = code || '';

    const [trip, setTrip] = useState(() => createEmptyTrip(tripCode));
    const [hasLoadedData, setHasLoadedData] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [fetchError, setFetchError] = useState(null);
    const [sseConnected, setSseConnected] = useState(false);
    const [reconnectAttempt, setReconnectAttempt] = useState(0);
    const [copiedLink, setCopiedLink] = useState(false);
    const [tripReview, setTripReview] = useState(null);
    const [isReviewLoaded, setIsReviewLoaded] = useState(false);
    const previousStatusRef = useRef('');

    // Chuyển đổi response API (GET /api/v1/trips/{code}) sang object trip của component
    const mapApiResponse = useCallback((apiData) => {
        if (!apiData) return;

        let pickupDate = apiData.pickupDate ? formatDateVi(apiData.pickupDate) : '';
        let pickupTime = apiData.pickupTimeStr || '';
        if (apiData.pickupTime) {
            try {
                if (typeof apiData.pickupTime === 'string' && apiData.pickupTime.includes('T')) {
                    const [dPart, tPart] = apiData.pickupTime.split('T');
                    pickupDate = formatDateVi(dPart);
                    pickupTime = tPart.slice(0, 5);
                } else {
                    const d = new Date(apiData.pickupTime);
                    if (!isNaN(d.getTime())) {
                        pickupDate = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
                        pickupTime = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
                    }
                }
            } catch { }
        }

        const formattedCreatedAt = formatDateTimeVi(apiData.createdAt);
        const formattedUpdatedAt = formatDateTimeVi(apiData.updatedAt || apiData.createdAt);

        const rawFare = apiData.finalPrice ?? apiData.estimatedPrice;
        let formattedPrice = '';
        if (rawFare !== undefined && rawFare !== null && rawFare !== '') {
            if (typeof rawFare === 'number') {
                formattedPrice = new Intl.NumberFormat('vi-VN').format(rawFare) + ' đ';
            } else if (typeof rawFare === 'string') {
                const num = Number(rawFare.replace(/[^0-9]/g, ''));
                formattedPrice = !isNaN(num) && num > 0 ? new Intl.NumberFormat('vi-VN').format(num) + ' đ' : rawFare;
            }
        }

        const rawDriver = apiData.driver;
        const hasDriverObject = Boolean(
            rawDriver &&
            (rawDriver.fullName || rawDriver.name || rawDriver.phone || rawDriver.licensePlate || rawDriver.vehicleModel)
        );

        setTrip((prev) => {
            const nextStatus = normalizeStatusKey(apiData.status || prev.status || 'PENDING');
            if (nextStatus === 'ARRIVING' && previousStatusRef.current && previousStatusRef.current !== 'ARRIVING') {
                playArrivingChime();
            }
            previousStatusRef.current = nextStatus;

            return {
                ...prev,
                id: apiData.id ?? prev.id,
                code: apiData.code || apiData.tripCode || prev.code || tripCode,
                customerName: apiData.customerName || apiData.name || prev.customerName,
                phone: apiData.customerPhone || apiData.phone || prev.phone,
                pickupAddress: apiData.pickupAddress || prev.pickupAddress,
                dropoffAddress: apiData.dropoffAddress || prev.dropoffAddress,
                pickupDate: pickupDate || prev.pickupDate,
                pickupTime: pickupTime || prev.pickupTime,
                distanceKm: apiData.distanceKm ?? prev.distanceKm,
                travelTime: apiData.travelTime ?? prev.travelTime,
                waitHours: apiData.waitHours ?? prev.waitHours,
                isRoundTrip: apiData.isRoundTrip !== undefined ? Boolean(apiData.isRoundTrip) : prev.isRoundTrip,
                luggageOption: apiData.luggageOption || prev.luggageOption,
                note: apiData.note || prev.note,
                discountCode: apiData.discountCode || prev.discountCode,
                discountAmount: apiData.discountAmount ?? prev.discountAmount,
                estimatedPrice: formattedPrice || prev.estimatedPrice,
                status: nextStatus,
                statusDescription: apiData.statusDescription || prev.statusDescription,
                messengerLink: apiData.messengerLink || prev.messengerLink,
                messengerLinked: apiData.messengerLinked !== undefined ? Boolean(apiData.messengerLinked) : prev.messengerLinked,
                hasMessengerLinked: apiData.hasMessengerLinked !== undefined ? Boolean(apiData.hasMessengerLinked) : prev.hasMessengerLinked,
                messengerPsid: apiData.messengerPsid !== undefined ? apiData.messengerPsid : prev.messengerPsid,
                updatedAt: formattedUpdatedAt || prev.updatedAt,
                createdAt: formattedCreatedAt || prev.createdAt,
                driver: hasDriverObject
                    ? {
                        name: rawDriver.fullName || rawDriver.name || '',
                        avatar: rawDriver.avatarUrl || rawDriver.avatar || '',
                        experience: rawDriver.experienceYears ?? rawDriver.experience ?? null,
                        vehicleModel: rawDriver.vehicleModel || '',
                        vehicleColor: rawDriver.vehicleColor || '',
                        licensePlate: rawDriver.licensePlate || '',
                        phone: rawDriver.phone || '',
                    }
                    : prev.driver,
            };
        });
        setHasLoadedData(true);
    }, [tripCode]);

    // 1. Fetch API chi tiết chuyến xe: GET /api/v1/trips/{code}
    const fetchTripData = useCallback(async (isInitial = false) => {
        if (!tripCode) {
            setTrip(createEmptyTrip(''));
            setHasLoadedData(false);
            setFetchError('Mã chuyến đi không hợp lệ.');
            setIsLoading(false);
            return;
        }

        if (isInitial) {
            setIsLoading(true);
            setFetchError(null);
        }

        try {
            const res = await tripService.getTripByCode(tripCode);

            // Kiểm tra nếu backend trả JSON báo lỗi dù HTTP 200
            if (res?.success === false || (res?.status && res.status >= 400) || (res?.code && typeof res.code === 'number' && res.code >= 400)) {
                throw new Error(res?.message || 'Không tìm thấy thông tin chuyến đi.');
            }

            const apiData = res?.data ?? res;
            if (apiData && (apiData.code || apiData.tripCode || apiData.id || apiData.pickupAddress)) {
                mapApiResponse(apiData);
                setFetchError(null);
                // Tải đánh giá chuyến đi (GET /api/v1/trips/{code}/review)
                reviewService
                    .getTripReview(tripCode)
                    .then((revRes) => {
                        setTripReview(revRes?.review ?? null);
                        setIsReviewLoaded(true);
                    })
                    .catch(() => {
                        setTripReview(null);
                        setIsReviewLoaded(true);
                    });
            } else {
                throw new Error('Dữ liệu chuyến đi trống hoặc không tồn tại trên hệ thống.');
            }
        } catch (err) {
            console.warn('Lỗi tải thông tin chuyến đi từ API:', err);
            // Khi gọi API chi tiết lỗi: xóa dữ liệu cũ/mặc định, hiển thị thông báo lỗi & dữ liệu trống
            setTrip(createEmptyTrip(tripCode));
            setHasLoadedData(false);
            setFetchError(err?.message || 'Không thể tải thông tin chuyến đi. Vui lòng thử lại sau.');
        } finally {
            if (isInitial) setIsLoading(false);
        }
    }, [tripCode, mapApiResponse]);

    // 2. Kết nối Realtime qua Server-Sent Events (SSE): GET /api/v1/trips/{code}/sse
    useEffect(() => {
        // Reset state khi đổi mã chuyến
        setTrip(createEmptyTrip(tripCode));
        setHasLoadedData(false);
        setFetchError(null);
        setTripReview(null);
        setIsReviewLoaded(false);
        previousStatusRef.current = '';

        fetchTripData(true);

        if (!tripCode) return;

        const sseUrl = tripService.getSseUrl(tripCode);
        let eventSource = null;

        try {
            eventSource = new EventSource(sseUrl);

            eventSource.onopen = () => {
                setSseConnected(true);
                setReconnectAttempt(0);
            };

            eventSource.addEventListener('CONNECTED', () => {
                setSseConnected(true);
                setReconnectAttempt(0);
            });

            eventSource.addEventListener('TRIP_STATUS_CHANGED', (e) => {
                try {
                    const payload = JSON.parse(e.data);
                    if (payload) {
                        mapApiResponse(payload);
                        setFetchError(null);
                    }
                } catch (parseErr) {
                    console.warn('[SSE] Lỗi parse dữ liệu TRIP_STATUS_CHANGED:', parseErr);
                }
                fetchTripData(false);
            });

            eventSource.onmessage = (e) => {
                try {
                    const data = JSON.parse(e.data);
                    if (data) {
                        mapApiResponse(data);
                        setFetchError(null);
                    }
                } catch { }
            };

            eventSource.onerror = (err) => {
                console.warn('[SSE] Kết nối SSE bị ngắt hoặc đang reconnect...', err);
                setSseConnected(false);
                setReconnectAttempt((count) => count + 1);
            };
        } catch (err) {
            console.error('[SSE] Không thể khởi tạo EventSource:', err);
            setSseConnected(false);
        }

        return () => {
            if (eventSource) {
                eventSource.close();
            }
        };
    }, [tripCode, fetchTripData, mapApiResponse]);

    const handleShareTrip = async () => {
        if (!hasLoadedData || fetchError) return;
        const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
        const shareData = {
            title: `Chuyến xe riêng Trung Anh - Mã: ${trip.code || tripCode}`,
            text: trip.pickupAddress
                ? `Theo dõi lộ trình xe điện VinFast đón tại: ${trip.pickupAddress}`
                : `Theo dõi chuyến xe mã ${trip.code || tripCode}`,
            url: currentUrl,
        };
        if (typeof navigator !== 'undefined' && navigator.share) {
            try {
                await navigator.share(shareData);
            } catch { }
        } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
            await navigator.clipboard.writeText(currentUrl);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 3000);
        }
    };

    const normalizedStatus = normalizeStatusKey(trip.status);
    const isCancelled = normalizedStatus === 'CANCELLED';
    const currentStepIndex = TIMELINE_STEPS.findIndex((s) => s.key === normalizedStatus);
    const activeIndex = currentStepIndex >= 0 ? currentStepIndex : 0;

    const statusHeadline = () => {
        if (!hasLoadedData || fetchError) return 'Không có dữ liệu chuyến đi';
        switch (normalizedStatus) {
            case 'PENDING':
                return 'Chuyến đi của bạn đang được xử lý';
            case 'CONFIRM':
                return 'Tài xế đã xác nhận chuyến đi';
            case 'ARRIVING':
                return 'Tài xế đang đến điểm đón, vui lòng chuẩn bị';
            case 'COMPLETED':
                return 'Chuyến đi đã hoàn tất. Cảm ơn quý khách!';
            case 'CANCELLED':
                return 'Chuyến đi đã bị hủy';
            default:
                return trip.statusDescription || 'Đang theo dõi chuyến đi';
        }
    };

    const pickupDateTimeDisplay = [trip.pickupTime, trip.pickupDate].filter(Boolean).join(' • ');
    const messengerTargetUrl = getMessengerTripUrl(trip.code || tripCode, trip.messengerLink);

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-red-600 selection:text-white pb-16">
            {/* Thanh Header Điều hướng */}
            <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md border-b border-slate-800">
                <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
                    <Link to="/" className="flex items-center gap-3 group text-slate-300 hover:text-white transition-colors no-underline min-w-0">
                        <div className="relative flex items-center justify-center shrink-0">
                            <img
                                src="https://res.cloudinary.com/dzueehiwb/image/upload/v1798085255/trunganhcar_logo_exw8xj.png"
                                alt="Trung Anh Car Logo"
                                className="h-11 sm:h-14 w-auto object-contain filter drop-shadow-[0_4px_12px_rgba(220,38,38,0.35)] group-hover:scale-105 transition-transform duration-200"
                            />
                        </div>
                        <div className="min-w-0">
                            <span className="font-extrabold text-sm sm:text-lg tracking-wide text-white block leading-tight font-sans truncate">
                                TRUNG ANH CAR
                            </span>
                            <span className="text-[10px] sm:text-[11px] text-red-400 font-semibold uppercase tracking-wider block truncate">
                                VinFast Electric Luxury
                            </span>
                        </div>
                    </Link>

                    {/* Trạng thái kết nối Realtime, nút Messenger & Mã chuyến */}
                    <div className="flex items-center gap-2 text-xs shrink-0">
                        {!fetchError && (
                            <>
                                <span className={`w-2 h-2 rounded-full ${sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-ping'}`} />
                                <span className="text-slate-400 hidden sm:inline">
                                    {sseConnected
                                        ? 'Đang kết nối Realtime'
                                        : reconnectAttempt > 0
                                            ? `Đang kết nối lại (${reconnectAttempt})...`
                                            : 'Đang kết nối...'}
                                </span>
                            </>
                        )}
                        <a
                            href={messengerTargetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0084FF] hover:bg-[#0073E6] text-white font-bold text-[11px] sm:text-xs shadow-md shadow-[#0084FF]/30 transition-all no-underline active:scale-95"
                            title="Mở Messenger để nhận thông báo & trao đổi"
                        >
                            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M12 2C6.477 2 2 6.145 2 11.259c0 2.913 1.454 5.512 3.726 7.21V22l3.405-1.869c.909.252 1.871.388 2.869.388 5.523 0 10-4.145 10-9.259S17.523 2 12 2zm1.003 12.463l-2.546-2.715-4.969 2.715 5.466-5.802 2.608 2.715 4.907-2.715-5.466 5.802z" />
                            </svg>
                            <span className="hidden xs:inline sm:inline">Messenger</span>
                        </a>
                        <span className="font-mono text-red-400 bg-red-950/70 px-2.5 py-1 rounded-lg border border-red-800/50 font-bold">
                            #{trip.code || tripCode || '---'}
                        </span>
                    </div>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 pt-6 space-y-5">
                {/* TRẠNG THÁI ĐANG TẢI LẦN ĐẦU */}
                {isLoading && (
                    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-xl">
                        <div className="w-10 h-10 mx-auto rounded-full border-3 border-slate-700 border-t-red-500 animate-spin" />
                        <p className="text-sm font-semibold text-slate-200">
                            Đang tải thông tin chuyến đi #{tripCode}...
                        </p>
                        <p className="text-xs text-slate-400">
                            Vui lòng chờ trong giây lát
                        </p>
                    </div>
                )}

                {/* THÔNG BÁO LỖI KHI CALL API THẤT BẠI (DỮ LIỆU TRỐNG) */}
                {!isLoading && fetchError && (
                    <div
                        role="alert"
                        className="bg-red-950/40 border border-red-800/70 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-2xl"
                    >
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-400">
                            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>

                        <div className="space-y-1.5 max-w-md mx-auto">
                            <h1 className="text-lg sm:text-xl font-bold text-white">
                                Không thể tải chi tiết chuyến đi
                            </h1>
                            <p className="text-xs sm:text-sm text-red-200/90 leading-relaxed">
                                {fetchError}
                            </p>
                            <p className="text-xs text-slate-400 pt-1">
                                Mã chuyến: <span className="font-mono text-slate-200">#{tripCode || '---'}</span> • Dữ liệu hiện đang trống.
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => fetchTripData(true)}
                                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                <span>Thử tải lại</span>
                            </button>

                            <Link
                                to="/"
                                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-colors no-underline text-center"
                            >
                                Về trang chủ đặt xe
                            </Link>
                        </div>
                    </div>
                )}

                {/* NỘI DUNG CHI TIẾT CHUYẾN ĐI (CHỈ HIỂN THỊ KHI TẢI API THÀNH CÔNG) */}
                {!isLoading && !fetchError && hasLoadedData && (
                    <>
                        {/* 1. Banner Thông Báo Trạng Thái */}
                        <section className="bg-gradient-to-r from-slate-900 via-slate-900 to-red-950/40 border border-slate-800 rounded-2xl p-5 shadow-2xl relative overflow-hidden">
                            <div className="absolute right-0 top-0 bottom-0 w-32 bg-red-600/10 blur-2xl pointer-events-none" />

                            <div className="relative z-10 flex flex-col gap-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span
                                        className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shadow-md ${
                                            isCancelled
                                                ? 'bg-slate-700 text-slate-200'
                                                : normalizedStatus === 'COMPLETED'
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-red-600 text-white'
                                        }`}
                                    >
                                        {trip.statusDescription || TIMELINE_STEPS[activeIndex]?.label || trip.status || '---'}
                                    </span>

                                    {trip.updatedAt && (
                                        <span className="text-xs text-slate-400">
                                            Cập nhật: {trip.updatedAt}
                                        </span>
                                    )}
                                </div>

                                <h1 className="text-xl sm:text-2xl font-bold text-white mt-1">
                                    {statusHeadline()}
                                </h1>

                                {!isCancelled && (
                                    <p className="text-xs sm:text-sm text-slate-300">
                                        {TIMELINE_STEPS[activeIndex]?.desc || 'Theo dõi hành trình xe điện VinFast'}
                                    </p>
                                )}
                            </div>
                        </section>

                        {/* 2. Thẻ kích hoạt thông báo tự động qua Facebook Messenger */}
                        {!isCancelled && (
                            <MessengerNotifyCard
                                tripCode={trip.code || tripCode}
                                messengerLink={trip.messengerLink}
                                messengerLinked={trip.messengerLinked}
                                hasMessengerLinked={trip.hasMessengerLinked}
                                messengerPsid={trip.messengerPsid}
                            />
                        )}

                        {/* 3. Thanh Tiến Trình Trạng Thái Trực Quan */}
                        {!isCancelled && (
                            <section aria-label="Tiến trình chuyến đi" className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl">
                                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-6">
                                    Tiến trình chuyến xe
                                </h2>

                                <div className="relative">
                                    {/* Đường nối ngang trên tablet/desktop căn đúng tâm 4 cột */}
                                    <div className="hidden sm:block absolute top-[18px] left-[12.5%] right-[12.5%] h-1 bg-slate-800 z-0 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-red-600 to-rose-500 transition-all duration-500"
                                            style={{
                                                width: `${(activeIndex / (TIMELINE_STEPS.length - 1)) * 100}%`,
                                            }}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 sm:gap-2 relative z-10">
                                        {TIMELINE_STEPS.map((step, idx) => {
                                            const isPassed = idx < activeIndex;
                                            const isCurrent = idx === activeIndex;
                                            return (
                                                <div key={step.key} className="flex sm:flex-col items-center sm:text-center gap-3.5 sm:gap-2">
                                                    <div
                                                        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs transition-all duration-300 shrink-0 ${
                                                            isCurrent
                                                                ? 'bg-red-600 text-white ring-4 ring-red-600/30 shadow-lg shadow-red-900/50 sm:scale-110'
                                                                : isPassed
                                                                    ? 'bg-red-900/80 text-red-200 border border-red-500/50'
                                                                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                                                        }`}
                                                    >
                                                        {isPassed ? (
                                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                            </svg>
                                                        ) : (
                                                            <span>{idx + 1}</span>
                                                        )}
                                                    </div>

                                                    <div className="sm:text-center text-left min-w-0">
                                                        <p
                                                            className={`text-xs sm:text-sm font-semibold transition-colors ${
                                                                isCurrent
                                                                    ? 'text-red-400 font-bold'
                                                                    : isPassed
                                                                        ? 'text-slate-200'
                                                                        : 'text-slate-400'
                                                            }`}
                                                        >
                                                            {step.label}
                                                        </p>
                                                        <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                                                            {step.desc}
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* 4. Grid 2 cột: Chi tiết hành trình & Thông tin Tài xế */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
                            {/* Cột 1: Chi tiết hành trình & Cước phí */}
                            <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
                                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                            Chi tiết hành trình
                                        </span>
                                        <span className="text-xs text-slate-400 text-right">
                                            {trip.createdAt || '---'}
                                        </span>
                                    </div>

                                    {(trip.customerName || trip.phone) && (
                                        <div className="mt-4 p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                                            <span className="text-slate-400 shrink-0">Khách đặt:</span>
                                            <span className="font-semibold text-white text-right">
                                                {[trip.customerName, trip.phone ? `(${trip.phone})` : ''].filter(Boolean).join(' ')}
                                            </span>
                                        </div>
                                    )}

                                    {/* Timeline điểm đón / điểm đến co giãn tự động theo độ dài địa chỉ */}
                                    <div className="mt-4 relative pl-7 space-y-4">
                                        <div className="absolute left-[6px] top-2 bottom-2 w-0.5 bg-slate-800" />

                                        <div className="relative">
                                            <span className="absolute -left-7 top-1 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
                                            <p className="text-[11px] font-semibold uppercase text-emerald-400">
                                                Điểm đón
                                            </p>
                                            <p className="text-xs sm:text-sm font-medium text-slate-100 mt-0.5 leading-relaxed">
                                                {trip.pickupAddress || '---'}
                                            </p>
                                        </div>

                                        <div className="relative">
                                            <span className="absolute -left-7 top-1 w-3.5 h-3.5 rounded-full bg-red-500 ring-4 ring-red-500/20" />
                                            <p className="text-[11px] font-semibold uppercase text-red-400">
                                                Điểm đến
                                            </p>
                                            <p className="text-xs sm:text-sm font-medium text-slate-100 mt-0.5 leading-relaxed">
                                                {trip.dropoffAddress || '---'}
                                            </p>
                                        </div>

                                        {pickupDateTimeDisplay && (
                                            <div className="relative">
                                                <span className="absolute -left-7 top-1 w-3.5 h-3.5 rounded-full bg-sky-500 ring-4 ring-sky-500/20" />
                                                <p className="text-[11px] font-semibold uppercase text-sky-400">
                                                    Thời gian đón
                                                </p>
                                                <p className="text-xs sm:text-sm font-medium text-slate-100 mt-0.5">
                                                    {pickupDateTimeDisplay}
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Thông số chuyến đi */}
                                    <div className="mt-5 pt-4 border-t border-slate-800/80 grid grid-cols-2 gap-2.5 text-xs">
                                        <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800">
                                            <span className="text-[10px] text-slate-400 block">Quãng đường</span>
                                            <span className="font-bold text-slate-200">
                                                {trip.distanceKm != null ? `${trip.distanceKm} km` : '---'}
                                            </span>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800">
                                            <span className="text-[10px] text-slate-400 block">Thời gian ước tính</span>
                                            <span className="font-bold text-emerald-400">
                                                {trip.travelTime != null ? `~${trip.travelTime} phút` : '---'}
                                            </span>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800">
                                            <span className="text-[10px] text-slate-400 block">Hình thức</span>
                                            <span className="font-bold text-rose-300">
                                                {trip.isRoundTrip ? 'Khứ hồi (2 chiều)' : 'Một chiều'}
                                            </span>
                                        </div>
                                        {trip.waitHours > 0 && (
                                            <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800">
                                                <span className="text-[10px] text-slate-400 block">Thời gian chờ</span>
                                                <span className="font-bold text-amber-300">{trip.waitHours} giờ</span>
                                            </div>
                                        )}
                                    </div>

                                    {(trip.luggageOption || trip.note || trip.discountCode) && (
                                        <div className="mt-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                                            {trip.luggageOption && (
                                                <p className="text-slate-300 flex items-center justify-between gap-3">
                                                    <span className="text-slate-400">Hành lý:</span>
                                                    <span className="font-medium text-white text-right">{trip.luggageOption}</span>
                                                </p>
                                            )}
                                            {trip.discountCode && (
                                                <p className="text-slate-300 flex items-center justify-between gap-3">
                                                    <span className="text-slate-400">Mã ưu đãi:</span>
                                                    <span className="font-mono font-bold text-red-400 bg-red-950/80 px-2 py-0.5 rounded border border-red-900/60 text-[11px]">
                                                        {trip.discountCode}
                                                    </span>
                                                </p>
                                            )}
                                            {trip.note && (
                                                <p className="text-slate-300 pt-1.5 border-t border-slate-800/80">
                                                    <span className="text-slate-400 block text-[10px] uppercase mb-0.5">Ghi chú:</span>
                                                    <span className="italic text-slate-200">{trip.note}</span>
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {/* Box tổng cước phí */}
                                    <div className="mt-4 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3">
                                        <div>
                                            <span className="text-xs text-slate-400 block">Cước phí trọn gói</span>
                                            <span className="text-[10px] text-slate-500">Đã bao gồm xe riêng & dịch vụ</span>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span className="text-lg sm:text-xl font-bold text-red-500">
                                                {trip.estimatedPrice || '---'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-5 pt-4 border-t border-slate-800 flex flex-col gap-2.5">
                                    <a
                                        href={messengerTargetUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-full py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#0084FF] hover:bg-[#0073E6] shadow-lg shadow-[#0084FF]/30 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 no-underline"
                                    >
                                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                            <path d="M12 2C6.477 2 2 6.145 2 11.259c0 2.913 1.454 5.512 3.726 7.21V22l3.405-1.869c.909.252 1.871.388 2.869.388 5.523 0 10-4.145 10-9.259S17.523 2 12 2zm1.003 12.463l-2.546-2.715-4.969 2.715 5.466-5.802 2.608 2.715 4.907-2.715-5.466 5.802z" />
                                        </svg>
                                        <span>Chuyển hướng đến Messenger nhận thông báo</span>
                                    </a>

                                    <button
                                        type="button"
                                        onClick={handleShareTrip}
                                        className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm text-slate-200 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/70 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        <svg className="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                                        </svg>
                                        <span>
                                            {copiedLink ? 'Đã sao chép link hành trình!' : 'Chia sẻ link chuyến đi cho người thân'}
                                        </span>
                                    </button>
                                </div>
                            </section>

                            {/* Cột 2: Thông tin Tài Xế & Phương Tiện */}
                            <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
                                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                            Tài xế phục vụ
                                        </span>
                                        {trip.driver && (
                                            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950/70 text-emerald-400 border border-emerald-800/40">
                                                ★ 5.0 (Đánh giá cao)
                                            </span>
                                        )}
                                    </div>

                                    {trip.driver ? (
                                        <>
                                            <div className="flex items-center gap-4 mt-4">
                                                <div className="relative shrink-0">
                                                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-red-700 to-rose-500 p-0.5 shadow-lg overflow-hidden flex items-center justify-center">
                                                        {trip.driver.avatar ? (
                                                            <img
                                                                src={trip.driver.avatar}
                                                                alt={trip.driver.name || 'Tài xế'}
                                                                className="w-full h-full object-cover rounded-[14px]"
                                                            />
                                                        ) : (
                                                            <span className="w-full h-full rounded-[14px] bg-slate-800 text-slate-200 font-bold text-lg flex items-center justify-center">
                                                                {(trip.driver.name || 'TX').slice(0, 2).toUpperCase()}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-slate-900" />
                                                </div>

                                                <div className="min-w-0">
                                                    <h3 className="text-lg font-bold text-white flex items-center gap-1.5 truncate">
                                                        <span className="truncate">{trip.driver.name || '---'}</span>
                                                        <svg className="w-4 h-4 text-sky-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                                            <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                        </svg>
                                                    </h3>
                                                    <p className="text-xs text-slate-400">
                                                        {trip.driver.experience != null
                                                            ? `Kinh nghiệm ${trip.driver.experience}+ năm • Lái xe cẩn thận, chu đáo`
                                                            : 'Tài xế xe điện VinFast'}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="mt-5 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                                                <div className="flex items-center justify-between gap-3">
                                                    <span className="text-xs text-slate-400 shrink-0">Phương tiện:</span>
                                                    <span className="text-xs font-semibold text-slate-200 text-right">
                                                        {trip.driver.vehicleModel || '---'}
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-between gap-3">
                                                    <span className="text-xs text-slate-400 shrink-0">Màu sơn xe:</span>
                                                    <span className="text-xs font-semibold text-red-400 text-right">
                                                        {trip.driver.vehicleColor || '---'}
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                                                    <span className="text-xs text-slate-400 shrink-0">Biển kiểm soát:</span>
                                                    <span className="inline-block px-3 py-1 bg-white text-slate-900 font-bold text-sm tracking-wider rounded-md border-2 border-slate-300 shadow-sm">
                                                        {trip.driver.licensePlate || '---'}
                                                    </span>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="mt-5 p-6 rounded-xl bg-slate-950/60 border border-slate-800 text-center space-y-2">
                                            <p className="text-sm font-semibold text-slate-200">
                                                Chưa có thông tin tài xế
                                            </p>
                                            <p className="text-xs text-slate-400">
                                                Hệ thống sẽ cập nhật ngay khi tài xế tiếp nhận chuyến đi.
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {trip.driver?.phone ? (
                                    <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-2 gap-3">
                                        <a
                                            href={`tel:${trip.driver.phone}`}
                                            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm text-white bg-red-600 hover:bg-red-500 active:scale-[0.98] transition-all duration-150 shadow-lg shadow-red-900/40 text-center no-underline"
                                        >
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                            </svg>
                                            <span>Gọi tài xế</span>
                                        </a>

                                        <a
                                            href={`https://zalo.me/${trip.driver.phone}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm text-sky-300 bg-sky-950/60 hover:bg-sky-900/80 border border-sky-800/60 active:scale-[0.98] transition-all duration-150 text-center no-underline"
                                        >
                                            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                                <path d="M12 2C6.48 2 2 6.03 2 11c0 2.87 1.5 5.43 3.84 7.07V22l3.87-2.13c.73.2 1.5.31 2.29.31 5.52 0 10-4.03 10-9s-4.48-9-10-9zm1 13h-2v-2h2v2zm0-4h-2V7h2v4z" />
                                            </svg>
                                            <span>Nhắn Zalo</span>
                                        </a>
                                    </div>
                                ) : (
                                    <div className="mt-5 pt-4 border-t border-slate-800 text-center text-xs text-slate-500">
                                        Nút liên hệ tài xế sẽ hiển thị khi có số điện thoại tài xế
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* 5. Đánh giá chuyến đi (GET /api/v1/trips/{code}/review) */}
                        {isReviewLoaded && (tripReview || normalizedStatus === 'COMPLETED') && (
                            <section
                                aria-label="Đánh giá chuyến đi"
                                className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-3"
                            >
                                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
                                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                        Đánh giá chuyến đi của bạn
                                    </span>
                                    {tripReview?.reviewedAt && (
                                        <span className="text-xs text-slate-400 font-mono">
                                            {formatReviewedAt(tripReview.reviewedAt)}
                                        </span>
                                    )}
                                </div>

                                {tripReview ? (
                                    <div className="space-y-2.5">
                                        {tripReview.rating !== null && tripReview.rating !== undefined && (
                                            <StarRating rating={tripReview.rating} sizeClass="w-5 h-5" />
                                        )}
                                        {tripReview.comment && (
                                            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 italic">
                                                &ldquo;{tripReview.comment}&rdquo;
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-xs sm:text-sm text-slate-400 italic">
                                        Chưa có đánh giá
                                    </p>
                                )}
                            </section>
                        )}
                    </>
                )}

                <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/60 text-center">
                    <p className="text-xs text-slate-400">
                        Dịch vụ xe riêng Trung Anh - Hotline hỗ trợ 24/7:{' '}
                        <a href="tel:0362.882.882" className="text-red-400 font-semibold underline">
                            0362.882.882
                        </a>
                    </p>
                </div>
            </main>
        </div>
    );
}
