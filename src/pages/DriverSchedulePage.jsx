import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { driverService, formatDateKey } from '../services/driverService';
import DriverAuthModal from '../components/DriverAuthModal';

/**
 * Phát âm thanh chuông thông báo chuyến đi sắp đến giờ
 */
function playUrgentNotificationSound() {
    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880.0, now + 0.15);
        osc.frequency.setValueAtTime(1174.66, now + 0.3);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.25, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.8);
    } catch (err) {
        console.warn('Audio notification unavailable:', err);
    }
}

/**
 * Gom các mốc giờ trống liên tiếp (VD: ['08:00','08:30','09:00']) thành khoảng gọn (VD: '08:00 – 09:00')
 */
function groupSlotsIntoRanges(slots) {
    if (!Array.isArray(slots) || slots.length === 0) return [];
    const parsed = slots
        .map((s) => {
            const [h, m] = String(s).split(':').map(Number);
            if (isNaN(h) || isNaN(m)) return null;
            return { label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, minutes: h * 60 + m };
        })
        .filter(Boolean)
        .sort((a, b) => a.minutes - b.minutes);

    if (parsed.length === 0) return [];

    let step = 30;
    for (let i = 1; i < parsed.length; i++) {
        const diff = parsed[i].minutes - parsed[i - 1].minutes;
        if (diff > 0 && diff < step) step = diff;
    }

    const ranges = [];
    let start = parsed[0];
    let prev = parsed[0];

    for (let i = 1; i < parsed.length; i++) {
        const cur = parsed[i];
        if (cur.minutes - prev.minutes <= step) {
            prev = cur;
        } else {
            ranges.push(start.minutes === prev.minutes ? start.label : `${start.label} – ${prev.label}`);
            start = cur;
            prev = cur;
        }
    }
    ranges.push(start.minutes === prev.minutes ? start.label : `${start.label} – ${prev.label}`);
    return ranges;
}

/**
 * Định dạng yyyy-MM-dd'T'HH:mm:ss -> HH:mm • dd/MM/yyyy
 */
function formatIsoDateTime(isoString) {
    if (!isoString) return '---';
    try {
        const str = String(isoString);
        if (str.includes('T')) {
            const [dPart, tPart] = str.split('T');
            const [y, m, d] = dPart.split('-');
            const hhmm = tPart ? tPart.slice(0, 5) : '';
            if (y && m && d) {
                return hhmm ? `${hhmm} • ${d}/${m}/${y}` : `${d}/${m}/${y}`;
            }
        }
        const dt = new Date(str);
        if (isNaN(dt.getTime())) return str;
        const time = dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        const date = dt.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
        return `${time} • ${date}`;
    } catch {
        return String(isoString);
    }
}

/**
 * Quy đổi số phút còn lại đến giờ đón sang ngày / giờ / phút dễ đọc
 */
function formatMinutesUntilPickup(minutes) {
    if (minutes === null || minutes === undefined || isNaN(Number(minutes))) return '';
    const total = Math.floor(Number(minutes));
    if (total <= 0) return 'Đã đến giờ đón';
    if (total < 60) return `Còn ${total} phút`;

    const days = Math.floor(total / 1440);
    const hours = Math.floor((total % 1440) / 60);
    const mins = total % 60;

    const parts = [];
    if (days > 0) parts.push(`${days} ngày`);
    if (hours > 0) parts.push(`${hours} giờ`);
    if (mins > 0 && days === 0) parts.push(`${mins} phút`);

    return `Còn ${parts.join(' ')}`;
}

const STATUS_BADGE_MAP = {
    PENDING: {
        label: 'Chờ xác nhận',
        className: 'bg-amber-950/90 text-amber-300 border-amber-600/70',
        dotClass: 'bg-amber-400',
        cardClass: 'border-amber-700/60 hover:border-amber-500/80',
    },
    CONFIRMED: {
        label: 'Đã xác nhận',
        className: 'bg-sky-950/90 text-sky-300 border-sky-600/70',
        dotClass: 'bg-sky-400',
        cardClass: 'border-sky-700/60 hover:border-sky-500/80',
    },
    CONFIRM: {
        label: 'Đã xác nhận',
        className: 'bg-sky-950/90 text-sky-300 border-sky-600/70',
        dotClass: 'bg-sky-400',
        cardClass: 'border-sky-700/60 hover:border-sky-500/80',
    },
    ACCEPTED: {
        label: 'Đã nhận',
        className: 'bg-sky-950/90 text-sky-300 border-sky-600/70',
        dotClass: 'bg-sky-400',
        cardClass: 'border-sky-700/60 hover:border-sky-500/80',
    },
    ARRIVING: {
        label: 'Đang đến đón',
        className: 'bg-red-950/90 text-red-300 border-red-500/80',
        dotClass: 'bg-red-400 animate-ping',
        cardClass: 'border-red-600/80 hover:border-red-500 shadow-lg shadow-red-950/30',
    },
    COMPLETED: {
        label: 'Hoàn tất',
        className: 'bg-emerald-950/90 text-emerald-300 border-emerald-600/70',
        dotClass: 'bg-emerald-400',
        cardClass: 'border-emerald-800/60 hover:border-emerald-600/80',
    },
    CANCELLED: {
        label: 'Đã hủy',
        className: 'bg-slate-800/90 text-slate-400 border-slate-700',
        dotClass: 'bg-slate-500',
        cardClass: 'border-slate-800 opacity-75',
    },
};

function getStatusBadge(status, statusDescription) {
    const key = String(status || '').toUpperCase();
    const matched = STATUS_BADGE_MAP[key];
    return {
        label: statusDescription || matched?.label || key || '---',
        className: matched?.className || 'bg-slate-800 text-slate-300 border-slate-700',
        dotClass: matched?.dotClass || 'bg-slate-400',
        cardClass: matched?.cardClass || 'border-slate-800 hover:border-slate-700',
    };
}

export default function DriverSchedulePage() {
    const navigate = useNavigate();

    // State tài xế hiện tại
    const [currentDriver, setCurrentDriver] = useState(null);
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

    // State lịch 15 ngày & chuyến trong ngày
    const [api15DaysList, setApi15DaysList] = useState(null);
    const [selectedDateKey, setSelectedDateKey] = useState(''); // YYYY-MM-DD
    const [dayTrips, setDayTrips] = useState([]);
    const [currentAvailableSlots, setCurrentAvailableSlots] = useState([]);
    const [showAllSlotDetails, setShowAllSlotDetails] = useState(false);
    const [isLoadingSchedule, setIsLoadingSchedule] = useState(false);

    // State chuyến sắp khởi hành (GET /api/v1/driver/my-schedule/next-trip)
    const [nextTrip, setNextTrip] = useState(null);
    const [hasPlayedSound, setHasPlayedSound] = useState(false);
    const [isNotifDropdownOpen, setIsNotifDropdownOpen] = useState(false);

    // Tab xem: 'SCHEDULE' (lịch chạy trong ngày) | 'HISTORY' (lịch sử chuyến)
    const [activeSectionTab, setActiveSectionTab] = useState('SCHEDULE');

    // State lịch sử chuyến (GET /api/v1/driver/my-schedule/trips/history)
    const [historyTrips, setHistoryTrips] = useState([]);
    const [historyPage, setHistoryPage] = useState(0);
    const [historyTotal, setHistoryTotal] = useState(0);
    const [historyHasNext, setHistoryHasNext] = useState(false);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [isLoadingMoreHistory, setIsLoadingMoreHistory] = useState(false);
    const [historyError, setHistoryError] = useState('');
    const [hasLoadedHistory, setHasLoadedHistory] = useState(false);

    // State modal chi tiết chuyến (GET /api/v1/driver/my-schedule/trips/{code})
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
    const [detailTrip, setDetailTrip] = useState(null);
    const [isLoadingDetail, setIsLoadingDetail] = useState(false);
    const [detailError, setDetailError] = useState('');

    // State modal sửa chuyến (PUT /api/v1/driver/my-schedule/trips/{code})
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingTrip, setEditingTrip] = useState(null);
    const [editStatus, setEditStatus] = useState('CONFIRMED');
    const [editPrice, setEditPrice] = useState('');
    const [editPickupDate, setEditPickupDate] = useState('');
    const [editPickupTime, setEditPickupTime] = useState('');
    const [editBusyDate, setEditBusyDate] = useState('');
    const [editBusyTime, setEditBusyTime] = useState('');
    const [editNote, setEditNote] = useState('');
    const [isSavingTrip, setIsSavingTrip] = useState(false);
    const [editError, setEditError] = useState('');
    const [saveSuccessToast, setSaveSuccessToast] = useState('');

    // Tải lịch 15 ngày & chuyến sắp khởi hành
    const loadDriverData = useCallback(async () => {
        const driver = driverService.getCurrentDriver();
        const token = driverService.getAuthToken();
        if (!driver || !token) {
            navigate('/driver/login', {
                replace: true,
                state: {
                    message: 'Bạn chưa đăng nhập. Vui lòng đăng nhập tài khoản tài xế để xem lịch trình.',
                    from: '/driver/schedule',
                },
            });
            return false;
        }
        setCurrentDriver(driver);

        try {
            const [days15, upcomingNextTrip] = await Promise.all([
                driverService.getMyScheduleNext15Days(),
                driverService.getMyNextTrip(),
            ]);

            if (Array.isArray(days15)) {
                setApi15DaysList(days15);
            }
            setNextTrip(upcomingNextTrip || null);
            if (upcomingNextTrip && upcomingNextTrip.minutesUntilPickup <= 60 && !hasPlayedSound) {
                playUrgentNotificationSound();
                setHasPlayedSound(true);
            }
        } catch (e) {
            if (e?.status === 401 || e?.status === 403) return false;
            console.warn('Lỗi tải dữ liệu lịch trình:', e);
        }

        return true;
    }, [navigate, hasPlayedSound]);

    // Tải chi tiết lịch trình của ngày được chọn (today hoặc by-date)
    const fetchScheduleForDate = useCallback(async (dateKey) => {
        if (!dateKey) return;
        setIsLoadingSchedule(true);
        const todayStr = formatDateKey(new Date());

        try {
            const data =
                dateKey === todayStr
                    ? await driverService.getMyScheduleToday()
                    : await driverService.getMyScheduleByDate(dateKey);

            if (data) {
                if (data.driver) {
                    setCurrentDriver((prev) => ({
                        ...(prev || {}),
                        id: String(data.driver.id ?? prev?.id ?? ''),
                        name: data.driver.name || data.driver.fullName || prev?.name || '',
                        fullName: data.driver.name || data.driver.fullName || prev?.fullName || '',
                        carModel: data.driver.vehicle || data.driver.vehicleModel || prev?.carModel || '',
                        vehicleModel: data.driver.vehicle || data.driver.vehicleModel || prev?.vehicleModel || '',
                        plateNumber: data.driver.license_plate || data.driver.licensePlate || prev?.plateNumber || '',
                        licensePlate: data.driver.license_plate || data.driver.licensePlate || prev?.licensePlate || '',
                        avatar: data.driver.avatar_url || data.driver.avatarUrl || prev?.avatar || '',
                        rating: typeof data.driver.rating === 'number' ? data.driver.rating : prev?.rating,
                    }));
                }

                const resolvedDate = data.selected_date || data.selectedDate || dateKey;
                const slots = data.available_slots || data.availableSlots || [];
                setCurrentAvailableSlots(Array.isArray(slots) ? slots : []);

                const busyList = data.busy_trips || data.busyTrips || [];
                const mappedTrips = Array.isArray(busyList)
                    ? busyList.map((bt, idx) => {
                        const routeParts = String(bt.route || '').split(/\s*(?:->|→)\s*/);
                        const startIso = bt.start_time || '';
                        const dateFromStart = startIso.includes('T') ? startIso.split('T')[0] : resolvedDate;
                        const timeFromStart = startIso.includes('T')
                            ? startIso.split('T')[1].slice(0, 5)
                            : (bt.time_display ? String(bt.time_display).split('-')[0].trim() : '');
                        const busyUntilTime =
                            bt.busy_until && String(bt.busy_until).includes('T')
                                ? String(bt.busy_until).split('T')[1].slice(0, 5)
                                : '';

                        const resolvedCode = bt.trip_code || bt.code || bt.tripCode || '';
                        return {
                            id: bt.trip_id ?? bt.id ?? (resolvedCode || `trip_${resolvedDate}_${idx}`),
                            tripId: bt.trip_id ?? bt.id ?? null,
                            code: resolvedCode,
                            tripCode: resolvedCode || (bt.trip_id ? `#${bt.trip_id}` : '---'),
                            customerName: bt.customer_name || bt.customerName || '',
                            customerPhone: bt.customer_phone || bt.customerPhone || '',
                            zaloUrl: bt.zalo_url || bt.zaloUrl || null,
                            pickupAddress: bt.pickupAddress || routeParts[0] || bt.route || '---',
                            dropoffAddress: bt.dropoffAddress || routeParts[1] || '---',
                            pickupDate: dateFromStart,
                            pickupTime: timeFromStart || '--:--',
                            startTimeIso: startIso || (dateFromStart && timeFromStart ? `${dateFromStart}T${timeFromStart}:00` : ''),
                            busyUntilIso: bt.busy_until || '',
                            timeDisplay: bt.time_display || (busyUntilTime ? `${timeFromStart} - ${busyUntilTime}` : timeFromStart),
                            travelTime: bt.tralvel_time ?? bt.travel_time ?? bt.travelTime ?? null,
                            estimatedPrice: bt.estimated_price ?? bt.estimatedPrice ?? bt.price ?? null,
                            status: bt.status || 'CONFIRMED',
                            statusDescription: bt.statusDescription || '',
                        };
                    })
                    : [];

                setDayTrips(mappedTrips);
            } else {
                setCurrentAvailableSlots([]);
                setDayTrips([]);
            }
        } catch (err) {
            if (err?.status === 401 || err?.status === 403) return;
            console.warn(`Lỗi gọi API lịch ngày ${dateKey}:`, err);
            setCurrentAvailableSlots([]);
            setDayTrips([]);
        } finally {
            setIsLoadingSchedule(false);
        }
    }, []);

    // Tải lịch sử chuyến (GET /api/v1/driver/my-schedule/trips/history?page=0&size=20)
    const fetchHistoryTrips = useCallback(async (pageToLoad = 0, append = false) => {
        if (append) {
            setIsLoadingMoreHistory(true);
        } else {
            setIsLoadingHistory(true);
        }
        setHistoryError('');

        try {
            const res = await driverService.getMyTripsHistory(pageToLoad, 20);
            setHistoryPage(res.page);
            setHistoryTotal(res.totalTrips);
            setHistoryHasNext(res.hasNext);
            setHistoryTrips((prev) => (append ? [...prev, ...res.trips] : res.trips));
            setHasLoadedHistory(true);
        } catch (err) {
            if (err?.status === 401 || err?.status === 403) return;
            setHistoryError(err?.message || 'Không thể tải lịch sử chuyến đi.');
        } finally {
            setIsLoadingHistory(false);
            setIsLoadingMoreHistory(false);
        }
    }, []);

    // Mở chi tiết chuyến theo mã code (GET /api/v1/driver/my-schedule/trips/{code})
    const handleOpenTripDetail = useCallback(async (tripCode, fallbackTrip = null) => {
        setIsDetailModalOpen(true);
        setDetailError('');
        setDetailTrip(fallbackTrip);

        if (!tripCode) {
            setIsLoadingDetail(false);
            if (!fallbackTrip) {
                setDetailError('Không có mã chuyến để tra cứu chi tiết.');
            }
            return;
        }

        setIsLoadingDetail(true);
        try {
            const detail = await driverService.getMyTripDetail(tripCode);
            if (detail) {
                setDetailTrip(detail);
            } else if (!fallbackTrip) {
                setDetailError('Không tìm thấy thông tin chi tiết chuyến đi.');
            }
        } catch (err) {
            if (err?.status === 401 || err?.status === 403) {
                setIsDetailModalOpen(false);
                return;
            }
            setDetailError(err?.message || 'Không thể tải chi tiết chuyến đi.');
        } finally {
            setIsLoadingDetail(false);
        }
    }, []);

    // Mở modal sửa chuyến (điền sẵn trạng thái, giá, giờ đón, thời gian bận)
    const populateEditForm = useCallback((t) => {
        if (!t) return;
        const pIso = t.pickupTime || t.startTimeIso || '';
        let pDate = t.pickupDate || '';
        let pTime = t.pickupTime && !String(t.pickupTime).includes('T') ? String(t.pickupTime).slice(0, 5) : '';
        if (String(pIso).includes('T')) {
            pDate = String(pIso).split('T')[0];
            pTime = String(pIso).split('T')[1].slice(0, 5);
        }

        const bIso = t.busyUntil || t.busyUntilIso || '';
        let bDate = pDate;
        let bTime = '';
        if (String(bIso).includes('T')) {
            bDate = String(bIso).split('T')[0];
            bTime = String(bIso).split('T')[1].slice(0, 5);
        }

        const rawStatus = String(t.status || 'CONFIRMED').toUpperCase();
        setEditStatus(rawStatus === 'CONFIRM' ? 'CONFIRMED' : rawStatus);
        setEditPrice(t.estimatedPrice !== null && t.estimatedPrice !== undefined ? String(t.estimatedPrice) : '');
        setEditPickupDate(pDate);
        setEditPickupTime(pTime);
        setEditBusyDate(bDate);
        setEditBusyTime(bTime);
        setEditNote(t.note || '');
    }, []);

    const handleOpenEditModal = useCallback(async (tripObj) => {
        if (!tripObj) return;
        const tripCode = tripObj.code || tripObj.tripCode;
        setEditingTrip({ ...tripObj, code: tripCode });
        setEditError('');
        populateEditForm(tripObj);
        setIsDetailModalOpen(false);
        setIsEditModalOpen(true);

        // Nếu mở từ danh sách ngày/tóm tắt chưa có đủ chi tiết (note, busyUntil...), gọi thêm GET chi tiết để điền đầy đủ
        if (tripCode && (!tripObj.busyUntil && !tripObj.busyUntilIso)) {
            try {
                const detail = await driverService.getMyTripDetail(tripCode);
                if (detail) {
                    setEditingTrip(detail);
                    populateEditForm(detail);
                }
            } catch { }
        }
    }, [populateEditForm]);

    const applyBusyDurationFromPickup = (addMinutes) => {
        if (!editPickupDate || !editPickupTime) return;
        const base = new Date(`${editPickupDate}T${editPickupTime}:00`);
        if (isNaN(base.getTime())) return;
        const target = new Date(base.getTime() + addMinutes * 60000);
        setEditBusyDate(formatDateKey(target));
        setEditBusyTime(
            `${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`
        );
    };

    const handleSaveTripChanges = async (e) => {
        e.preventDefault();
        if (!editingTrip?.code) return;
        setEditError('');

        if (!editPickupDate || !editPickupTime) {
            setEditError('Vui lòng nhập đầy đủ ngày đón và giờ đón.');
            return;
        }

        const pickupTimeIso = `${editPickupDate}T${editPickupTime.slice(0, 5)}:00`;
        const busyUntilIso =
            editBusyDate && editBusyTime ? `${editBusyDate}T${editBusyTime.slice(0, 5)}:00` : null;

        const payload = {
            status: editStatus,
            estimatedPrice: editPrice !== '' ? Number(editPrice) : null,
            pickupTime: pickupTimeIso,
            ...(busyUntilIso ? { busyUntil: busyUntilIso } : {}),
            note: editNote.trim(),
        };

        setIsSavingTrip(true);
        try {
            await driverService.updateMyTrip(editingTrip.code, payload);
            setIsEditModalOpen(false);
            setSaveSuccessToast(`Đã cập nhật chuyến ${editingTrip.code} thành công!`);
            setTimeout(() => setSaveSuccessToast(''), 4000);

            await Promise.all([
                loadDriverData(),
                selectedDateKey ? fetchScheduleForDate(selectedDateKey) : Promise.resolve(),
                hasLoadedHistory ? fetchHistoryTrips(0, false) : Promise.resolve(),
            ]);
        } catch (err) {
            if (err?.status === 401 || err?.status === 403) {
                setIsEditModalOpen(false);
                return;
            }
            setEditError(err?.message || 'Không thể cập nhật chuyến đi. Vui lòng thử lại.');
        } finally {
            setIsSavingTrip(false);
        }
    };

    useEffect(() => {
        const driver = driverService.getCurrentDriver();
        const token = driverService.getAuthToken();
        if (!driver || !token) {
            navigate('/driver/login', {
                replace: true,
                state: {
                    message: 'Bạn chưa đăng nhập. Vui lòng đăng nhập tài khoản tài xế để xem lịch trình.',
                    from: '/driver/schedule',
                },
            });
            return;
        }
        const todayStr = formatDateKey(new Date());
        setSelectedDateKey(todayStr);
        loadDriverData();
    }, [navigate, loadDriverData]);

    useEffect(() => {
        if (selectedDateKey && driverService.getAuthToken()) {
            fetchScheduleForDate(selectedDateKey);
        }
    }, [selectedDateKey, fetchScheduleForDate]);

    useEffect(() => {
        if (activeSectionTab === 'HISTORY' && !hasLoadedHistory && driverService.getAuthToken()) {
            fetchHistoryTrips(0, false);
        }
    }, [activeSectionTab, hasLoadedHistory, fetchHistoryTrips]);

    // Danh sách 15 ngày tới từ API next-15-days (hoặc tạo khung 15 ngày trống nếu API chưa trả)
    const next15Days = useMemo(() => {
        const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
        if (Array.isArray(api15DaysList) && api15DaysList.length > 0) {
            return api15DaysList.map((item, idx) => {
                const dateKey = item.date || item.dateKey || '';
                const [, mStr, dStr] = dateKey.split('-');
                return {
                    dateKey,
                    dayOfWeek: item.today || idx === 0 ? 'Hôm nay' : idx === 1 ? 'Ngày mai' : (item.dayOfWeek || ''),
                    dayNumber: dStr ? parseInt(dStr, 10) : '',
                    monthNumber: mStr ? parseInt(mStr, 10) : '',
                    isToday: Boolean(item.today) || idx === 0,
                    tripsCount: typeof item.tripCount === 'number' ? item.tripCount : (item.tripsCount ?? 0),
                };
            });
        }

        const days = [];
        const now = new Date();
        for (let i = 0; i < 15; i++) {
            const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
            const key = formatDateKey(d);
            days.push({
                dateKey: key,
                dayOfWeek: i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : dayNames[d.getDay()],
                dayNumber: d.getDate(),
                monthNumber: d.getMonth() + 1,
                isToday: i === 0,
                tripsCount: 0,
            });
        }
        return days;
    }, [api15DaysList]);

    const total15DaysTrips = useMemo(() => {
        return next15Days.reduce((sum, d) => sum + (d.tripsCount || 0), 0);
    }, [next15Days]);

    const [logoutError, setLogoutError] = useState('');
    const handleLogout = async () => {
        setLogoutError('');
        try {
            await driverService.logout();
            setCurrentDriver(null);
            navigate('/driver/login', {
                replace: true,
                state: { message: 'Bạn đã đăng xuất tài khoản tài xế.' },
            });
        } catch {
            setLogoutError('Chưa thể đăng xuất. Vui lòng thử lại.');
        }
    };

    const formatVND = (amount) => {
        if (amount === null || amount === undefined || isNaN(Number(amount))) return '---';
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(amount));
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-red-600 selection:text-white pb-16">
            {logoutError && <p role="alert" className="p-3 text-center text-red-300">{logoutError}</p>}
            {/* Toast thông báo lưu thành công */}
            {saveSuccessToast && (
                <div className="fixed top-24 right-4 sm:right-8 z-50 p-4 rounded-2xl bg-emerald-950/95 border border-emerald-600 text-white shadow-2xl flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center shrink-0">
                        <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>
                    <p className="text-xs sm:text-sm font-bold">{saveSuccessToast}</p>
                </div>
            )}

            {/* Header thanh điều hướng tài xế */}
            <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2.5 no-underline group">
                        <img
                            src="https://res.cloudinary.com/dzueehiwb/image/upload/v1798085255/trunganhcar_logo_exw8xj.png"
                            alt="Logo"
                            className="h-10 sm:h-12 w-auto object-contain filter drop-shadow-[0_2px_10px_rgba(220,38,38,0.4)] group-hover:scale-105 transition-transform"
                        />
                        <div>
                            <span className="text-base sm:text-lg font-black text-white block leading-tight">
                                TRUNG ANH CAR
                            </span>
                            <span className="text-[10px] text-red-400 font-bold tracking-wider uppercase block">
                                Cổng Điều Hành Lịch Trình Tài Xế
                            </span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-2.5 sm:gap-4">
                        {/* Chuông thông báo chuyến sắp khởi hành */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setIsNotifDropdownOpen(!isNotifDropdownOpen)}
                                className="relative p-2.5 rounded-full bg-slate-900 border border-slate-700/80 hover:border-red-500 text-slate-300 hover:text-white transition-all cursor-pointer"
                                title="Chuyến sắp khởi hành"
                            >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                </svg>
                                {nextTrip && (
                                    <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center animate-pulse border-2 border-slate-950">
                                        1
                                    </span>
                                )}
                            </button>

                            {isNotifDropdownOpen && (
                                <div className="absolute right-0 mt-3 w-80 sm:w-96 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl shadow-red-950/60 p-4 z-50">
                                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                                            <h4 className="text-xs sm:text-sm font-bold text-white">Chuyến Sắp Khởi Hành</h4>
                                        </div>
                                        <span className="text-[11px] text-red-400 font-semibold">
                                            {nextTrip ? '1 chuyến' : 'Trống'}
                                        </span>
                                    </div>

                                    <div className="mt-3">
                                        {!nextTrip ? (
                                            <p className="text-xs text-slate-400 text-center py-4">
                                                Hiện chưa có chuyến nào sắp khởi hành.
                                            </p>
                                        ) : (
                                            <div
                                                onClick={() => {
                                                    setIsNotifDropdownOpen(false);
                                                    handleOpenTripDetail(nextTrip.code, nextTrip);
                                                }}
                                                className="p-3 rounded-xl border bg-red-950/40 border-red-800/80 hover:border-red-500 text-left cursor-pointer transition-all space-y-1.5"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-white font-mono">
                                                        {nextTrip.code}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-red-600 text-white">
                                                        {formatMinutesUntilPickup(nextTrip.minutesUntilPickup)}
                                                    </span>
                                                </div>
                                                <p className="text-xs font-semibold text-slate-200 truncate">
                                                    {nextTrip.customerName || 'Khách hàng'}
                                                    {nextTrip.customerPhone ? ` • ${nextTrip.customerPhone}` : ''}
                                                </p>
                                                <p className="text-[11px] text-slate-400 truncate">
                                                    Đón: {nextTrip.pickupAddress}
                                                </p>
                                                <p className="text-[11px] text-red-400 font-semibold pt-1">
                                                    Bấm để xem chi tiết →
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Profile tài xế */}
                        {currentDriver && (
                            <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-800">
                                {currentDriver.avatar ? (
                                    <img
                                        src={currentDriver.avatar}
                                        alt={currentDriver.name}
                                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-red-500/80 shadow-md"
                                    />
                                ) : (
                                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-red-700 text-white font-bold text-xs flex items-center justify-center border-2 border-red-500/80">
                                        {(currentDriver.name || 'TX').slice(0, 2).toUpperCase()}
                                    </div>
                                )}
                                <div className="hidden sm:block text-left">
                                    <p className="text-xs font-bold text-white leading-tight">{currentDriver.name}</p>
                                    <p className="text-[10px] text-slate-400">
                                        {[currentDriver.plateNumber, currentDriver.carModel].filter(Boolean).join(' • ')}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="p-2 text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                                    title="Đăng xuất"
                                >
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                    </svg>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
                {/* PHẦN 1: THẺ CHUYẾN SẮP KHỞI HÀNH (GET /api/v1/driver/my-schedule/next-trip) */}
                {nextTrip && (
                    <section
                        aria-label="Chuyến sắp khởi hành"
                        className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-red-950 via-slate-900 to-amber-950/60 border-2 border-red-600/80 shadow-2xl shadow-red-950/60 p-4 sm:p-6"
                    >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="flex items-start gap-3.5 min-w-0">
                                <div className="w-12 h-12 rounded-2xl bg-red-600 flex items-center justify-center shrink-0 text-white shadow-xl shadow-red-900/80">
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>

                                <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] sm:text-[11px] font-black uppercase tracking-wider shadow-md">
                                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                                            Chuyến sắp khởi hành
                                        </span>
                                        <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-slate-200">
                                            {nextTrip.code}
                                        </span>
                                        <span className="text-xs font-bold text-amber-400">
                                            {formatMinutesUntilPickup(nextTrip.minutesUntilPickup)}
                                        </span>
                                    </div>

                                    <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                                        {nextTrip.customerName || 'Khách hàng'} • {formatIsoDateTime(nextTrip.pickupTime)}
                                    </h3>

                                    <p className="text-xs sm:text-sm text-slate-200 truncate">
                                        <span className="text-emerald-400 font-bold">Đón:</span> {nextTrip.pickupAddress}
                                    </p>
                                    <p className="text-xs sm:text-sm text-slate-300 truncate">
                                        <span className="text-red-400 font-bold">Trả:</span> {nextTrip.dropoffAddress}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                                {nextTrip.customerPhone && (
                                    <a
                                        href={`tel:${nextTrip.customerPhone}`}
                                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-md transition-all flex items-center gap-1.5 no-underline"
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                        </svg>
                                        <span>Gọi khách</span>
                                    </a>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleOpenTripDetail(nextTrip.code, nextTrip)}
                                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs sm:text-sm font-bold border border-slate-700 transition-all cursor-pointer"
                                >
                                    Xem chi tiết
                                </button>
                            </div>
                        </div>
                    </section>
                )}

                {/* THANH ĐIỀU HƯỚNG TAB CHÍNH: LỊCH TRÌNH 15 NGÀY | LỊCH SỬ CHUYẾN */}
                <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-slate-900 border border-slate-800">
                        <button
                            type="button"
                            onClick={() => setActiveSectionTab('SCHEDULE')}
                            className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                                activeSectionTab === 'SCHEDULE'
                                    ? 'bg-red-600 text-white shadow-md shadow-red-950/50'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <span>Lịch trình 15 ngày</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSectionTab('HISTORY')}
                            className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                                activeSectionTab === 'HISTORY'
                                    ? 'bg-red-600 text-white shadow-md shadow-red-950/50'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <span>Lịch sử chuyến</span>
                            {hasLoadedHistory && (
                                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/25">
                                    {historyTotal}
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                {/* PHẦN 2: LỊCH TRÌNH 15 NGÀY TỚI (CHỈ HIỆN KHI Ở TAB LỊCH TRÌNH) */}
                {activeSectionTab === 'SCHEDULE' && (
                <section className="bg-slate-900/90 rounded-2xl border border-slate-800 p-4 sm:p-5 shadow-xl">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                        <div>
                            <h2 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
                                <span>Lịch Trình 15 Ngày Tới</span>
                                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold border border-slate-700">
                                    {total15DaysTrips} chuyến
                                </span>
                            </h2>
                            <p className="text-xs text-slate-400">
                                Bấm vào ngày để xem khung giờ trống và lịch chạy của ngày đó
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setActiveSectionTab('SCHEDULE');
                                setSelectedDateKey(formatDateKey(new Date()));
                            }}
                            className={`self-start sm:self-auto px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                selectedDateKey === formatDateKey(new Date())
                                    ? 'bg-red-600 text-white shadow-md shadow-red-950/50'
                                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                        >
                            Hôm nay
                        </button>
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory touch-pan-x">
                        {next15Days.map((d) => {
                            const isSelected = selectedDateKey === d.dateKey;
                            return (
                                <button
                                    key={d.dateKey}
                                    type="button"
                                    onClick={() => {
                                        setActiveSectionTab('SCHEDULE');
                                        setSelectedDateKey(d.dateKey);
                                    }}
                                    className={`flex-shrink-0 w-[72px] sm:w-20 p-2 sm:p-2.5 rounded-xl border text-center transition-all cursor-pointer snap-start active:scale-95 ${
                                        isSelected
                                            ? 'border-red-500 bg-gradient-to-b from-red-950/90 to-slate-900 text-white shadow-lg shadow-red-950/60 scale-105 ring-1 ring-red-500/50'
                                            : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                                    }`}
                                >
                                    <p className="text-[10px] font-bold uppercase truncate">{d.dayOfWeek}</p>
                                    <p className="text-lg sm:text-xl font-black my-0.5 text-white">{d.dayNumber}</p>
                                    <p className="text-[10px] text-slate-400">Tháng {d.monthNumber}</p>

                                    {d.tripsCount > 0 ? (
                                        <span className="inline-block mt-1 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-red-600 text-white shadow-sm shadow-red-900/60">
                                            {d.tripsCount} xe
                                        </span>
                                    ) : (
                                        <span className="inline-block mt-1 text-[9px] text-slate-600 font-medium">Trống</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Khung giờ còn trống của ngày đang chọn */}
                    {selectedDateKey && (
                        <div className="mt-4 pt-3.5 border-t border-slate-800/80">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                    Khung giờ còn trống:
                                </span>

                                <div className="flex items-center gap-2.5">
                                    <span className="text-[11px] text-slate-400">
                                        {isLoadingSchedule ? 'Đang kiểm tra...' : `${currentAvailableSlots.length} mốc sẵn sàng`}
                                    </span>
                                    {!isLoadingSchedule && currentAvailableSlots.length > 6 && (
                                        <button
                                            type="button"
                                            onClick={() => setShowAllSlotDetails((prev) => !prev)}
                                            className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 bg-emerald-950/60 hover:bg-emerald-900/60 px-2.5 py-1 rounded-lg border border-emerald-800/60 cursor-pointer transition-colors"
                                        >
                                            {showAllSlotDetails ? 'Thu gọn khoảng' : 'Xem từng mốc'}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {isLoadingSchedule ? (
                                <div className="py-2 text-center text-xs text-slate-400">
                                    <span className="inline-block w-3.5 h-3.5 border-2 border-red-500 border-t-transparent rounded-full animate-spin mr-2" />
                                    Đang đồng bộ lịch trình với server...
                                </div>
                            ) : currentAvailableSlots.length > 0 ? (
                                showAllSlotDetails ? (
                                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5 max-h-36 overflow-y-auto pr-1">
                                        {currentAvailableSlots.map((slot, idx) => (
                                            <span
                                                key={idx}
                                                className="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 font-mono text-xs font-semibold text-center"
                                            >
                                                {slot}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap gap-2">
                                        {groupSlotsIntoRanges(currentAvailableSlots).map((rangeLabel, idx) => (
                                            <span
                                                key={idx}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-800/70 text-emerald-300 font-mono text-xs font-bold"
                                            >
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                                                <span>{rangeLabel}</span>
                                            </span>
                                        ))}
                                    </div>
                                )
                            ) : (
                                <p className="text-xs text-slate-500 italic">
                                    Không có mốc giờ trống hoặc đã nhận kín lịch trong ngày này.
                                </p>
                            )}
                        </div>
                    )}
                </section>
                )}

                {/* PHẦN 3: DANH SÁCH CHUYẾN THEO NGÀY HOẶC LỊCH SỬ CHUYẾN */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                        <h3 className="text-base sm:text-lg font-bold text-white">
                            {activeSectionTab === 'SCHEDULE'
                                ? `Chuyến ngày ${selectedDateKey} (${dayTrips.length})`
                                : `Lịch sử chuyến đi${hasLoadedHistory ? ` (${historyTotal})` : ''}`}
                        </h3>
                    </div>

                    {activeSectionTab === 'SCHEDULE' ? (
                        isLoadingSchedule ? (
                            <div className="text-center py-12 rounded-2xl border border-slate-800 bg-slate-900/40 text-xs text-slate-400">
                                Đang tải danh sách chuyến ngày {selectedDateKey}...
                            </div>
                        ) : dayTrips.length === 0 ? (
                            <div className="text-center py-12 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40">
                                <p className="text-sm font-semibold text-slate-300">Không có chuyến đi nào trong ngày này</p>
                                <p className="text-xs text-slate-500 mt-1">
                                    Chọn ngày khác trên dải 15 ngày hoặc chuyển sang tab Lịch sử chuyến
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {dayTrips.map((trip) => {
                                    const badge = getStatusBadge(trip.status, trip.statusDescription);
                                    return (
                                    <div
                                        key={trip.id}
                                        onClick={() => handleOpenTripDetail(trip.code, trip)}
                                        className={`relative rounded-2xl border bg-slate-900/90 p-4 sm:p-5 transition-all duration-200 cursor-pointer group hover:shadow-xl flex flex-col justify-between ${badge.cardClass}`}
                                    >
                                        <div>
                                            {/* Hàng trên: Trạng thái nổi bật + Mã chuyến */}
                                            <div className="flex items-center justify-between gap-2 pb-2.5">
                                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.className}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${badge.dotClass}`} />
                                                    <span>{badge.label}</span>
                                                </span>
                                                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700 font-mono shrink-0">
                                                    {trip.tripCode}
                                                </span>
                                            </div>

                                            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="text-base sm:text-lg font-black text-white group-hover:text-red-400 transition-colors font-mono truncate">
                                                        {trip.timeDisplay || trip.pickupTime}
                                                    </span>
                                                    {trip.travelTime && (
                                                        <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded shrink-0">
                                                            ~{trip.travelTime} phút
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="py-3.5 space-y-2.5">
                                                <div className="flex items-start gap-2.5">
                                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
                                                    <div className="min-w-0">
                                                        <p className="text-[11px] text-slate-400 uppercase font-semibold">Điểm đón</p>
                                                        <p className="text-xs sm:text-sm font-semibold text-slate-200 line-clamp-2">
                                                            {trip.pickupAddress}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex items-start gap-2.5">
                                                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 mt-1 shrink-0" />
                                                    <div className="min-w-0">
                                                        <p className="text-[11px] text-slate-400 uppercase font-semibold">Điểm đến</p>
                                                        <p className="text-xs sm:text-sm font-semibold text-slate-200 line-clamp-2">
                                                            {trip.dropoffAddress}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {(trip.customerName || trip.customerPhone || trip.zaloUrl) && (
                                                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-2 mb-3">
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-bold text-white truncate">
                                                            {trip.customerName || 'Khách hàng'}
                                                        </p>
                                                        {trip.customerPhone && (
                                                            <p className="text-[11px] text-slate-400 font-mono">
                                                                {trip.customerPhone}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        {trip.customerPhone && (
                                                            <a
                                                                href={`tel:${trip.customerPhone}`}
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-colors no-underline"
                                                                title="Gọi khách"
                                                            >
                                                                Gọi
                                                            </a>
                                                        )}
                                                        {trip.zaloUrl && (
                                                            <a
                                                                href={trip.zaloUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] transition-colors no-underline"
                                                                title="Nhắn Zalo cho khách"
                                                            >
                                                                <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                                                                    <path d="M12 2C6.48 2 2 6.03 2 11c0 2.87 1.5 5.43 3.84 7.07V22l3.87-2.13c.73.2 1.5.31 2.29.31 5.52 0 10-4.03 10-9s-4.48-9-10-9zm1 13h-2v-2h2v2zm0-4h-2V7h2v4z" />
                                                                </svg>
                                                                <span>Zalo</span>
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
                                            <span className="font-bold text-amber-400">
                                                {trip.estimatedPrice != null ? formatVND(trip.estimatedPrice) : trip.pickupDate}
                                            </span>
                                            <span className="text-red-400 font-semibold group-hover:underline">
                                                {trip.code ? 'Xem chi tiết →' : 'Thông tin lịch bận'}
                                            </span>
                                        </div>
                                    </div>
                                    );
                                })}
                            </div>
                        )
                    ) : isLoadingHistory ? (
                        <div className="text-center py-12 rounded-2xl border border-slate-800 bg-slate-900/40 text-xs text-slate-400">
                            <span className="inline-block w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin mr-2" />
                            Đang tải lịch sử chuyến đi...
                        </div>
                    ) : historyError ? (
                        <div className="p-6 rounded-2xl bg-red-950/40 border border-red-800/70 text-center space-y-3">
                            <p className="text-xs sm:text-sm text-red-200 font-semibold">{historyError}</p>
                            <button
                                type="button"
                                onClick={() => fetchHistoryTrips(0, false)}
                                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                            >
                                Thử lại
                            </button>
                        </div>
                    ) : historyTrips.length === 0 ? (
                        <div className="text-center py-12 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40">
                            <p className="text-sm font-semibold text-slate-300">Chưa có lịch sử chuyến đi</p>
                            <p className="text-xs text-slate-500 mt-1">
                                Các chuyến đã qua giờ đón, hoàn thành hoặc đã hủy sẽ hiển thị tại đây.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {historyTrips.map((item) => {
                                    const badge = getStatusBadge(item.status, item.statusDescription);
                                    return (
                                        <div
                                            key={item.id || item.code}
                                            onClick={() => handleOpenTripDetail(item.code, item)}
                                            className="rounded-2xl border border-slate-800 hover:border-slate-700 bg-slate-900/90 p-4 sm:p-5 transition-all cursor-pointer group hover:shadow-xl flex flex-col justify-between gap-3"
                                        >
                                            <div className="space-y-3">
                                                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
                                                    <span className="font-mono font-bold text-xs text-red-400 bg-red-950/60 px-2.5 py-0.5 rounded border border-red-800/50">
                                                        {item.code}
                                                    </span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.className}`}>
                                                        {badge.label}
                                                    </span>
                                                </div>

                                                <p className="text-xs text-slate-400 font-mono">
                                                    Giờ đón: <span className="text-slate-200 font-semibold">{formatIsoDateTime(item.pickupTime)}</span>
                                                </p>

                                                <div className="space-y-2 text-xs">
                                                    <p className="text-slate-200 line-clamp-2">
                                                        <span className="text-emerald-400 font-bold">Đón:</span> {item.pickupAddress || '---'}
                                                    </p>
                                                    <p className="text-slate-300 line-clamp-2">
                                                        <span className="text-red-400 font-bold">Trả:</span> {item.dropoffAddress || '---'}
                                                    </p>
                                                </div>

                                                {(item.customerName || item.customerPhone) && (
                                                    <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-white truncate">{item.customerName || 'Khách hàng'}</p>
                                                            {item.customerPhone && (
                                                                <p className="text-[11px] text-slate-400">{item.customerPhone}</p>
                                                            )}
                                                        </div>
                                                        {item.customerPhone && (
                                                            <a
                                                                href={`tel:${item.customerPhone}`}
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shrink-0 no-underline"
                                                            >
                                                                Gọi khách
                                                            </a>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs">
                                                <span className="font-bold text-amber-400">
                                                    {item.estimatedPrice != null ? formatVND(item.estimatedPrice) : '---'}
                                                </span>
                                                <span className="text-red-400 font-semibold group-hover:underline">
                                                    Xem chi tiết →
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Thanh phân trang Lịch sử chuyến */}
                            {(() => {
                                const totalPages = Math.max(1, Math.ceil((historyTotal || historyTrips.length) / 20));
                                const canPrev = historyPage > 0;
                                const canNext = historyHasNext || historyPage + 1 < totalPages;
                                const pageNumbers = Array.from({ length: totalPages }, (_, i) => i).slice(
                                    Math.max(0, historyPage - 2),
                                    Math.min(totalPages, historyPage + 3)
                                );

                                return (
                                    <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                                        <span className="text-slate-400">
                                            Trang <strong className="text-white">{historyPage + 1}</strong> / {totalPages} • Tổng {historyTotal} chuyến
                                        </span>

                                        <div className="flex items-center gap-1.5 flex-wrap justify-center">
                                            <button
                                                type="button"
                                                disabled={!canPrev || isLoadingHistory}
                                                onClick={() => fetchHistoryTrips(historyPage - 1, false)}
                                                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
                                            >
                                                ← Trước
                                            </button>

                                            {pageNumbers.map((pIdx) => (
                                                <button
                                                    key={pIdx}
                                                    type="button"
                                                    disabled={isLoadingHistory}
                                                    onClick={() => fetchHistoryTrips(pIdx, false)}
                                                    className={`min-w-[32px] px-2.5 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                                                        pIdx === historyPage
                                                            ? 'bg-red-600 text-white border-red-500'
                                                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                                                    }`}
                                                >
                                                    {pIdx + 1}
                                                </button>
                                            ))}

                                            <button
                                                type="button"
                                                disabled={!canNext || isLoadingHistory}
                                                onClick={() => fetchHistoryTrips(historyPage + 1, false)}
                                                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
                                            >
                                                Sau →
                                            </button>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    )}
                </section>
            </main>

            {/* MODAL CHI TIẾT CHUYẾN ĐI (GET /api/v1/driver/my-schedule/trips/{code}) */}
            {isDetailModalOpen && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
                    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md" onClick={() => setIsDetailModalOpen(false)} />

                    <div className="relative w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden z-10 max-h-[92dvh] flex flex-col">
                        <div className="px-5 py-4 border-b border-slate-800 bg-gradient-to-r from-slate-900 to-red-950/40 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="px-2.5 py-0.5 rounded text-xs font-black bg-red-600 text-white font-mono">
                                    {detailTrip?.code || detailTrip?.tripCode || '---'}
                                </span>
                                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                                    Chi Tiết Chuyến Đi
                                </h3>
                            </div>

                            <button
                                type="button"
                                onClick={() => setIsDetailModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-5 space-y-4 overflow-y-auto text-xs">
                            {isLoadingDetail ? (
                                <div className="py-10 text-center space-y-2 text-slate-400">
                                    <div className="w-7 h-7 mx-auto rounded-full border-2 border-slate-700 border-t-red-500 animate-spin" />
                                    <p>Đang tải chi tiết chuyến đi...</p>
                                </div>
                            ) : detailError && !detailTrip ? (
                                <div className="p-4 rounded-xl bg-red-950/50 border border-red-800 text-red-200 text-center">
                                    {detailError}
                                </div>
                            ) : detailTrip ? (
                                <>
                                    {detailError && (
                                        <div className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-800 text-amber-200 text-[11px]">
                                            {detailError}
                                        </div>
                                    )}

                                    {/* Trạng thái & Liên kết Messenger */}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        {(() => {
                                            const badge = getStatusBadge(detailTrip.status, detailTrip.statusDescription);
                                            return (
                                                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.className}`}>
                                                    {badge.label}
                                                </span>
                                            );
                                        })()}

                                        {detailTrip.messengerLinked !== undefined && (
                                            <span
                                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                                                    detailTrip.messengerLinked
                                                        ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                                                        : 'bg-slate-800 text-slate-400 border-slate-700'
                                                }`}
                                            >
                                                {detailTrip.messengerLinked ? '✓ Đã liên kết Messenger' : 'Chưa liên kết Messenger'}
                                            </span>
                                        )}
                                    </div>

                                    {/* Thông tin khách hàng */}
                                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <p className="text-[10px] text-slate-400 uppercase font-semibold">Khách hàng</p>
                                                <p className="text-sm font-bold text-white">
                                                    {detailTrip.customerName || '---'}
                                                </p>
                                                {detailTrip.customerPhone && (
                                                    <p className="text-xs text-slate-300 font-mono">{detailTrip.customerPhone}</p>
                                                )}
                                            </div>
                                            {detailTrip.customerPhone && (
                                                <a
                                                    href={`tel:${detailTrip.customerPhone}`}
                                                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs no-underline shrink-0"
                                                >
                                                    Gọi khách
                                                </a>
                                            )}
                                        </div>
                                        {detailTrip.note && (
                                            <p className="text-slate-300 pt-2 border-t border-slate-800/80 italic">
                                                Ghi chú: {detailTrip.note}
                                            </p>
                                        )}
                                    </div>

                                    {/* Hành trình */}
                                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                                        <div>
                                            <span className="text-[10px] text-emerald-400 uppercase font-bold block">Điểm đón</span>
                                            <span className="text-slate-100 font-medium">{detailTrip.pickupAddress || '---'}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-red-400 uppercase font-bold block">Điểm đến</span>
                                            <span className="text-slate-100 font-medium">{detailTrip.dropoffAddress || '---'}</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80">
                                            <div>
                                                <span className="text-[10px] text-slate-400 block">Quãng đường</span>
                                                <span className="font-bold text-white">
                                                    {detailTrip.distanceKm != null ? `${detailTrip.distanceKm} km` : '---'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] text-slate-400 block">Hình thức</span>
                                                <span className="font-bold text-white">
                                                    {detailTrip.isRoundTrip ? '2 chiều' : '1 chiều'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] text-slate-400 block">Thời gian chờ</span>
                                                <span className="font-bold text-white">
                                                    {detailTrip.waitHours ? `${detailTrip.waitHours} giờ` : '0'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Thời gian */}
                                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-2 gap-2.5">
                                        <div>
                                            <span className="text-[10px] text-slate-400 block">Giờ đón</span>
                                            <span className="font-semibold text-slate-100 font-mono">
                                                {formatIsoDateTime(detailTrip.pickupTime)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block">Bận đến</span>
                                            <span className="font-semibold text-slate-100 font-mono">
                                                {formatIsoDateTime(detailTrip.busyUntil)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block">Ngày đặt</span>
                                            <span className="text-slate-300 font-mono">
                                                {formatIsoDateTime(detailTrip.createdAt)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-slate-400 block">Cập nhật</span>
                                            <span className="text-slate-300 font-mono">
                                                {formatIsoDateTime(detailTrip.updatedAt)}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Cước phí */}
                                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-slate-400">Cước phí dự kiến</span>
                                            <span className="text-base font-black text-amber-400">
                                                {formatVND(detailTrip.estimatedPrice)}
                                            </span>
                                        </div>
                                        {detailTrip.discountCode && (
                                            <div className="flex items-center justify-between text-emerald-400">
                                                <span>Mã giảm giá ({detailTrip.discountCode})</span>
                                                <span className="font-bold">
                                                    -{formatVND(detailTrip.discountAmount || 0)}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {detailTrip.code && (
                                        <div className="pt-1 flex justify-end">
                                            <button
                                                type="button"
                                                onClick={() => handleOpenEditModal(detailTrip)}
                                                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                                            >
                                                Sửa chuyến đi này
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : null}
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL SỬA CHUYẾN ĐI (Trạng thái, Giá tiền, Giờ đón, Thời gian bận) */}
            {isEditModalOpen && editingTrip && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
                    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md" onClick={() => setIsEditModalOpen(false)} />

                    <div className="relative w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden z-10 max-h-[92dvh] flex flex-col">
                        <div className="px-5 py-4 border-b border-slate-800 bg-gradient-to-r from-slate-900 to-red-950/40 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="px-2.5 py-0.5 rounded text-xs font-black bg-red-600 text-white font-mono">
                                    {editingTrip.code}
                                </span>
                                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                                    Cập Nhật Chuyến Đi
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsEditModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveTripChanges} className="p-5 space-y-4 overflow-y-auto text-xs">
                            {editError && (
                                <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-200 font-semibold">
                                    {editError}
                                </div>
                            )}

                            {/* Trạng thái chuyến */}
                            <div>
                                <label className="block font-bold text-slate-200 mb-1.5">
                                    Trạng thái chuyến <span className="text-red-400">*</span>
                                </label>
                                <select
                                    value={editStatus}
                                    onChange={(e) => setEditStatus(e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-red-500"
                                >
                                    <option value="PENDING">Chờ xác nhận (PENDING)</option>
                                    <option value="CONFIRMED">Đã xác nhận (CONFIRMED)</option>
                                    <option value="ARRIVING">Đang đến đón (ARRIVING)</option>
                                    <option value="COMPLETED">Hoàn tất (COMPLETED)</option>
                                    <option value="CANCELLED">Đã hủy (CANCELLED)</option>
                                </select>
                            </div>

                            {/* Giá tiền */}
                            <div>
                                <label className="block font-bold text-slate-200 mb-1.5">
                                    Giá cước (VNĐ)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min="0"
                                        step="10000"
                                        value={editPrice}
                                        onChange={(e) => setEditPrice(e.target.value)}
                                        placeholder="VD: 250000"
                                        className="w-full px-3.5 py-2.5 pr-12 rounded-xl bg-slate-950 border border-slate-700 text-amber-400 font-bold text-sm focus:outline-none focus:border-amber-500"
                                    />
                                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 font-bold">
                                        VNĐ
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                                    {[250000, 500000, 900000, 1200000].map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => setEditPrice(String(preset))}
                                            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold cursor-pointer"
                                        >
                                            {formatVND(preset)}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Ngày & Giờ đón */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-slate-200 mb-1.5">
                                        Ngày đón <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="date"
                                        value={editPickupDate}
                                        onChange={(e) => setEditPickupDate(e.target.value)}
                                        style={{ colorScheme: 'dark' }}
                                        required
                                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:border-red-500 [color-scheme:dark]"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-200 mb-1.5">
                                        Giờ đón <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="time"
                                        value={editPickupTime}
                                        onChange={(e) => setEditPickupTime(e.target.value)}
                                        style={{ colorScheme: 'dark' }}
                                        required
                                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono focus:outline-none focus:border-red-500 [color-scheme:dark]"
                                    />
                                </div>
                            </div>

                            {/* Thời gian bận đến */}
                            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <label className="font-bold text-slate-200">
                                        Thời gian bận đến
                                    </label>
                                    <div className="flex items-center gap-1 flex-wrap">
                                        {[
                                            { label: '+30p', mins: 30 },
                                            { label: '+1h', mins: 60 },
                                            { label: '+2h', mins: 120 },
                                            { label: '+3h', mins: 180 },
                                        ].map((d) => (
                                            <button
                                                key={d.mins}
                                                type="button"
                                                onClick={() => applyBusyDurationFromPickup(d.mins)}
                                                className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[10px] font-bold cursor-pointer"
                                            >
                                                {d.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <input
                                        type="date"
                                        value={editBusyDate}
                                        onChange={(e) => setEditBusyDate(e.target.value)}
                                        style={{ colorScheme: 'dark' }}
                                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-red-500 [color-scheme:dark]"
                                    />
                                    <input
                                        type="time"
                                        value={editBusyTime}
                                        onChange={(e) => setEditBusyTime(e.target.value)}
                                        style={{ colorScheme: 'dark' }}
                                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-mono focus:outline-none focus:border-red-500 [color-scheme:dark]"
                                    />
                                </div>
                            </div>

                            {/* Ghi chú */}
                            <div>
                                <label className="block font-bold text-slate-200 mb-1.5">
                                    Ghi chú
                                </label>
                                <textarea
                                    rows={2}
                                    value={editNote}
                                    onChange={(e) => setEditNote(e.target.value)}
                                    placeholder="Ghi chú thêm về chuyến đi..."
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSavingTrip}
                                    className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer disabled:opacity-50"
                                >
                                    {isSavingTrip ? 'Đang lưu...' : 'Lưu thay đổi'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal xác thực tài xế */}
            <DriverAuthModal
                isOpen={isAuthModalOpen}
                onClose={() => setIsAuthModalOpen(false)}
                onLoginSuccess={(driver) => {
                    setCurrentDriver(driver);
                    loadDriverData();
                }}
            />
        </div>
    );
}
