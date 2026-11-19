// Ô chọn ngày giờ <input type="datetime-local">: giá trị dạng "YYYY-MM-DDTHH:mm" theo giờ máy người dùng.
// Dùng `min` để lịch không cho chọn ngày giờ đã qua (góp ý mentor M2). Vẫn phải kiểm tra lại khi bấm lưu, vì người dùng
// có thể gõ tay hoặc để form mở lâu tới khi giờ đã chọn trôi vào quá khứ.

const MINUTE_MS = 60_000
const pad = (n: number) => String(n).padStart(2, '0')

/** Date / mốc ms / ISO → "YYYY-MM-DDTHH:mm" theo giờ máy; sai định dạng → "" */
export function toDateTimeLocal(value: Date | number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * Giá trị `min` cho ô giờ bắt đầu: bây giờ + leadMinutes, làm tròn LÊN phút
 * (10:00:30 + 5 phút → 10:06), để giờ nhỏ nhất chọn được vẫn qua kiểm tra "ít nhất leadMinutes phút nữa".
 */
export function minDateTimeLocal(now: Date | number = Date.now(), leadMinutes = 0): string {
  const nowMs = now instanceof Date ? now.getTime() : now
  const earliest = Math.ceil((nowMs + Math.max(0, leadMinutes) * MINUTE_MS) / MINUTE_MS) * MINUTE_MS
  return toDateTimeLocal(earliest)
}

/**
 * Giá trị `min` cho ô giờ kết thúc: giờ bắt đầu đã chọn + thời lượng tối thiểu.
 * Chưa chọn giờ bắt đầu (hoặc sai) thì tính từ bây giờ.
 */
export function minEndDateTimeLocal(startValue: string, minDurationMinutes: number, now: Date | number = Date.now()): string {
  const startMs = startValue ? new Date(startValue).getTime() : NaN
  if (Number.isNaN(startMs)) return minDateTimeLocal(now, minDurationMinutes)
  return toDateTimeLocal(startMs + Math.max(0, minDurationMinutes) * MINUTE_MS)
}

/** Giá trị ô datetime-local đã ở quá khứ (so với `now`)? Trống / sai định dạng → false */
export function isPastDateTimeLocal(value: string, now: Date | number = Date.now()): boolean {
  const ms = value ? new Date(value).getTime() : NaN
  const nowMs = now instanceof Date ? now.getTime() : now
  return !Number.isNaN(ms) && ms < nowMs
}
