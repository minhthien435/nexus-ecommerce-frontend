import i18n from '@/i18n'
import { DEFAULT_LANGUAGE, intlLocaleOf, isAppLanguage } from '@/utils/language'

const vndFormatter = new Intl.NumberFormat('vi-VN')

// 1290000 -> "1.290.000₫"
export const formatVND = (amount: number | null | undefined) => `${vndFormatter.format(amount ?? 0)}₫`

// Giá tiền luôn sử dụng VND (₫) thống nhất toàn hệ thống
export function formatMoney(amount: number | null | undefined, _currency = 'VND') {
  return formatVND(amount)
}

// 2300 -> "2.3k"
export const formatCompact = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : String(value ?? 0)

// Số giây còn lại tới endTime (không âm)
export const secondsUntil = (isoTime: string | number, now = Date.now()) =>
  Math.max(0, Math.floor((new Date(isoTime).getTime() - now) / 1000))

// 3725 -> "01:02:05"; từ 1 ngày trở lên thêm số ngày: 93725 -> "1d 02:02:05"
export function formatCountdown(totalSeconds: number) {
  const d = Math.floor(totalSeconds / 86400)
  const h = Math.floor((totalSeconds % 86400) / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const clock = [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
  return d > 0 ? `${d}d ${clock}` : clock
}

// Thời lượng: 150 phút -> "2h 30m", 1 ngày 3 giờ -> "1d 3h"
export function formatDuration(totalMinutes: number) {
  const minutes = Math.max(0, Math.round(totalMinutes))
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60
  const parts = [d && `${d}d`, h && `${h}h`, m && `${m}m`].filter(Boolean)
  return parts.length ? parts.join(' ') : '0m'
}

/** Locale Intl theo ngôn ngữ giao diện hiện tại: 'en-US' hoặc 'vi-VN' (dùng cho ngày giờ, số đếm) */
export const currentIntlLocale = () => intlLocaleOf(isAppLanguage(i18n.language) ? i18n.language : DEFAULT_LANGUAGE)

// ISO -> "Nov 16, 2026, 09:30 AM" (en) / "16 thg 11, 2026, 09:30" (vi); trống / sai -> "—"
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(currentIntlLocale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Dạng ngắn cho thẻ đấu giá: 3725 -> "01h 02m", 522 -> "08m 42s"
export function formatCountdownShort(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${pad(h)}h ${pad(m)}m` : `${pad(m)}m ${pad(s)}s`
}
