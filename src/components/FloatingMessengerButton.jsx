import React from 'react';
import { useLocation } from 'react-router-dom';

const FACEBOOK_PROFILE_URL = 'https://www.facebook.com/profile.php?id=61597577579353';

export default function FloatingMessengerButton() {
    const location = useLocation();

    // Chỉ hiển thị cho khách hàng (ẩn ở trang quản trị Admin / Tài xế)
    if (location.pathname.startsWith('/admin') || location.pathname.startsWith('/driver')) {
        return null;
    }

    return (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 group">
            {/* Hiệu ứng sóng lan tỏa thu hút chú ý */}
            <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[#0084FF] opacity-35 animate-ping pointer-events-none"
            />

            {/* Tooltip hiển thị khi hover trên desktop */}
            <span className="hidden sm:block pointer-events-none absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-1.5 rounded-xl bg-slate-900/95 border border-slate-700 text-xs font-semibold text-white shadow-xl opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200">
                Chat qua Messenger
            </span>

            <a
                href={FACEBOOK_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Nhắn tin Facebook Messenger Trung Anh Car"
                title="Nhắn tin qua Messenger"
                className="relative flex items-center justify-center w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-[#006AFF] via-[#0084FF] to-[#00B2FF] text-white shadow-xl shadow-[#0084FF]/40 border border-white/20 hover:scale-105 active:scale-95 transition-transform duration-200"
            >
                <svg className="w-7 h-7 sm:w-8 sm:h-8" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2C6.477 2 2 6.145 2 11.259c0 2.913 1.454 5.512 3.726 7.21V22l3.405-1.869c.909.252 1.871.388 2.869.388 5.523 0 10-4.145 10-9.259S17.523 2 12 2zm1.003 12.463l-2.546-2.715-4.969 2.715 5.466-5.802 2.608 2.715 4.907-2.715-5.466 5.802z" />
                </svg>
            </a>
        </div>
    );
}
