const vndFormatter = new Intl.NumberFormat('vi-VN')

// 1290000 -> "1.290.000₫"
export const formatVND = (amount) => `${vndFormatter.format(amount ?? 0)}₫`

// 2300 -> "2.3k"
export const formatCompact = (value) =>
  value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : String(value ?? 0)

// Số giây còn lại tới endTime (không âm)
export const secondsUntil = (isoTime, now = Date.now()) => Math.max(0, Math.floor((new Date(isoTime) - now) / 1000))

// 3725 -> "01:02:05"
export function formatCountdown(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
}
