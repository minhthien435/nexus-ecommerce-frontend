import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import type { AdminAuctionSummary } from '@/types'
import {
  adminUserLabel,
  auctionCodeLabel,
  auctionFlagLabel,
  canAdminCancel,
  extensionState,
  formatExtension,
  humanizeCode,
  isMonitorTab,
  MONITOR_TABS,
  monitorTabCount,
  monitorTabLabel,
  reserveState,
  settlementInfo,
} from './adminAuctions'

describe('humanizeCode', () => {
  it('đổi mã BE sang chữ thường có viết hoa đầu câu', () => {
    expect(humanizeCode('PAYMENT_TIMEOUT')).toBe('Payment timeout')
    expect(humanizeCode('SYSTEM')).toBe('System')
    expect(humanizeCode('order-expiry')).toBe('Order expiry')
  })

  it('trống thì gạch ngang', () => {
    expect(humanizeCode(null)).toBe('—')
    expect(humanizeCode('')).toBe('—')
    expect(humanizeCode('__')).toBe('—')
  })
})

describe('auctionFlagLabel', () => {
  it('đủ câu cho 4 cờ BE tính', () => {
    expect(auctionFlagLabel('FREQUENT_EXTENSIONS')).toBe('Anti-sniping triggered 3 or more times')
    expect(auctionFlagLabel('PAYMENT_TIMEOUT')).toBe('Winner did not pay in time')
    expect(auctionFlagLabel('REPEATED_SELLER_BIDDER_PAIR')).toBe('Bidder has won from this seller before')
    expect(auctionFlagLabel('RAPID_BID_PING_PONG')).toBe('Two bidders kept outbidding each other')
  })

  it('cờ mới mà FE chưa biết vẫn đọc được', () => {
    expect(auctionFlagLabel('NEW_RULE_X')).toBe('New rule x')
  })
})

describe('settlementInfo', () => {
  it('chờ thanh toán vàng, đã trả xanh, quá hạn đỏ', () => {
    expect(settlementInfo('PENDING_PAYMENT')).toEqual({ label: 'Awaiting payment', tone: 'warn' })
    expect(settlementInfo('PAID')).toEqual({ label: 'Paid', tone: 'ok' })
    expect(settlementInfo('COMPLETED')).toEqual({ label: 'Completed', tone: 'ok' })
    expect(settlementInfo('PAYMENT_TIMEOUT')).toEqual({ label: 'Payment timed out', tone: 'bad' })
  })

  it('chưa chốt thì null, trạng thái lạ thì xám', () => {
    expect(settlementInfo(null)).toBeNull()
    expect(settlementInfo('REFUNDED')).toEqual({ label: 'Refunded', tone: 'muted' })
  })
})

describe('reserveState', () => {
  it('không có giá sàn', () => {
    expect(reserveState({ reservePrice: 0, reserveMet: false, bidCount: 3 }).label).toBe('No reserve')
  })

  it('chưa ai đặt giá', () => {
    expect(reserveState({ reservePrice: 500_000, reserveMet: false, bidCount: 0 })).toEqual({ label: 'No bids yet', tone: 'muted' })
  })

  it('đạt / chưa đạt giá sàn', () => {
    expect(reserveState({ reservePrice: 500_000, reserveMet: true, bidCount: 4 })).toEqual({ label: 'Reserve met', tone: 'ok' })
    expect(reserveState({ reservePrice: 500_000, reserveMet: false, bidCount: 4 })).toEqual({ label: 'Below reserve', tone: 'warn' })
  })
})

describe('extensionState / formatExtension', () => {
  it('ghi "đã dùng / tối đa", gia hạn nhiều thì cảnh báo, dùng hết thì đỏ', () => {
    expect(extensionState(0, 10)).toEqual({ label: '0/10', tone: 'muted' })
    expect(extensionState(2, 10)).toEqual({ label: '2/10', tone: 'ok' })
    expect(extensionState(3, 10)).toEqual({ label: '3/10', tone: 'warn' })
    expect(extensionState(10, 10)).toEqual({ label: '10/10', tone: 'bad' })
  })

  it('không biết số tối đa thì chỉ ghi số lần', () => {
    expect(extensionState(4, 0)).toEqual({ label: '4', tone: 'warn' })
  })

  it('số giây gia hạn', () => {
    expect(formatExtension(60)).toBe('+60s')
    expect(formatExtension(30)).toBe('+30s')
    expect(formatExtension(120)).toBe('+2m')
    expect(formatExtension(90)).toBe('+90s')
  })
})

describe('tab của màn Monitor', () => {
  const summary: AdminAuctionSummary = {
    liveCount: 11,
    upcomingCount: 3,
    settledCount: 7,
    paymentTimeoutCount: 1,
    endedCount: 2,
    failedCount: 4,
    cancelledCount: 5,
    totalCount: 32,
  }

  it('nhận đúng tên tab, từ chối giá trị lạ', () => {
    expect(MONITOR_TABS.map((t) => t.value)).toContain('PAYMENT_TIMEOUT')
    expect(isMonitorTab('SETTLED')).toBe(true)
    expect(isMonitorTab('settled')).toBe(false)
    expect(isMonitorTab(null)).toBe(false)
  })

  it('lấy số đếm theo summary', () => {
    expect(monitorTabCount(summary, 'LIVE')).toBe(11)
    expect(monitorTabCount(summary, 'PAYMENT_TIMEOUT')).toBe(1)
    expect(monitorTabCount(summary, 'FAILED')).toBe(4)
    expect(monitorTabCount(summary, 'ALL')).toBe(32)
    expect(monitorTabCount(undefined, 'LIVE')).toBeNull()
  })
})

describe('canAdminCancel', () => {
  it('huỷ được phiên đang / sắp diễn ra, không huỷ phiên đã chốt / đã huỷ / thất bại', () => {
    expect(canAdminCancel('LIVE')).toBe(true)
    expect(canAdminCancel('SCHEDULED')).toBe(true)
    expect(canAdminCancel('ENDED')).toBe(true)
    expect(canAdminCancel('SETTLED')).toBe(false)
    expect(canAdminCancel('CANCELLED')).toBe(false)
    expect(canAdminCancel('FAILED')).toBe(false)
  })
})

describe('adminUserLabel', () => {
  it('ghép tên và email, thiếu thì lấy phần còn lại', () => {
    expect(adminUserLabel('Nguyễn Minh', 'buyer@nexus.vn')).toBe('Nguyễn Minh (buyer@nexus.vn)')
    expect(adminUserLabel(null, 'buyer@nexus.vn')).toBe('buyer@nexus.vn')
    expect(adminUserLabel('Nguyễn Minh', null)).toBe('Nguyễn Minh')
  })

  it('không có tên lẫn email thì id rút gọn', () => {
    expect(adminUserLabel(null, null, '7f3e2a1b-0000-4000-8000-000000000000')).toBe('User 7f3e2a1b')
    expect(adminUserLabel(null, null)).toBe('—')
  })
})

describe('nhãn theo ngôn ngữ giao diện (admin.json)', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('mã trạng thái / lượt đặt / người làm: có nhãn thì dịch, mã lạ thì humanizeCode', async () => {
    expect(auctionCodeLabel('auctionStatus', 'SCHEDULED')).toBe('Upcoming')
    expect(auctionCodeLabel('bidStatus', 'OUTBID')).toBe('Outbid')
    expect(auctionCodeLabel('actorType', 'NEW_ACTOR')).toBe('New actor')
    expect(auctionCodeLabel('actorType', null)).toBe('—')
    await i18n.changeLanguage('vi')
    expect(auctionCodeLabel('auctionStatus', 'FAILED')).toBe('Không có người thắng')
    expect(auctionCodeLabel('bidStatus', 'WINNING')).toBe('Đang dẫn đầu')
    expect(auctionCodeLabel('actorType', 'SYSTEM')).toBe('Hệ thống')
  })

  it('tiếng Việt: cờ cảnh báo, chốt phiên, giá sàn, tab, người dùng không tên', async () => {
    await i18n.changeLanguage('vi')
    expect(auctionFlagLabel('PAYMENT_TIMEOUT')).toBe('Người thắng không thanh toán đúng hạn')
    expect(settlementInfo('PENDING_PAYMENT')).toEqual({ label: 'Chờ thanh toán', tone: 'warn' })
    expect(reserveState({ reservePrice: 500_000, reserveMet: false, bidCount: 4 })).toEqual({ label: 'Dưới giá sàn', tone: 'warn' })
    expect(monitorTabLabel('PAYMENT_TIMEOUT')).toBe('Quá hạn thanh toán')
    expect(adminUserLabel(null, null, '7f3e2a1b-0000')).toBe('Người dùng 7f3e2a1b')
  })

  it('tiếng Anh: nhãn tab giữ như cũ', () => {
    expect(MONITOR_TABS.map((tab) => monitorTabLabel(tab.value))).toEqual([
      'Live', 'Upcoming', 'Ended', 'Settled', 'Payment timeout', 'No winner', 'Cancelled', 'All',
    ])
  })
})
