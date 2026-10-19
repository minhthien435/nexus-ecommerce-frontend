const vndFormatter = new Intl.NumberFormat('vi-VN')

// 1290000 -> "1.290.000₫"
export const formatVND = (amount: number | null | undefined) => `${vndFormatter.format(amount ?? 0)}₫`

// Giá theo loại tiền BE trả về (SKU có trường currency). VND giữ kiểu "1.290.000₫";
// loại khác (ví dụ dữ liệu Kaggle là INR) hiện đúng ký hiệu: "₹1,099"
export function formatMoney(amount: number | null | undefined, currency = 'VND') {
  if (!currency || currency === 'VND') return formatVND(amount)
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount ?? 0)
  } catch {
    return `${amount ?? 0} ${currency}`
  }
}

// 2300 -> "2.3k"
export const formatCompact = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : String(value ?? 0)

// Số giây còn lại tới endTime (không âm)
export const secondsUntil = (isoTime: string | number, now = Date.now()) =>
  Math.max(0, Math.floor((new Date(isoTime).getTime() - now) / 1000))

// 3725 -> "01:02:05"
export function formatCountdown(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
}

// Dạng ngắn cho thẻ đấu giá: 3725 -> "01h 02m", 522 -> "08m 42s"
export function formatCountdownShort(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${pad(h)}h ${pad(m)}m` : `${pad(m)}m ${pad(s)}s`
}
