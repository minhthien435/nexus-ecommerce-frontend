import i18n from '@/i18n'
import type { AdminAuctionListItem, AdminAuctionSummary } from '@/types'

// Logic hiển thị của Admin Auction Monitor (/admin/auctions, FE-ADM-01). BE gửi mã; ở đây đổi sang chữ theo ngôn ngữ
// đang chọn (admin.json). Gọi i18n.t lúc chạy nên đổi EN / VI là nhãn đổi theo; mã FE chưa có nhãn thì humanizeCode.

/** Có key thì dịch, không thì null */
const label = (key: string): string | null => (i18n.exists(key, { ns: 'admin' }) ? i18n.t(key as 'console', { ns: 'admin' }) : null)

/** "PAYMENT_TIMEOUT" → "Payment timeout"; mã BE mới mà FE chưa biết vẫn đọc được */
export const humanizeCode = (code: string | null | undefined) => {
  if (!code) return '—'
  const text = code.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '—'
}

/** Mã trạng thái phiên / lượt đặt / người thực hiện → chữ; mã mới thì humanizeCode */
export const auctionCodeLabel = (group: 'auctionStatus' | 'bidStatus' | 'actorType', code: string | null | undefined) =>
  (code && label(`codes.${group}.${code}`)) || humanizeCode(code)

/** Cờ cảnh báo BE tính sẵn (FREQUENT_EXTENSIONS, PAYMENT_TIMEOUT, REPEATED_SELLER_BIDDER_PAIR, RAPID_BID_PING_PONG) */
export const auctionFlagLabel = (flag: string) => label(`auctionFlags.${flag}`) ?? humanizeCode(flag)

/** Trạng thái chốt phiên (auction_settlements.status) → chữ + màu */
export type Tone = 'ok' | 'warn' | 'bad' | 'muted'
const SETTLEMENT_TONE: Record<string, Tone> = { PENDING_PAYMENT: 'warn', PAID: 'ok', COMPLETED: 'ok', PAYMENT_TIMEOUT: 'bad' }
export const settlementInfo = (status: string | null | undefined): { label: string; tone: Tone } | null =>
  status ? { label: label(`settlement.${status}`) ?? humanizeCode(status), tone: SETTLEMENT_TONE[status] ?? 'muted' } : null

/** Giá sàn của 1 phiên: chưa có giá sàn / chưa ai đặt / đạt / chưa đạt */
export function reserveState(item: Pick<AdminAuctionListItem, 'reservePrice' | 'reserveMet' | 'bidCount'>): {
  label: string
  tone: Tone
} {
  const text = (key: 'none' | 'noBids' | 'met' | 'below') => i18n.t(`reserve.${key}`, { ns: 'admin' })
  if (!item.reservePrice) return { label: text('none'), tone: 'muted' }
  if (item.bidCount === 0) return { label: text('noBids'), tone: 'muted' }
  return item.reserveMet ? { label: text('met'), tone: 'ok' } : { label: text('below'), tone: 'warn' }
}

/** "2/10"; dùng gần hết số lần gia hạn thì cảnh báo */
export function extensionState(extensionCount: number, maxExtensions: number): { label: string; tone: Tone } {
  const max = maxExtensions > 0 ? maxExtensions : 0
  const label = max ? `${extensionCount}/${max}` : String(extensionCount)
  if (extensionCount === 0) return { label, tone: 'muted' }
  if (max && extensionCount >= max) return { label, tone: 'bad' }
  return { label, tone: extensionCount >= 3 ? 'warn' : 'ok' }
}

/** 60 → "+60s", 120 → "+2m" */
export const formatExtension = (seconds: number) =>
  seconds >= 60 && seconds % 60 === 0 && seconds !== 60 ? `+${seconds / 60}m` : `+${seconds}s`

/** Tab của màn Monitor ↔ giá trị status gửi BE, kèm ô đếm trong summary. Nhãn: admin.json monitorTabs.<value> */
export const MONITOR_TABS = [
  { value: 'LIVE', count: 'liveCount' },
  { value: 'UPCOMING', count: 'upcomingCount' },
  { value: 'ENDED', count: 'endedCount' },
  { value: 'SETTLED', count: 'settledCount' },
  { value: 'PAYMENT_TIMEOUT', count: 'paymentTimeoutCount' },
  { value: 'FAILED', count: 'failedCount' },
  { value: 'CANCELLED', count: 'cancelledCount' },
  { value: 'ALL', count: 'totalCount' },
] as const satisfies readonly { value: string; count: keyof AdminAuctionSummary }[]

export type MonitorTab = (typeof MONITOR_TABS)[number]['value']
export const isMonitorTab = (value: string | null | undefined): value is MonitorTab => MONITOR_TABS.some((t) => t.value === value)

export const monitorTabLabel = (tab: MonitorTab) => i18n.t(`monitorTabs.${tab}`, { ns: 'admin' })

/** Số phiên của 1 tab theo summary; chưa có summary thì null */
export const monitorTabCount = (summary: AdminAuctionSummary | null | undefined, tab: MonitorTab) => {
  if (!summary) return null
  const key = MONITOR_TABS.find((t) => t.value === tab)!.count
  return summary[key]
}

/** BE huỷ được mọi phiên trừ đã chốt / đã huỷ; phiên thất bại thì huỷ cũng vô nghĩa */
export const canAdminCancel = (status: string) => !['SETTLED', 'CANCELLED', 'FAILED'].includes(status)

/** Người dùng trong bảng Admin: "Tên (email)", thiếu thì phần còn lại, không có gì thì id rút gọn */
export function adminUserLabel(fullName: string | null | undefined, email: string | null | undefined, id?: string | null) {
  if (fullName && email) return `${fullName} (${email})`
  if (fullName || email) return (fullName || email)!
  return id ? i18n.t('userFallback', { ns: 'admin', id: id.slice(0, 8) }) : '—'
}
