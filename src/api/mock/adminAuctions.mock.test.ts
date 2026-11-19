// Mock Admin Auction Monitor phải lọc / đếm / phân trang như BE, vì màn /admin/auctions chạy mock khi chưa có BE
import { describe, expect, it, vi } from 'vitest'

const me = { id: 'usr-004', roles: ['ADMIN'] as string[] }
vi.mock('./session', () => ({ currentUser: async () => me }))
vi.mock('./store', async (importOriginal) => ({ ...(await importOriginal<typeof import('./store')>()), mockDelay: async () => {} }))

const { getMonitorAuction, listMonitorAuctions } = await import('./adminAuctions.mock')

describe('adminAuctions.mock', () => {
  it('chỉ ADMIN gọi được', async () => {
    me.roles = ['BUYER']
    await expect(listMonitorAuctions()).rejects.toMatchObject({ statusCode: 403 })
    me.roles = ['ADMIN']
  })

  it('summary đếm trên toàn sàn, không phụ thuộc bộ lọc', async () => {
    const live = await listMonitorAuctions({ status: 'LIVE' })
    const upcoming = await listMonitorAuctions({ status: 'UPCOMING' })
    expect(live.summary).toEqual(upcoming.summary)
    expect(live.total).toBe(live.summary.liveCount)
    expect(upcoming.total).toBe(upcoming.summary.upcomingCount)
    expect(live.items.every((a) => a.status === 'LIVE')).toBe(true)
  })

  it('tìm theo mã hoặc tên sản phẩm (không phân biệt hoa thường)', async () => {
    const all = await listMonitorAuctions({ status: 'ALL', limit: 100 })
    const target = all.items[0]
    const byName = await listMonitorAuctions({ status: 'ALL', search: target.product.name.slice(0, 6).toUpperCase() })
    expect(byName.items.some((a) => a.id === target.id)).toBe(true)
    expect((await listMonitorAuctions({ status: 'ALL', search: 'zzz-không-có' })).total).toBe(0)
  })

  it('sắp xếp theo số lần gia hạn và phân trang như BE', async () => {
    const sorted = await listMonitorAuctions({ status: 'ALL', sort: 'extensions_desc', limit: 100 })
    const counts = sorted.items.map((a) => a.extensionCount)
    expect(counts).toEqual([...counts].sort((x, y) => y - x))
    const page2 = await listMonitorAuctions({ status: 'ALL', page: 2, limit: 5 })
    expect(page2).toMatchObject({ page: 2, limit: 5 })
    expect(page2.totalPages).toBe(Math.ceil(page2.total / 5))
    expect((await listMonitorAuctions({ status: 'PAYMENT_TIMEOUT' })).totalPages).toBe(1)
  })

  it('gia hạn từ 3 lần có cờ FREQUENT_EXTENSIONS', async () => {
    const { items } = await listMonitorAuctions({ status: 'ALL', limit: 100 })
    for (const a of items) {
      expect(a.suspiciousFlags.includes('FREQUENT_EXTENSIONS')).toBe(a.extensionCount >= 3)
    }
  })

  it('chi tiết: người đặt giá thật, gia hạn khớp số lần, phiên đã kết thúc có settlement', async () => {
    const { items } = await listMonitorAuctions({ status: 'ENDED' })
    const ended = items[0]
    const detail = await getMonitorAuction(ended.code ?? ended.id)
    expect(detail.extensions).toHaveLength(detail.extensionCount)
    expect(detail.bids.every((b) => b.bidderId && !b.bidderFullName?.includes('***'))).toBe(true)
    expect(detail.settlement?.status).toBe('PENDING_PAYMENT')
    expect(detail.statusHistory.map((h) => h.toStatus)).toEqual(['SCHEDULED', 'ACTIVE', 'ENDED'])
    await expect(getMonitorAuction('khong-ton-tai')).rejects.toMatchObject({ statusCode: 404 })
  })
})
