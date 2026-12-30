import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminService } from '../services/adminService';
import { formatReviewedAt as formatDateTime } from '../services/review.service';
import DriverReviewsModal from '../components/DriverReviewsModal';

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const formatVND = (value) => value != null && Number.isFinite(Number(value)) ? currency.format(Number(value)) : '—';
const bannerStatuses = { ACTIVE: 'Hoạt động', INACTIVE: 'Tạm ngưng', SCHEDULED: 'Đã lên lịch' };
const driverStatuses = { PENDING: 'Chờ duyệt', REJECTED: 'Đã từ chối' };
const tripStatuses = { PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', ARRIVING: 'Đang tới điểm đón',
    IN_TRIP: 'Đang thực hiện', COMPLETED: 'Đã hoàn thành', CANCELLED: 'Đã hủy' };
const localDateTime = (value) => value ? (value.length === 16 ? value + ':00' : value) : null;

function updateRecord(setItems, record, sortByOrder = false) {
    setItems((items) => {
        const updated = items.some((item) => item.id === record.id)
            ? items.map((item) => item.id === record.id ? record : item)
            : [record, ...items];
        return sortByOrder ? updated.sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id) : updated;
    });
}

function AdminFields({ form, onChange, fields }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fields.map(({ name, label, type = 'text', ...inputProps }) => (
                <label key={name} className={type === 'checkbox' ? 'flex items-center gap-2 text-slate-300' : 'block space-y-1 text-slate-300'}>
                    {type !== 'checkbox' && <span className="block">{label}</span>}
                    <input
                        {...inputProps}
                        type={type}
                        {...(type === 'checkbox' ? { checked: Boolean(form[name]) } : { value: form[name] ?? '' })}
                        onChange={(event) => {
                            const { checked, value, valueAsNumber } = event.target;
                            onChange({ ...form, [name]: type === 'checkbox' ? checked : type === 'number' && value !== '' ? valueAsNumber : value });
                        }}
                        className={type === 'checkbox' ? 'accent-red-600' : 'w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white focus:border-red-500 focus:outline-none'}
                    />
                    {type === 'checkbox' && label}
                </label>
            ))}
        </div>
    );
}

export default function AdminDashboardPage() {
    const navigate = useNavigate();
    // Tab đang chọn
    const [activeTab, setActiveTab] = useState('DRIVERS'); // DRIVERS | PROMOTIONS | DISCOUNTS | BANNERS | BOOKINGS

    // State Dữ liệu
    const [drivers, setDrivers] = useState([]);
    const [promotions, setPromotions] = useState([]);
    const [discounts, setDiscounts] = useState([]);
    const [banners, setBanners] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [toast, setToast] = useState(null);
    const [loadError, setLoadError] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const saving = useRef(false);

    // State Modal Thêm / Sửa Tài Xế & Xem đánh giá
    const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);
    const [editingDriver, setEditingDriver] = useState(null);
    const [reviewingDriver, setReviewingDriver] = useState(null);
    const [driverAvatarFile, setDriverAvatarFile] = useState(null);
    const [driverAvatarPreview, setDriverAvatarPreview] = useState('');
    const [isUploadingDriverAvatar, setIsUploadingDriverAvatar] = useState(false);
    const [driverForm, setDriverForm] = useState({
        fullName: '',
        phone: '',
        licensePlate: '',
        vehicleModel: 'VinFast Limo Green (VF e34)',
        vehicleColor: '🔴 Đỏ Crimson',
        seatCount: 5,
        experienceYears: 5,
        avatarUrl: '',
        telegramChatId: '',
        password: '',
        isActive: true,
    });

    // State Modal Từ chối Tài xế
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [rejectingDriverId, setRejectingDriverId] = useState(null);
    const [rejectReason, setRejectReason] = useState('');

    // State Modal Thêm / Sửa Gói Cước
    const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
    const [editingPromo, setEditingPromo] = useState(null);
    const [promoForm, setPromoForm] = useState({
        title: '',
        slug: '',
        badgeText: 'HOT DEAL',
        description: '',
        dropoffAddress: '',
        travelTime: 120,
        price: 900000,
        priceUnit: '/ Trọn gói 1 chiều',
        extraKmPrice: 10000,
        extraKmNote: '10.000 đ/km cự ly phát sinh',
        waitingFeeNote: 'Miễn phí chờ 30 phút',
        featuresText: 'Bao trọn vé cầu đường cao tốc\nNước suối và khăn lạnh miễn phí',
        buttonText: 'Đặt chuyến ngay',
        displayOrder: 1,
        isFeatured: true,
        isActive: true,
    });

    // State Modal Thêm / Sửa Mã Giảm Giá
    const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
    const [editingDiscount, setEditingDiscount] = useState(null);
    const [discountForm, setDiscountForm] = useState({
        code: '',
        title: '',
        description: '',
        discountType: 'FIXED_AMOUNT',
        discountValue: 50000,
        minTripPrice: 300000,
        usageLimit: '',
        maxDiscountAmount: '',
        startAt: '',
        endAt: '',
        isActive: true,
    });

    // State Modal Thêm / Sửa Banner
    const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
    const [editingBanner, setEditingBanner] = useState(null);
    const [bannerImageFile, setBannerImageFile] = useState(null);
    const [bannerImagePreview, setBannerImagePreview] = useState('');
    const [isUploadingBannerImage, setIsUploadingBannerImage] = useState(false);
    const [bannerForm, setBannerForm] = useState({
        title: '',
        tagline: '',
        badge: 'HOT DEAL',
        image: '',
        alt: '',
        actionText: 'Đặt xe ngay',
        actionUrl: '/#booking-trip-info',
        displayOrder: 1,
        status: 'ACTIVE',
        isGraphicBanner: true,
        startAt: '',
        endAt: '',
    });

    // State Tra cứu đơn hàng
    const [lookupPhone, setLookupPhone] = useState('');
    const [lookupResults, setLookupResults] = useState([]);
    const [isLookingUp, setIsLookingUp] = useState(false);

    // Filter Tài xế
    const [driverFilter, setDriverFilter] = useState('ALL'); // ALL | ACTIVE | INACTIVE | PENDING | REJECTED

    const showToast = (message, error = false) => setToast({ message, error });
    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 5500);
        return () => clearTimeout(timer);
    }, [toast]);

    const runMutation = async (operation) => {
        if (saving.current) return;
        saving.current = true;
        setIsSaving(true);
        try {
            await operation();
        } catch (error) {
            showToast(error.message || 'Không thể hoàn tất thao tác.', true);
        } finally {
            saving.current = false;
            setIsSaving(false);
        }
    };

    const loadAllData = async () => {
        setIsLoading(true);
        setLoadError('');
        const lists = [
            [adminService.getDrivers(), setDrivers, 'tài xế'],
            [adminService.getPromotionTrips(), setPromotions, 'gói cước'],
            [adminService.getDiscounts(), setDiscounts, 'voucher'],
            [adminService.getBanners(), setBanners, 'banner'],
        ];
        const results = await Promise.allSettled(lists.map(([request]) => request));
        const errors = [];
        results.forEach((result, index) => {
            const [, setItems, label] = lists[index];
            if (result.status === 'fulfilled') setItems(result.value);
            else errors.push(`${label} (${result.reason?.message || 'lỗi tải dữ liệu'})`);
        });
        if (errors.length) setLoadError(`Không tải được ${errors.join(', ')}.`);
        setIsLoading(false);
    };

    useEffect(() => {
        if (!adminService.getAdminToken()) {
            navigate('/admin/login', {
                replace: true,
                state: {
                    message: 'Bạn chưa đăng nhập. Vui lòng đăng nhập tài khoản Quản trị viên để truy cập trang Admin.',
                    from: '/admin',
                },
            });
            return;
        }
        loadAllData();
    }, []);

    const handleAdminLogout = () => runMutation(async () => {
        await adminService.logoutAdmin();
        navigate('/admin/login', {
            replace: true,
            state: { message: 'Bạn đã đăng xuất khỏi trang Quản trị viên.' },
        });
    });

    const deleteRecord = (id, label, request, setItems) => {
        if (!window.confirm(`Bạn có chắc muốn xóa ${label}?`)) return;
        return runMutation(async () => {
            await request(id);
            setItems((items) => items.filter((item) => item.id !== id));
            showToast(`Đã xóa ${label}`);
        });
    };

    // ==========================================
    // HANDLERS TÀI XẾ
    // ==========================================
    const handleOpenDriverModal = (item = null) => runMutation(async () => {
        const driver = item ? await adminService.getDriverById(item.id) : null;
        setDriverAvatarFile(null);
        if (driver) {
            setEditingDriver(driver);
            setDriverAvatarPreview(driver.avatarUrl || '');
            setDriverForm({
                fullName: driver.fullName || '',
                phone: driver.phone || '',
                licensePlate: driver.licensePlate || '',
                vehicleModel: driver.vehicleModel ?? '',
                vehicleColor: driver.vehicleColor || '🔴 Đỏ Crimson (Đỏ đô ánh kim)',
                seatCount: driver.seatCount ?? '',
                experienceYears: driver.experienceYears ?? '',
                avatarUrl: driver.avatarUrl || '',
                telegramChatId: driver.telegramChatId || '',
                password: '',
                isActive: Boolean(driver.isActive),
            });
        } else {
            setEditingDriver(null);
            setDriverAvatarPreview('');
            setDriverForm({
                fullName: '',
                phone: '',
                licensePlate: '',
                vehicleModel: 'VinFast Limo Green (VF e34)',
                vehicleColor: '🔴 Đỏ Crimson (Đỏ đô ánh kim)',
                seatCount: 5,
                experienceYears: 5,
                avatarUrl: '',
                telegramChatId: '',
                password: '',
                isActive: true,
            });
        }
        setIsDriverModalOpen(true);
    });

    const handleDriverAvatarChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            setDriverAvatarFile(file);
            setDriverAvatarPreview(URL.createObjectURL(file));
        }
    };

    const handleSaveDriver = (event) => {
        event.preventDefault();
        return runMutation(async () => {
            let avatarUrl = driverForm.avatarUrl;
            if (driverAvatarFile) {
                setIsUploadingDriverAvatar(true);
                try {
                    avatarUrl = (await adminService.uploadImage(driverAvatarFile, 'drivers')).url;
                    setDriverForm((form) => ({ ...form, avatarUrl }));
                    setDriverAvatarFile(null);
                } finally {
                    setIsUploadingDriverAvatar(false);
                }
            }
            const payload = { ...driverForm, avatarUrl, seatCount: driverForm.seatCount || null,
                experienceYears: driverForm.experienceYears === '' ? null : Number(driverForm.experienceYears) };
            const saved = editingDriver
                ? await adminService.updateDriver(editingDriver.id, payload)
                : await adminService.createDriver(payload);
            updateRecord(setDrivers, saved);
            setIsDriverModalOpen(false);
            showToast(`Đã lưu tài xế ${saved.fullName}`);
        });
    };

    const handleDeleteDriver = (id, name) => deleteRecord(id, `tài xế "${name}"`, adminService.deleteDriver, setDrivers);

    const handleToggleDriverStatus = (id, name, currentActive) => runMutation(async () => {
        const saved = await adminService.toggleDriverActive(id, !currentActive);
        updateRecord(setDrivers, saved);
        showToast(currentActive ? `Đã tạm ngưng ${name}` : `Đã kích hoạt ${name}`);
    });

    const handleApproveDriver = (id) => runMutation(async () => {
        const saved = await adminService.approveDriver(id);
        updateRecord(setDrivers, saved);
        showToast(`Đã duyệt tài xế ${saved.fullName}`);
    });

    const handleOpenRejectModal = (id) => {
        setRejectingDriverId(id);
        setRejectReason('');
        setIsRejectModalOpen(true);
    };

    const handleConfirmReject = () => runMutation(async () => {
        const reason = rejectReason.trim();
        if (!reason) throw new Error('Vui lòng nhập lý do từ chối.');
        const saved = await adminService.rejectDriver(rejectingDriverId, reason);
        updateRecord(setDrivers, saved);
        setIsRejectModalOpen(false);
        showToast(`Đã từ chối tài xế ${saved.fullName}`);
    });

    // ==========================================
    // HANDLERS GÓI CƯỚC
    // ==========================================
    const handleOpenPromoModal = (item = null) => {
        if (item) {
            setEditingPromo(item);
            setPromoForm({
                title: item.title || '',
                slug: item.slug || '',
                badgeText: item.badgeText ?? '',
                description: item.description || '',
                dropoffAddress: item.dropoffAddress || '',
                travelTime: item.travelTime ?? 0,
                price: item.price ?? 0,
                priceUnit: item.priceUnit ?? '',
                extraKmPrice: item.extraKmPrice ?? 0,
                extraKmNote: item.extraKmNote ?? '',
                waitingFeeNote: item.waitingFeeNote ?? '',
                featuresText: Array.isArray(item.features) ? item.features.join('\n') : '',
                buttonText: item.buttonText ?? '',
                displayOrder: item.displayOrder ?? 0,
                isFeatured: item.isFeatured !== undefined ? item.isFeatured : true,
                isActive: item.isActive !== undefined ? item.isActive : true,
            });
        } else {
            setEditingPromo(null);
            setPromoForm({
                title: '',
                slug: '',
                badgeText: 'HOT DEAL',
                description: '',
                dropoffAddress: '',
                travelTime: 120,
                price: 900000,
                priceUnit: '/ Trọn gói 1 chiều',
                extraKmPrice: 10000,
                extraKmNote: '10.000 đ/km cự ly phát sinh',
                waitingFeeNote: 'Miễn phí chờ 30 phút',
                featuresText: 'Bao trọn vé cầu đường cao tốc\nNước suối và khăn lạnh miễn phí\nĐón trả tận nhà êm ái',
                buttonText: 'Đặt chuyến ngay',
                displayOrder: promotions.length + 1,
                isFeatured: true,
                isActive: true,
            });
        }
        setIsPromoModalOpen(true);
    };

    const handleSavePromo = (event) => {
        event.preventDefault();
        return runMutation(async () => {
            const { featuresText, ...fields } = promoForm;
            const payload = {
                ...fields,
                features: featuresText.split('\n').map((value) => value.trim()).filter(Boolean),
            };
            const saved = editingPromo
                ? await adminService.updatePromotionTrip(editingPromo.id, payload)
                : await adminService.createPromotionTrip(payload);
            updateRecord(setPromotions, saved, true);
            setIsPromoModalOpen(false);
            showToast(`Đã lưu gói cước "${saved.title}"`);
        });
    };

    const handleDeletePromo = (id, title) => deleteRecord(id, `gói cước "${title}"`, adminService.deletePromotionTrip, setPromotions);

    // ==========================================
    // HANDLERS MÃ GIẢM GIÁ
    // ==========================================
    const handleOpenDiscountModal = (item = null) => {
        if (item) {
            setEditingDiscount(item);
            setDiscountForm({
                code: item.code || '',
                title: item.title || '',
                description: item.description || '',
                discountType: item.discountType || 'FIXED_AMOUNT',
                discountValue: item.discountValue ?? 0,
                minTripPrice: item.minTripPrice ?? 0,
                usageLimit: item.usageLimit ?? '',
                maxDiscountAmount: item.maxDiscountAmount ?? '',
                startAt: item.startAt ?? '',
                endAt: item.endAt ?? '',
                isActive: item.isActive !== undefined ? item.isActive : true,
            });
        } else {
            setEditingDiscount(null);
            setDiscountForm({
                code: '',
                title: '',
                description: '',
                discountType: 'FIXED_AMOUNT',
                discountValue: 50000,
                minTripPrice: 300000,
                usageLimit: '',
                maxDiscountAmount: '',
                startAt: '',
                endAt: '',
                isActive: true,
            });
        }
        setIsDiscountModalOpen(true);
    };

    const handleSaveDiscount = (event) => {
        event.preventDefault();
        return runMutation(async () => {
            const payload = {
                ...discountForm,
                code: discountForm.code.toUpperCase().trim(),
                usageLimit: discountForm.usageLimit === '' ? null : Number(discountForm.usageLimit),
                maxDiscountAmount: discountForm.maxDiscountAmount === '' ? null : Number(discountForm.maxDiscountAmount),
                startAt: localDateTime(discountForm.startAt),
                endAt: localDateTime(discountForm.endAt),
            };
            if (payload.startAt && payload.endAt && payload.startAt > payload.endAt) {
                throw new Error('Ngày hết hạn phải từ ngày bắt đầu trở đi.');
            }
            const saved = editingDiscount
                ? await adminService.updateDiscount(editingDiscount.id, payload)
                : await adminService.createDiscount(payload);
            updateRecord(setDiscounts, saved);
            setIsDiscountModalOpen(false);
            showToast(`Đã lưu voucher ${saved.code}`);
        });
    };

    const handleDeleteDiscount = (id, code) => deleteRecord(id, `voucher ${code}`, adminService.deleteDiscount, setDiscounts);

    // ==========================================
    // HANDLERS BANNERS
    // ==========================================
    const handleOpenBannerModal = (item = null) => {
        setBannerImageFile(null);
        if (item) {
            setEditingBanner(item);
            setBannerImagePreview(item.image || '');
            setBannerForm({
                title: item.title || '',
                tagline: item.tagline || '',
                badge: item.badge ?? '',
                image: item.image || '',
                alt: item.alt || '',
                actionText: item.actionText ?? '',
                actionUrl: item.actionUrl ?? '',
                displayOrder: item.displayOrder ?? 0,
                status: item.status || 'ACTIVE',
                isGraphicBanner: item.isGraphicBanner !== undefined ? item.isGraphicBanner : true,
                startAt: item.startAt ?? '',
                endAt: item.endAt ?? '',
            });
        } else {
            setEditingBanner(null);
            setBannerImagePreview('');
            setBannerForm({
                title: '',
                tagline: '',
                badge: 'HOT DEAL 900K',
                image: '',
                alt: '',
                actionText: 'Đặt xe ngay',
                actionUrl: '/#booking-trip-info',
                displayOrder: banners.length + 1,
                status: 'ACTIVE',
                isGraphicBanner: true,
                startAt: '',
                endAt: '',
            });
        }
        setIsBannerModalOpen(true);
    };

    const handleBannerImageChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            setBannerImageFile(file);
            setBannerImagePreview(URL.createObjectURL(file));
        }
    };

    const handleSaveBanner = (event) => {
        event.preventDefault();
        return runMutation(async () => {
            const startAt = localDateTime(bannerForm.startAt);
            const endAt = localDateTime(bannerForm.endAt);
            if (startAt && endAt && startAt > endAt) throw new Error('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
            let image = bannerForm.image.trim();
            if (bannerImageFile) {
                setIsUploadingBannerImage(true);
                try {
                    image = (await adminService.uploadImage(bannerImageFile, 'banners')).url;
                    setBannerForm((form) => ({ ...form, image }));
                    setBannerImageFile(null);
                } finally {
                    setIsUploadingBannerImage(false);
                }
            }
            if (!image) throw new Error('Vui lòng chọn ảnh hoặc nhập đường dẫn ảnh banner.');
            const payload = { ...bannerForm, image, startAt, endAt };
            const saved = editingBanner
                ? await adminService.updateBanner(editingBanner.id, payload)
                : await adminService.createBanner(payload);
            updateRecord(setBanners, saved, true);
            setIsBannerModalOpen(false);
            showToast(`Đã lưu banner "${saved.title}"`);
        });
    };

    const handleDeleteBanner = (id, title) => deleteRecord(id, `banner "${title}"`, adminService.deleteBanner, setBanners);

    // ==========================================
    // HANDLERS TRA CỨU ĐƠN
    // ==========================================
    const handleLookup = async (e) => {
        e.preventDefault();
        setIsLookingUp(true);
        setLookupResults([]);
        try {
            const list = await adminService.lookupBookingsByPhone(lookupPhone);
            setLookupResults(list);
            if (list.length === 0) {
                showToast(`Không tìm thấy đơn nào của SĐT ${lookupPhone}`);
            }
        } catch (error) {
            showToast(error.message || 'Không thể tra cứu chuyến xe.', true);
        } finally {
            setIsLookingUp(false);
        }
    };

    // Lọc danh sách tài xế theo tab filter
    const filteredDrivers = drivers.filter((d) => {
        if (driverFilter === 'ACTIVE') return d.approvalStatus === 'APPROVED' && d.isActive;
        if (driverFilter === 'INACTIVE') return d.approvalStatus === 'APPROVED' && !d.isActive;
        if (driverFilter === 'PENDING' || driverFilter === 'REJECTED') return d.approvalStatus === driverFilter;
        return true;
    });
    const pendingCount = drivers.filter((d) => d.approvalStatus === 'PENDING').length;

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-red-500 selection:text-white">
            {/* TOAST THÔNG BÁO */}
            {toast && (
                <div role={toast.error ? 'alert' : 'status'} className={`fixed top-5 right-5 z-[60] max-w-[calc(100vw-2.5rem)] px-4 py-3 rounded-xl text-white text-sm shadow-lg ${toast.error ? 'bg-red-800' : 'bg-emerald-800'}`}>
                    {toast.message}
                </div>
            )}
            {/* TOAST THÔNG BÁO */}
            {/* HEADER ADMIN */}
            <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 shadow-xl">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 via-rose-600 to-red-700 flex items-center justify-center text-white font-black text-lg shadow-lg shadow-red-950/60">
                            TA
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                                    Trung Anh Car Admin
                                </h1>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-800">
                                    Control Panel
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-400 hidden sm:block">
                                Quản trị toàn bộ dữ liệu CRUD hệ thống theo chuẩn Postman
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            to="/driver/schedule"
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-all border border-slate-700 flex items-center gap-1.5"
                        >
                            <span>Cổng Tài Xế</span>
                            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                        </Link>
                        <Link
                            to="/"
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all border border-slate-700"
                        >
                            Trang Chủ
                        </Link>
                        <button
                            type="button"
                            onClick={handleAdminLogout}
                            disabled={isSaving}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-all shadow-md shadow-red-950/60 cursor-pointer"
                            title="Đăng xuất tài khoản Quản trị"
                        >
                            Đăng xuất
                        </button>
                    </div>
                </div>
            </header>

            {/* MAIN CONTENT CONTAINER */}
            <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 flex-1 w-full space-y-6">
                {isLoading && <p role="status" className="text-sm text-slate-300">Đang tải dữ liệu quản trị…</p>}
                {loadError && (
                    <div role="alert" className="rounded-xl border border-red-800 p-3 text-sm text-red-200">
                        {loadError}{' '}
                        <button type="button" onClick={loadAllData} disabled={isLoading} className="underline">Thử lại</button>
                    </div>
                )}
                {/* 1. TOP STATS CARDS */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    <div
                        onClick={() => setActiveTab('DRIVERS')}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                            activeTab === 'DRIVERS'
                                ? 'bg-gradient-to-br from-red-950/50 via-slate-900 to-slate-900 border-red-500 shadow-xl shadow-red-950/40 ring-1 ring-red-500/50'
                                : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-slate-400">Tài xế</span>
                            <span className="text-lg">🚗</span>
                        </div>
                        <p className="text-2xl font-black text-white">{drivers.length}</p>
                        {pendingCount > 0 ? (
                            <span className="inline-block mt-1 text-[10px] font-bold text-rose-400 bg-rose-950/80 px-2 py-0.5 rounded-full border border-rose-800/80 animate-pulse">
                                {pendingCount} tài xế chờ duyệt
                            </span>
                        ) : (
                            <span className="text-[11px] text-slate-500 block mt-1">Đã kiểm duyệt đầy đủ</span>
                        )}
                    </div>

                    <div
                        onClick={() => setActiveTab('PROMOTIONS')}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                            activeTab === 'PROMOTIONS'
                                ? 'bg-gradient-to-br from-red-950/50 via-slate-900 to-slate-900 border-red-500 shadow-xl shadow-red-950/40 ring-1 ring-red-500/50'
                                : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-slate-400">Gói cố định</span>
                            <span className="text-lg">🏷️</span>
                        </div>
                        <p className="text-2xl font-black text-white">{promotions.length}</p>
                        <span className="text-[11px] text-slate-500 block mt-1">Tuyến Nội Bài, Hạ Long...</span>
                    </div>

                    <div
                        onClick={() => setActiveTab('DISCOUNTS')}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                            activeTab === 'DISCOUNTS'
                                ? 'bg-gradient-to-br from-red-950/50 via-slate-900 to-slate-900 border-red-500 shadow-xl shadow-red-950/40 ring-1 ring-red-500/50'
                                : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-slate-400">Mã giảm giá</span>
                            <span className="text-lg">🎟️</span>
                        </div>
                        <p className="text-2xl font-black text-white">{discounts.length}</p>
                        <span className="text-[11px] text-slate-500 block mt-1">Voucher 50K, 100K...</span>
                    </div>

                    <div
                        onClick={() => setActiveTab('BANNERS')}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                            activeTab === 'BANNERS'
                                ? 'bg-gradient-to-br from-red-950/50 via-slate-900 to-slate-900 border-red-500 shadow-xl shadow-red-950/40 ring-1 ring-red-500/50'
                                : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-slate-400">Banners</span>
                            <span className="text-lg">🖼️</span>
                        </div>
                        <p className="text-2xl font-black text-white">{banners.length}</p>
                        <span className="text-[11px] text-slate-500 block mt-1">Chiến dịch hiển thị trang chủ</span>
                    </div>
                </div>

                {/* 2. TABS NAVIGATOR (TOUCH-FRIENDLY SCROLL TRÊN MOBILE) */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none border-b border-slate-800">
                    <button
                        type="button"
                        onClick={() => setActiveTab('DRIVERS')}
                        className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shrink-0 border-b-2 ${
                            activeTab === 'DRIVERS'
                                ? 'border-red-500 text-white bg-slate-900'
                                : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                    >
                        <span>🚗 Quản lý Tài xế</span>
                        {pendingCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-red-600 text-white font-black animate-pulse">
                                {pendingCount}
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('PROMOTIONS')}
                        className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shrink-0 border-b-2 ${
                            activeTab === 'PROMOTIONS'
                                ? 'border-red-500 text-white bg-slate-900'
                                : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                    >
                        <span>🏷️ Gói cước Chuyến cố định</span>
                        <span className="text-[11px] text-slate-500">({promotions.length})</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('DISCOUNTS')}
                        className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shrink-0 border-b-2 ${
                            activeTab === 'DISCOUNTS'
                                ? 'border-red-500 text-white bg-slate-900'
                                : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                    >
                        <span>🎟️ Mã giảm giá (Vouchers)</span>
                        <span className="text-[11px] text-slate-500">({discounts.length})</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('BANNERS')}
                        className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shrink-0 border-b-2 ${
                            activeTab === 'BANNERS'
                                ? 'border-red-500 text-white bg-slate-900'
                                : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                    >
                        <span>🖼️ Banners quảng cáo</span>
                        <span className="text-[11px] text-slate-500">({banners.length})</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('BOOKINGS')}
                        className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shrink-0 border-b-2 ${
                            activeTab === 'BOOKINGS'
                                ? 'border-red-500 text-white bg-slate-900'
                                : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                    >
                        <span>🔍 Tra cứu Đơn đặt xe</span>
                    </button>
                </div>

                {/* 3. NỘI DUNG TỪNG TAB */}

                {/* TAB 1: DRIVERS */}
                {activeTab === 'DRIVERS' && (
                    <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setDriverFilter('ALL')}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                        driverFilter === 'ALL'
                                            ? 'bg-red-600 text-white'
                                            : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                    }`}
                                >
                                    Tất cả ({drivers.length})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDriverFilter('ACTIVE')}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                        driverFilter === 'ACTIVE'
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                    }`}
                                >
                                    <span>Đang hoạt động</span>
                                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-950 text-emerald-300 font-extrabold border border-emerald-700">
                                        {drivers.filter((d) => d.approvalStatus === 'APPROVED' && d.isActive).length}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDriverFilter('INACTIVE')}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                        driverFilter === 'INACTIVE'
                                            ? 'bg-amber-600 text-white'
                                            : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                    }`}
                                >
                                    <span>Tạm ngưng</span>
                                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-950 text-amber-300 font-extrabold border border-amber-700">
                                        {drivers.filter((d) => d.approvalStatus === 'APPROVED' && !d.isActive).length}
                                    </span>
                                </button>
                                {['PENDING', 'REJECTED'].map((status) => (
                                    <button key={status} type="button" aria-pressed={driverFilter === status}
                                        onClick={() => setDriverFilter(status)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${driverFilter === status ? 'bg-red-700 border-red-600 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>
                                        {driverStatuses[status]}
                                    </button>
                                ))}
                            </div>

                            <button
                                type="button"
                                onClick={() => handleOpenDriverModal()}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-950/60 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Thêm Tài Xế Mới</span>
                            </button>
                        </div>

                        {/* DANH SÁCH TÀI XẾ (RESPONSIVE CARDS & TABLE) */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {!isLoading && !loadError && filteredDrivers.length === 0 && <p className="col-span-full text-sm text-slate-400">Không có tài xế trong nhóm này.</p>}
                            {filteredDrivers.map((driver) => {
                                return (
                                    <div
                                        key={driver.id}
                                        className={`p-4 rounded-2xl border transition-all duration-200 relative bg-slate-900/90 shadow-lg ${
                                            driver.isActive
                                                ? 'border-slate-800 hover:border-slate-700'
                                                : 'border-amber-600/60 bg-gradient-to-b from-amber-950/20 to-slate-900'
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <img
                                                    src={driver.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                                                    alt={driver.fullName}
                                                    className="w-12 h-12 rounded-xl object-cover border-2 border-red-500 shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                                                        {driver.fullName}
                                                    </h3>
                                                    <p className="text-xs text-red-400 font-mono font-semibold">{driver.phone}</p>
                                                </div>
                                            </div>

                                            {driverStatuses[driver.approvalStatus] ? (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 shrink-0">
                                                    {driverStatuses[driver.approvalStatus]}
                                                </span>
                                            ) : driver.isActive ? (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 shrink-0 flex items-center gap-1">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                                    <span>Hoạt động</span>
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/50 shrink-0">
                                                    Tạm dừng
                                                </span>
                                            )}
                                        </div>

                                        {driver.rejectionReason && <p className="mt-2 text-xs text-amber-300">Lý do: {driver.rejectionReason}</p>}
                                        <div className="my-3 py-2.5 border-y border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                                            <div>
                                                <span className="text-slate-400 block text-[11px]">Dòng xe & Màu:</span>
                                                <span className="font-semibold text-white truncate block">
                                                    {driver.vehicleModel || '—'} {driver.vehicleColor ? `• ${driver.vehicleColor}` : ''}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-slate-400 block text-[11px]">Biển số:</span>
                                                <span className="font-mono font-bold text-black bg-white px-1.5 py-0.2 rounded text-[11px] inline-block">
                                                    {driver.licensePlate || '—'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-slate-400 block text-[11px]">Kinh nghiệm:</span>
                                                <span className="font-semibold text-slate-200">
                                                    {driver.experienceYears || 5} năm ({driver.seatCount || 5} chỗ)
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-slate-400 block text-[11px]">Đánh giá:</span>
                                                <span className="text-amber-400 font-bold">{driver.totalReviews > 0 && driver.rating != null ? `★ ${Number(driver.rating).toLocaleString('vi-VN')} (${driver.totalReviews})` : 'Chưa có đánh giá'}</span>
                                            </div>
                                        </div>

                                        {/* NÚT THAO TÁC XEM ĐÁNH GIÁ / DUYỆT / SỬA / XÓA */}
                                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                                            <div className="flex flex-wrap items-center justify-between gap-1.5 w-full">
                                                <div className="flex items-center gap-1.5">
                                                    {driver.approvalStatus === 'APPROVED' ? (
                                                        <button type="button" disabled={isSaving}
                                                            onClick={() => handleToggleDriverStatus(driver.id, driver.fullName, driver.isActive)}
                                                            className="py-1.5 px-2.5 rounded-lg text-xs font-bold bg-slate-800 text-slate-200">
                                                            {driver.isActive ? 'Tạm ngưng' : 'Kích hoạt'}
                                                        </button>
                                                    ) : (
                                                        <>
                                                            <button type="button" disabled={isSaving} onClick={() => handleApproveDriver(driver.id)}
                                                                className="py-1.5 px-2.5 rounded-lg text-xs font-bold bg-emerald-950 text-emerald-300">Duyệt</button>
                                                            {driver.approvalStatus === 'PENDING' && (
                                                                <button type="button" disabled={isSaving} onClick={() => handleOpenRejectModal(driver.id)}
                                                                    className="py-1.5 px-2.5 rounded-lg text-xs font-bold bg-rose-950 text-rose-300">Từ chối</button>
                                                            )}
                                                        </>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => setReviewingDriver(driver)}
                                                        className="py-1.5 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold border border-amber-600/50 transition-all cursor-pointer inline-flex items-center gap-1"
                                                        title="Xem danh sách đánh giá và góp ý của khách hàng"
                                                    >
                                                        <span>★</span>
                                                        <span>Xem đánh giá</span>
                                                    </button>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenDriverModal(driver)}
                                                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all border border-slate-700 cursor-pointer"
                                                    >
                                                        Sửa
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteDriver(driver.id, driver.fullName)}
                                                        className="px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-400 text-xs font-semibold transition-all border border-red-900/60 cursor-pointer"
                                                    >
                                                        Xóa
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* TAB 2: PROMOTION TRIPS */}
                {activeTab === 'PROMOTIONS' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-base sm:text-lg font-extrabold text-white">
                                Danh sách Gói cước Chuyến cố định
                            </h2>
                            <button
                                type="button"
                                onClick={() => handleOpenPromoModal()}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-950/60 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Thêm Gói Cước Mới</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {!isLoading && !loadError && promotions.length === 0 && <p className="col-span-full text-sm text-slate-400">Chưa có gói cước.</p>}
                            {promotions.map((promo) => (
                                <div
                                    key={promo.id}
                                    className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 shadow-xl flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2">
                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-950 text-red-400 border border-red-800">
                                                {promo.badgeText || 'HOT DEAL'}
                                            </span>
                                            <span className="text-xs text-slate-500 font-mono">#{promo.id} • Thứ tự: {promo.displayOrder}</span>
                                        </div>
                                        <h3 className="text-base font-extrabold text-white leading-tight mb-1">
                                            {promo.title}
                                        </h3>
                                        <p className="text-xs text-slate-400 line-clamp-2 mb-3">{promo.description}</p>

                                        <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 mb-3 space-y-1">
                                            <div className="flex items-baseline justify-between">
                                                <span className="text-[11px] text-slate-400">Giá trọn gói:</span>
                                                <span className="text-lg font-black text-amber-400 font-mono">
                                                    {formatVND(promo.price)}
                                                </span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 truncate">Điểm đến: {promo.dropoffAddress}</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                                        <button
                                            type="button"
                                            onClick={() => handleOpenPromoModal(promo)}
                                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all border border-slate-700 cursor-pointer"
                                        >
                                            Sửa
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeletePromo(promo.id, promo.title)}
                                            className="px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-400 text-xs font-semibold transition-all border border-red-900/60 cursor-pointer"
                                        >
                                            Xóa
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* TAB 3: DISCOUNTS */}
                {activeTab === 'DISCOUNTS' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-base sm:text-lg font-extrabold text-white">
                                Quản lý Mã Giảm Giá / Voucher
                            </h2>
                            <button
                                type="button"
                                onClick={() => handleOpenDiscountModal()}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-950/60 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Thêm Voucher Mới</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {!isLoading && !loadError && discounts.length === 0 && <p className="col-span-full text-sm text-slate-400">Chưa có voucher.</p>}
                            {discounts.map((voucher) => (
                                <div
                                    key={voucher.id}
                                    className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 shadow-xl flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2">
                                            <span className="px-3 py-1 rounded-lg text-xs font-mono font-black bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md">
                                                {voucher.code}
                                            </span>
                                            <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                                                {voucher.discountType === 'PERCENTAGE' ? `Giảm ${voucher.discountValue}%` : `Giảm ${formatVND(voucher.discountValue)}`}
                                            </span>
                                        </div>

                                        <h3 className="text-sm font-bold text-white mb-1">{voucher.title}</h3>
                                        <p className="text-xs text-slate-400 mb-3">{voucher.description}</p>

                                        <div className="text-[11px] text-slate-400 space-y-1 mb-3">
                                            <p>Trạng thái: {voucher.isActive ? 'Đang bật' : 'Tạm ngưng'}</p>
                                            {voucher.discountType === 'PERCENTAGE' && voucher.maxDiscountAmount != null && <p>Giảm tối đa: {formatVND(voucher.maxDiscountAmount)}</p>}
                                            {voucher.startAt && <p>Bắt đầu: {formatDateTime(voucher.startAt)}</p>}
                                            {voucher.endAt && <p>Hết hạn: {formatDateTime(voucher.endAt)}</p>}
                                            <p>Đơn tối thiểu: <strong className="text-slate-200">{formatVND(voucher.minTripPrice || 0)}</strong></p>
                                            <p>Lượt dùng: <strong className="text-slate-200">{voucher.usedCount ?? 0} / {voucher.usageLimit ?? 'Không giới hạn'}</strong></p>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                                        <button
                                            type="button"
                                            onClick={() => handleOpenDiscountModal(voucher)}
                                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all border border-slate-700 cursor-pointer"
                                        >
                                            Sửa
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteDiscount(voucher.id, voucher.code)}
                                            className="px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-400 text-xs font-semibold transition-all border border-red-900/60 cursor-pointer"
                                        >
                                            Xóa
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* TAB 4: BANNERS */}
                {activeTab === 'BANNERS' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-base sm:text-lg font-extrabold text-white">
                                Quản lý Banner Quảng cáo
                            </h2>
                            <button
                                type="button"
                                onClick={() => handleOpenBannerModal()}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-950/60 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Thêm Banner Mới</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {!isLoading && !loadError && banners.length === 0 && <p className="col-span-full text-sm text-slate-400">Chưa có banner.</p>}
                            {banners.map((banner) => (
                                <div
                                    key={banner.id}
                                    className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 shadow-xl flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2">
                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-950 text-red-400 border border-red-800">
                                                {banner.badge || 'PROMOTION'}
                                            </span>
                                            <span className="text-xs text-slate-300">{bannerStatuses[banner.status] ?? banner.status} · Thứ tự {banner.displayOrder ?? '—'}</span>
                                        </div>

                                        <h3 className="text-base font-extrabold text-white mb-1">{banner.title}</h3>
                                        <p className="text-xs text-slate-400 mb-3">{banner.tagline}</p>
                                        {(banner.startAt || banner.endAt) && <p className="text-xs text-slate-400 mb-3">
                                            {formatDateTime(banner.startAt) || 'Không giới hạn bắt đầu'} – {formatDateTime(banner.endAt) || 'Không giới hạn kết thúc'}
                                        </p>}

                                        {banner.image && (
                                            <div className="h-32 rounded-xl overflow-hidden mb-3 bg-slate-950 border border-slate-800">
                                                <img
                                                    src={banner.image}
                                                    alt={banner.alt || banner.title}
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                                        <button
                                            type="button"
                                            onClick={() => handleOpenBannerModal(banner)}
                                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all border border-slate-700 cursor-pointer"
                                        >
                                            Sửa
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteBanner(banner.id, banner.title)}
                                            className="px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-400 text-xs font-semibold transition-all border border-red-900/60 cursor-pointer"
                                        >
                                            Xóa
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* TAB 5: BOOKINGS LOOKUP */}
                {activeTab === 'BOOKINGS' && (
                    <div className="space-y-4">
                        <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-4 sm:p-6 shadow-xl">
                            <h2 className="text-base sm:text-lg font-extrabold text-white mb-1">
                                Tra cứu Lịch sử Chuyến xe theo Số điện thoại
                            </h2>
                            <p className="text-xs text-slate-400 mb-4">
                                Xem thông tin các đơn đặt xe, mã chuyến, lộ trình đón trả và giá cước
                            </p>

                            <form onSubmit={handleLookup} className="flex gap-2 max-w-md">
                                <input
                                    type="tel"
                                    required
                                    value={lookupPhone}
                                    onChange={(e) => setLookupPhone(e.target.value)}
                                    placeholder="Nhập SĐT khách hàng..."
                                    className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-red-500"
                                />
                                <button
                                    type="submit"
                                    disabled={isLookingUp}
                                    className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm cursor-pointer shadow-md transition-all disabled:opacity-50"
                                >
                                    {isLookingUp ? 'Đang tìm...' : 'Tra cứu'}
                                </button>
                            </form>
                        </div>

                        {lookupResults.length > 0 && (
                            <div className="space-y-3">
                                <h3 className="text-sm font-bold text-slate-300">
                                    Tìm thấy {lookupResults.length} chuyến xe:
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                    {lookupResults.map((trip, idx) => (
                                        <div
                                            key={trip.id || idx}
                                            className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 shadow-lg"
                                        >
                                            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                                                <span className="text-sm font-mono font-bold text-red-400">
                                                    {trip.code || '—'}
                                                </span>
                                                <span className="text-xs text-slate-400 font-mono">
                                                    {formatDateTime(trip.pickupTime) || '—'}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-300">
                                                <strong className="text-emerald-400">Đón:</strong> {trip.pickupAddress}
                                            </p>
                                            <p className="text-xs text-slate-300">
                                                <strong className="text-rose-400">Trả:</strong> {trip.dropoffAddress}
                                            </p>
                                            <p className="text-xs text-slate-300">{tripStatuses[trip.status] ?? trip.status}</p>
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                                                <span className="text-slate-400">Khách: {trip.customerName} ({trip.customerPhone})</span>
                                                <span className="text-amber-400 font-bold font-mono text-sm">
                                                    {formatVND(trip.estimatedPrice)}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ========================================== */}
            {/* MODAL THÊM / SỬA TÀI XẾ (API 5.6 & 5.7) */}
            {/* ========================================== */}
            {isDriverModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                            <h3 className="text-base font-extrabold text-white">
                                {editingDriver ? 'Cập Nhật Tài Xế' : 'Tạo Mới Tài Xế'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsDriverModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveDriver} className="space-y-3 text-xs">
                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Họ và tên tài xế</label>
                                <input
                                    type="text"
                                    value={driverForm.fullName}
                                    onChange={(e) => setDriverForm({ ...driverForm, fullName: e.target.value })}
                                    required
                                    placeholder="VD: Vũ Văn Trung"
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Số điện thoại</label>
                                    <input
                                        type="tel"
                                        value={driverForm.phone}
                                        onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                                        required
                                        placeholder="Nhập số điện thoại"
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Biển số xe</label>
                                    <input
                                        type="text"
                                        value={driverForm.licensePlate}
                                        onChange={(e) => setDriverForm({ ...driverForm, licensePlate: e.target.value })}
                                        required
                                        placeholder="VD: 35H - 182.29"
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Dòng xe VinFast</label>
                                    <input type="text"
                                        value={driverForm.vehicleModel}
                                        onChange={(e) => setDriverForm({ ...driverForm, vehicleModel: e.target.value })}
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Số năm kinh nghiệm</label>
                                    <input
                                        type="number"
                                        value={driverForm.experienceYears}
                                        onChange={(e) => setDriverForm({ ...driverForm, experienceYears: Number(e.target.value) })}
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Ảnh đại diện tài xế (Cloudinary)</label>
                                <div className="flex items-center gap-3">
                                    {(driverAvatarPreview || driverForm.avatarUrl) ? (
                                        <img
                                            src={driverAvatarPreview || driverForm.avatarUrl}
                                            alt="Preview"
                                            className="w-14 h-14 rounded-xl object-cover border-2 border-red-500 shadow-md shrink-0"
                                        />
                                    ) : (
                                        <div className="w-14 h-14 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-600 text-xs shrink-0">
                                            Chưa có ảnh
                                        </div>
                                    )}
                                    <div className="flex-1 space-y-1.5">
                                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-950/80 hover:bg-red-900/90 text-red-300 font-bold text-xs border border-red-800/80 cursor-pointer transition-all active:scale-95 shadow-md">
                                            <svg className="w-4 h-4 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                            </svg>
                                            <span>Chọn tệp ảnh từ máy (Cloudinary)</span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handleDriverAvatarChange}
                                                className="hidden"
                                            />
                                        </label>
                                        <input
                                            type="url"
                                            value={driverForm.avatarUrl}
                                            onChange={(e) => setDriverForm({ ...driverForm, avatarUrl: e.target.value })}
                                            placeholder="Hoặc nhập trực tiếp URL ảnh..."
                                            className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white text-[11px] focus:outline-none focus:border-red-500"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Màu sơn xe (vehicleColor)</label>
                                    <input
                                        type="text"
                                        value={driverForm.vehicleColor}
                                        onChange={(e) => setDriverForm({ ...driverForm, vehicleColor: e.target.value })}
                                        placeholder="VD: 🔴 Đỏ Crimson"
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Telegram Chat ID</label>
                                    <input
                                        type="text"
                                        value={driverForm.telegramChatId}
                                        onChange={(e) => setDriverForm({ ...driverForm, telegramChatId: e.target.value })}
                                        placeholder="VD: 123456789"
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500 font-mono"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <input
                                    type="checkbox"
                                    id="driverActive"
                                    checked={driverForm.isActive}
                                    disabled={Boolean(editingDriver && editingDriver.approvalStatus !== 'APPROVED')}
                                    onChange={(e) => setDriverForm({ ...driverForm, isActive: e.target.checked })}
                                    className="w-4 h-4 rounded text-red-600 bg-slate-950 border-slate-800"
                                />
                                <label htmlFor="driverActive" className="text-slate-300 font-semibold cursor-pointer">
                                    Kích hoạt tài xế
                                </label>
                            </div>

                            <AdminFields form={driverForm} onChange={setDriverForm} fields={[
                                { name: 'seatCount', label: 'Số chỗ', type: 'number', min: 1, step: 1 },
                                { name: 'password', label: editingDriver ? 'Mật khẩu mới (tùy chọn)' : 'Mật khẩu đăng nhập (tùy chọn)', type: 'password', minLength: 6, autoComplete: 'new-password' },
                            ]} />

                            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsDriverModalOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer shadow-lg shadow-red-950/60"
                                >
                                    {isUploadingDriverAvatar ? 'Đang tải ảnh…' : isSaving ? 'Đang lưu…' : 'Lưu tài xế'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL TỪ CHỐI TÀI XẾ (API 5.4) */}
            {isRejectModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-3">
                        <h3 className="text-sm font-bold text-white">Từ chối phê duyệt tài xế</h3>
                        <p className="text-xs text-slate-400">Nhập lý do từ chối để hệ thống gửi thông báo cho tài xế:</p>
                        <textarea
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            rows={3}
                            className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                        />
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setIsRejectModalOpen(false)}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs cursor-pointer"
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmReject}
                                disabled={isSaving}
                                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                            >
                                Xác nhận từ chối
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ========================================== */}
            {/* MODAL THÊM / SỬA GÓI CƯỚC (API 7.5 & 7.6) */}
            {/* ========================================== */}
            {isPromoModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                            <h3 className="text-base font-extrabold text-white">
                                {editingPromo ? 'Sửa Gói Cước Cố Định' : 'Tạo Mới Gói Cước'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsPromoModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSavePromo} className="space-y-3 text-xs">
                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Tiêu đề gói cước</label>
                                <input
                                    type="text"
                                    value={promoForm.title}
                                    onChange={(e) => setPromoForm({ ...promoForm, title: e.target.value })}
                                    required
                                    placeholder="VD: Trực Ninh ⇄ Sân Bay Nội Bài"
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Giá cước trọn gói (VNĐ)</label>
                                    <input
                                        type="number"
                                        value={promoForm.price}
                                        onChange={(e) => setPromoForm({ ...promoForm, price: Number(e.target.value) })}
                                        required
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Badge nhãn nổi bật</label>
                                    <input
                                        type="text"
                                        value={promoForm.badgeText}
                                        onChange={(e) => setPromoForm({ ...promoForm, badgeText: e.target.value })}
                                        placeholder="VD: HOT DEAL 900K"
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Điểm đến mặc định (dropoffAddress)</label>
                                <input
                                    type="text"
                                    value={promoForm.dropoffAddress}
                                    onChange={(e) => setPromoForm({ ...promoForm, dropoffAddress: e.target.value })}
                                    placeholder="Sân bay Quốc tế Nội Bài..."
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Mô tả ngắn</label>
                                <textarea
                                    value={promoForm.description}
                                    onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
                                    rows={2}
                                    className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Danh sách tiện ích (Mỗi dòng 1 tiện ích)</label>
                                <textarea
                                    value={promoForm.featuresText}
                                    onChange={(e) => setPromoForm({ ...promoForm, featuresText: e.target.value })}
                                    rows={3}
                                    className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <AdminFields form={promoForm} onChange={setPromoForm} fields={[
                                { name: 'slug', label: 'Đường dẫn gói cước' },
                                { name: 'travelTime', label: 'Thời gian đi (phút)', type: 'number', min: 0, step: 1 },
                                { name: 'priceUnit', label: 'Đơn vị giá' },
                                { name: 'extraKmPrice', label: 'Phụ phí mỗi km (VNĐ)', type: 'number', min: 0, step: 1 },
                                { name: 'extraKmNote', label: 'Ghi chú phí phát sinh' },
                                { name: 'waitingFeeNote', label: 'Ghi chú phí chờ' },
                                { name: 'buttonText', label: 'Nhãn nút đặt xe' },
                                { name: 'displayOrder', label: 'Thứ tự hiển thị', type: 'number', min: 0, step: 1 },
                                { name: 'isFeatured', label: 'Gói nổi bật', type: 'checkbox' },
                                { name: 'isActive', label: 'Kích hoạt gói cước', type: 'checkbox' },
                            ]} />

                            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsPromoModalOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer shadow-lg shadow-red-950/60"
                                >
                                    Lưu Gói Cước
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ========================================== */}
            {/* MODAL THÊM / SỬA VOUCHER (API 8.6 & 8.7) */}
            {/* ========================================== */}
            {isDiscountModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                            <h3 className="text-base font-extrabold text-white">
                                {editingDiscount ? 'Sửa Mã Giảm Giá' : 'Tạo Mã Giảm Giá Mới'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsDiscountModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveDiscount} className="space-y-3 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Mã Code Voucher</label>
                                    <input
                                        type="text"
                                        value={discountForm.code}
                                        onChange={(e) => setDiscountForm({ ...discountForm, code: e.target.value.toUpperCase() })}
                                        required
                                        placeholder="VD: TRUNGANH50K"
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:outline-none focus:border-red-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Loại giảm giá</label>
                                    <select
                                        value={discountForm.discountType}
                                        onChange={(e) => setDiscountForm({ ...discountForm, discountType: e.target.value })}
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    >
                                        <option value="FIXED_AMOUNT">Số tiền cố định (VNĐ)</option>
                                        <option value="PERCENTAGE">Phần trăm (%)</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">
                                        Mức giảm {discountForm.discountType === 'PERCENTAGE' ? '(%)' : '(VNĐ)'}
                                    </label>
                                    <input
                                        type="number"
                                        value={discountForm.discountValue}
                                        onChange={(e) => setDiscountForm({ ...discountForm, discountValue: Number(e.target.value) })}
                                        required
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:outline-none focus:border-red-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Đơn tối thiểu (VNĐ)</label>
                                    <input
                                        type="number"
                                        value={discountForm.minTripPrice}
                                        onChange={(e) => setDiscountForm({ ...discountForm, minTripPrice: Number(e.target.value) })}
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-red-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Tiêu đề / Tên chương trình</label>
                                <input
                                    type="text"
                                    value={discountForm.title}
                                    onChange={(e) => setDiscountForm({ ...discountForm, title: e.target.value })}
                                    required
                                    placeholder="VD: Tri ân khách hàng thân thiết"
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Mô tả chi tiết</label>
                                <input
                                    type="text"
                                    value={discountForm.description}
                                    onChange={(e) => setDiscountForm({ ...discountForm, description: e.target.value })}
                                    placeholder="Áp dụng cho chuyến đi từ 300k..."
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <AdminFields form={discountForm} onChange={setDiscountForm} fields={[
                                { name: 'usageLimit', label: 'Giới hạn lượt dùng', type: 'number', min: 0, step: 1, required: editingDiscount?.usageLimit != null, placeholder: 'Không giới hạn' },
                                ...(discountForm.discountType === 'PERCENTAGE' ? [
                                    { name: 'maxDiscountAmount', label: 'Giảm tối đa (VNĐ)', type: 'number', min: 0, step: 1, required: editingDiscount?.maxDiscountAmount != null },
                                ] : []),
                                { name: 'startAt', label: 'Bắt đầu', type: 'datetime-local', step: 1, required: Boolean(editingDiscount?.startAt) },
                                { name: 'endAt', label: 'Hết hạn', type: 'datetime-local', step: 1, required: Boolean(editingDiscount?.endAt) },
                                { name: 'isActive', label: 'Kích hoạt voucher', type: 'checkbox' },
                            ]} />

                            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsDiscountModalOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer shadow-lg shadow-red-950/60"
                                >
                                    Lưu Voucher
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ========================================== */}
            {/* MODAL THÊM / SỬA BANNER (API 9.4 & 9.5) */}
            {/* ========================================== */}
            {isBannerModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                            <h3 className="text-base font-extrabold text-white">
                                {editingBanner ? 'Sửa Banner' : 'Tạo Banner Mới'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsBannerModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveBanner} className="space-y-3 text-xs">
                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Tiêu đề Banner</label>
                                <input
                                    type="text"
                                    value={bannerForm.title}
                                    onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
                                    required
                                    placeholder="VD: Trực Ninh ⇄ Nội Bài - Chỉ 900K"
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Mô tả phụ (Tagline)</label>
                                <textarea
                                    value={bannerForm.tagline}
                                    onChange={(e) => setBannerForm({ ...bannerForm, tagline: e.target.value })}
                                    rows={2}
                                    className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Badge nhãn</label>
                                    <input
                                        type="text"
                                        value={bannerForm.badge}
                                        onChange={(e) => setBannerForm({ ...bannerForm, badge: e.target.value })}
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Thứ tự hiển thị</label>
                                    <input
                                        type="number"
                                        value={bannerForm.displayOrder}
                                        onChange={(e) => setBannerForm({ ...bannerForm, displayOrder: Number(e.target.value) })}
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-slate-400 mb-1 font-semibold">Hình ảnh Banner (Cloudinary)</label>
                                <div className="space-y-2">
                                    {(bannerImagePreview || bannerForm.image) && (
                                        <div className="w-full h-32 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 relative">
                                            <img
                                                src={bannerImagePreview || bannerForm.image}
                                                alt="Preview Banner"
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    )}
                                    <div className="flex items-center gap-2">
                                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-950/80 hover:bg-red-900/90 text-red-300 font-bold text-xs border border-red-800/80 cursor-pointer transition-all active:scale-95 shadow-md">
                                            <svg className="w-4 h-4 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                            </svg>
                                            <span>Chọn ảnh banner tải lên Cloudinary</span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handleBannerImageChange}
                                                className="hidden"
                                            />
                                        </label>
                                    </div>
                                    <input
                                        type="text"
                                        value={bannerForm.image}
                                        onChange={(e) => setBannerForm({ ...bannerForm, image: e.target.value })}
                                        placeholder="Hoặc dán trực tiếp đường dẫn ảnh HTTPS..."
                                        className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white text-[11px] focus:outline-none focus:border-red-500"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-slate-400 mb-1 font-semibold">Trạng thái Banner</label>
                                    <select
                                        value={bannerForm.status}
                                        onChange={(e) => setBannerForm({ ...bannerForm, status: e.target.value })}
                                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-red-500"
                                    >
                                        <option value="ACTIVE">Hoạt động</option>
                                        <option value="INACTIVE">Tạm ngưng</option>
                                        <option value="SCHEDULED">Đã lên lịch</option>
                                    </select>
                                </div>
                                <div className="flex items-center gap-2 pt-4">
                                    <input
                                        type="checkbox"
                                        id="isGraphicBanner"
                                        checked={bannerForm.isGraphicBanner}
                                        onChange={(e) => setBannerForm({ ...bannerForm, isGraphicBanner: e.target.checked })}
                                        className="w-4 h-4 rounded text-red-600 bg-slate-950 border-slate-800"
                                    />
                                    <label htmlFor="isGraphicBanner" className="text-slate-300 font-semibold cursor-pointer text-xs">
                                        Banner ảnh
                                    </label>
                                </div>
                            </div>

                            <AdminFields form={bannerForm} onChange={setBannerForm} fields={[
                                { name: 'alt', label: 'Mô tả ảnh' },
                                { name: 'actionText', label: 'Nhãn nút' },
                                { name: 'actionUrl', label: 'Liên kết trên nút' },
                                { name: 'startAt', label: 'Bắt đầu hiển thị', type: 'datetime-local', step: 1, required: Boolean(editingBanner?.startAt) },
                                { name: 'endAt', label: 'Kết thúc hiển thị', type: 'datetime-local', step: 1, required: Boolean(editingBanner?.endAt) },
                            ]} />

                            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsBannerModalOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer shadow-lg shadow-red-950/60"
                                >
                                    {isUploadingBannerImage ? 'Đang tải ảnh…' : isSaving ? 'Đang lưu…' : 'Lưu banner'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL XEM ĐÁNH GIÁ TÀI XẾ (ADMIN KÈM BEARER TOKEN ĐỂ XEM ĐẦY ĐỦ COMMENT) */}
            <DriverReviewsModal
                isOpen={Boolean(reviewingDriver)}
                onClose={() => setReviewingDriver(null)}
                driver={reviewingDriver}
                includeAuth={true}
                authScope="admin"
            />
        </div>
    );
}
