import type { AdminAuctionFlag, AdminAuctionListItem, AdminAuctionSummary } from '@/types'

// Logic hiển thị của Admin Auction Monitor (/admin/auctions, FE-ADM-01). BE gửi mã; ở đây đổi sang chữ cho Admin.

/** "PAYMENT_TIMEOUT" → "Payment timeout"; mã BE mới mà FE chưa biết vẫn đọc được */
export const humanizeCode = (code: string | null | undefined) => {
  if (!code) return '—'
  const text = code.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '—'
}

/** Cờ cảnh báo BE tính sẵn */
export const AUCTION_FLAG_LABEL: Record<AdminAuctionFlag, string> = {
  FREQUENT_EXTENSIONS: 'Anti-sniping triggered 3 or more times',
  PAYMENT_TIMEOUT: 'Winner did not pay in time',
  REPEATED_SELLER_BIDDER_PAIR: 'Bidder has won from this seller before',
  RAPID_BID_PING_PONG: 'Two bidders kept outbidding each other',
}
export const auctionFlagLabel = (flag: string) => AUCTION_FLAG_LABEL[flag as AdminAuctionFlag] ?? humanizeCode(flag)

/** Trạng thái chốt phiên (auction_settlements.status) → chữ + màu */
export type Tone = 'ok' | 'warn' | 'bad' | 'muted'
const SETTLEMENT_INFO: Record<string, { label: string; tone: Tone }> = {
  PENDING_PAYMENT: { label: 'Awaiting payment', tone: 'warn' },
  PAID: { label: 'Paid', tone: 'ok' },
  COMPLETED: { label: 'Completed', tone: 'ok' },
  PAYMENT_TIMEOUT: { label: 'Payment timed out', tone: 'bad' },
}
export const settlementInfo = (status: string | null | undefined): { label: string; tone: Tone } | null =>
  status ? (SETTLEMENT_INFO[status] ?? { label: humanizeCode(status), tone: 'muted' }) : null

/** Giá sàn của 1 phiên: chưa có giá sàn / chưa ai đặt / đạt / chưa đạt */
export function reserveState(item: Pick<AdminAuctionListItem, 'reservePrice' | 'reserveMet' | 'bidCount'>): {
  label: string
  tone: Tone
} {
  if (!item.reservePrice) return { label: 'No reserve', tone: 'muted' }
  if (item.bidCount === 0) return { label: 'No bids yet', tone: 'muted' }
  return item.reserveMet ? { label: 'Reserve met', tone: 'ok' } : { label: 'Below reserve', tone: 'warn' }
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

/** Tab của màn Monitor ↔ giá trị status gửi BE, kèm ô đếm trong summary */
export const MONITOR_TABS = [
  { value: 'LIVE', label: 'Live', count: 'liveCount' },
  { value: 'UPCOMING', label: 'Upcoming', count: 'upcomingCount' },
  { value: 'ENDED', label: 'Ended', count: 'endedCount' },
  { value: 'SETTLED', label: 'Settled', count: 'settledCount' },
  { value: 'PAYMENT_TIMEOUT', label: 'Payment timeout', count: 'paymentTimeoutCount' },
  { value: 'FAILED', label: 'No winner', count: 'failedCount' },
  { value: 'CANCELLED', label: 'Cancelled', count: 'cancelledCount' },
  { value: 'ALL', label: 'All', count: 'totalCount' },
] as const satisfies readonly { value: string; label: string; count: keyof AdminAuctionSummary }[]

export type MonitorTab = (typeof MONITOR_TABS)[number]['value']
export const isMonitorTab = (value: string | null | undefined): value is MonitorTab => MONITOR_TABS.some((t) => t.value === value)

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
  return id ? `User ${id.slice(0, 8)}` : '—'
}
