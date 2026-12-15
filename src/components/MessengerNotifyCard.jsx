import React from 'react';

export const MESSENGER_PAGE_ID = '1508359949024847';

/**
 * Tạo đường dẫn chuyển hướng Facebook Messenger kèm mã chuyến đi (ref=TRIP_{code})
 */
export function getMessengerTripUrl(tripCode, messengerLink = '') {
    if (messengerLink) return messengerLink;
    const safeCode = tripCode || '';
    return safeCode
        ? `https://m.me/${MESSENGER_PAGE_ID}?ref=TRIP_${encodeURIComponent(safeCode)}`
        : `https://m.me/${MESSENGER_PAGE_ID}`;
}

export default function MessengerNotifyCard({
    tripCode,
    messengerLink = '',
    messengerLinked = false,
    hasMessengerLinked = false,
    messengerPsid = null,
    priorityMode = false,
}) {
    const isLinked = Boolean(
        messengerLinked ||
        hasMessengerLinked ||
        (messengerPsid !== null && messengerPsid !== undefined && messengerPsid !== '')
    );

    const refLink = getMessengerTripUrl(tripCode, messengerLink);
    const chatLink = messengerLink || `https://m.me/${MESSENGER_PAGE_ID}`;

    if (isLinked) {
        return (
            <section
                aria-label="Thông báo qua Facebook Messenger"
                className="bg-emerald-950/35 border border-emerald-800/60 rounded-2xl p-4 sm:p-5 shadow-xl"
            >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <div className="space-y-1">
                        <p className="text-sm sm:text-base font-bold text-emerald-300 flex items-center gap-2">
                            <span>✅ Đã tự động bật thông báo qua Messenger</span>
                        </p>
                        <p className="text-xs text-slate-300 leading-relaxed">
                            Hệ thống sẽ tự động nhắn tin qua Facebook Messenger của bạn khi tài xế nhận chuyến và lúc xe tới đón.
                        </p>
                    </div>

                    <a
                        href={chatLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0084FF] hover:bg-[#0073E6] text-white shadow-lg shadow-[#0084FF]/25 transition-all active:scale-[0.98] no-underline ${
                            priorityMode ? 'px-4 py-3 text-sm font-bold' : 'px-4 py-2.5 text-xs sm:text-sm font-bold'
                        }`}
                    >
                        <span>💬 Mở khung chat Messenger</span>
                        <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                    </a>
                </div>
            </section>
        );
    }

    return (
        <section
            aria-label="Nhận thông báo qua Facebook Messenger"
            className={`bg-gradient-to-br from-slate-900 via-slate-900 to-[#0084FF]/15 border rounded-2xl shadow-xl ${
                priorityMode
                    ? 'border-[#0084FF]/60 p-4 sm:p-5 ring-1 ring-[#0084FF]/30'
                    : 'border-[#0084FF]/35 p-4 sm:p-5'
            }`}
        >
            <div className="flex flex-col gap-3">
                <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#0084FF]/20 border border-[#0084FF]/50 flex items-center justify-center shrink-0 mt-0.5">
                        <svg className="w-5 h-5 text-[#0084FF]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M12 2C6.477 2 2 6.145 2 11.259c0 2.913 1.454 5.512 3.726 7.21V22l3.405-1.869c.909.252 1.871.388 2.869.388 5.523 0 10-4.145 10-9.259S17.523 2 12 2zm1.003 12.463l-2.546-2.715-4.969 2.715 5.466-5.802 2.608 2.715 4.907-2.715-5.466 5.802z" />
                        </svg>
                    </div>
                    <div className="space-y-1">
                        {priorityMode && (
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#0084FF]/20 text-sky-300 border border-[#0084FF]/40">
                                ƯU TIÊN • KHUYÊN DÙNG
                            </span>
                        )}
                        <p className="text-xs sm:text-sm font-medium text-slate-200 leading-relaxed">
                            Nhận thông báo tự động qua Facebook Messenger khi tài xế nhận chuyến và lúc xe tới đón:
                        </p>
                    </div>
                </div>

                <a
                    href={refLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                        priorityMode
                            ? 'w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0084FF] via-[#0099FF] to-[#0066FF] hover:from-[#0073E6] hover:to-[#005CE6] text-white font-bold text-sm sm:text-base shadow-lg shadow-[#0084FF]/35 ring-1 ring-sky-400/40 active:scale-[0.98] transition-all flex items-center justify-center gap-2 no-underline'
                            : 'w-full py-3 px-4 rounded-xl bg-[#0084FF] hover:bg-[#0073E6] text-white font-bold text-sm shadow-lg shadow-[#0084FF]/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 no-underline'
                    }
                >
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 2C6.477 2 2 6.145 2 11.259c0 2.913 1.454 5.512 3.726 7.21V22l3.405-1.869c.909.252 1.871.388 2.869.388 5.523 0 10-4.145 10-9.259S17.523 2 12 2zm1.003 12.463l-2.546-2.715-4.969 2.715 5.466-5.802 2.608 2.715 4.907-2.715-5.466 5.802z" />
                    </svg>
                    <span>Nhận thông báo qua Messenger</span>
                </a>

                <p className="text-[11px] sm:text-xs text-slate-400 text-center">
                    Bấm vào nút trên và chọn <strong className="text-slate-200 font-semibold">Bắt đầu</strong> trong Messenger để kích hoạt.
                </p>
            </div>
        </section>
    );
}
