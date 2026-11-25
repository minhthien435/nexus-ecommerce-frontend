// Mock tồn kho + lịch sử kho phải giữ đúng luật BE (032e993) vì FE dựng giao diện dựa trên nó
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../client/errors'

vi.mock('./session', () => ({ currentUser: async () => ({ id: 'usr-seller-002', fullName: 'Test Seller' }) }))
vi.mock('./store', () => ({ mockDelay: async () => {} }))

const mock = await import('./sellerInventory.mock')

describe('sellerInventory.mock: lịch sử kho', () => {
  it('mới nhất trước; mỗi dòng before + delta = after; dòng cuối của SKU khớp số tồn hiện tại', async () => {
    const { items } = await mock.getHistory({ limit: 100 })
    expect(items.length).toBeGreaterThan(0)
    for (let i = 1; i < items.length; i++) expect(Date.parse(items[i - 1].createdAt)).toBeGreaterThanOrEqual(Date.parse(items[i].createdAt))
    for (const entry of items) expect(entry.quantityBefore + entry.quantityDelta).toBe(entry.quantityAfter)
    const stock = await mock.getInventory({ limit: 100 })
    const latest = items[0]
    expect(stock.items.find((item) => item.skuId === latest.skuId)?.onHand).toBe(latest.quantityAfter)
  })

  it('có đủ 5 loại; sự kiện hệ thống có actorId null và actorName "System" như BE', async () => {
    const { items } = await mock.getHistory({ limit: 100 })
    expect(new Set(items.map((e) => e.type))).toEqual(
      new Set(['RESTOCK', 'MANUAL_DECREASE', 'BULK_IMPORT_INIT', 'ORDER_DEDUCT', 'ORDER_CANCELLATION_RELEASE']),
    )
    const system = items.find((e) => e.type === 'ORDER_DEDUCT')!
    expect(system).toMatchObject({ actorId: null, actorName: 'System', referenceType: 'ORDER' })
    expect(system.referenceId).toBeTruthy()
  })

  it('lọc theo SKU, loại, khoảng thời gian', async () => {
    const all = (await mock.getHistory({ limit: 100 })).items
    const skuId = all[0].skuId
    expect((await mock.getHistory({ skuId, limit: 100 })).items.every((e) => e.skuId === skuId)).toBe(true)
    expect((await mock.getHistory({ type: 'ORDER_DEDUCT', limit: 100 })).items.every((e) => e.type === 'ORDER_DEDUCT')).toBe(true)
    const future = new Date(Date.now() + 86_400_000).toISOString()
    expect((await mock.getHistory({ from: future })).items).toHaveLength(0)
    expect((await mock.getHistory({ to: new Date(0).toISOString() })).items).toHaveLength(0)
  })

  it('SKU không thuộc shop → 404 SELLER_SKU_NOT_FOUND', async () => {
    await expect(mock.getHistory({ skuId: 'nope' })).rejects.toMatchObject({ statusCode: 404, errorCode: 'SELLER_SKU_NOT_FOUND' })
  })
})

describe('sellerInventory.mock: nhập / giảm kho', () => {
  it('giảm kho: trừ tồn, ghi MANUAL_DECREASE kèm ghi chú và người làm', async () => {
    const item = (await mock.getInventory({ limit: 100 })).items.find((i) => i.available >= 2)!
    const stock = await mock.decrease({ skuId: item.skuId, quantity: 2, idempotencyKey: 'dec-1', note: ' Broken ' })
    expect(stock).toEqual({ skuId: item.skuId, onHand: item.onHand - 2, reserved: item.reserved, available: item.available - 2 })
    const [latest] = (await mock.getHistory({ skuId: item.skuId })).items
    expect(latest).toMatchObject({
      type: 'MANUAL_DECREASE',
      quantityDelta: -2,
      quantityBefore: item.onHand,
      quantityAfter: item.onHand - 2,
      note: 'Broken',
      actorId: 'usr-seller-002',
      actorName: 'Test Seller',
      idempotencyKey: 'dec-1',
    })
  })

  it('giảm quá số đang bán được → 409 INSUFFICIENT_STOCK, không đổi tồn', async () => {
    const item = (await mock.getInventory({ limit: 100 })).items[0]
    const error = await mock.decrease({ skuId: item.skuId, quantity: item.available + 1, idempotencyKey: 'dec-2' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ statusCode: 409, errorCode: 'INSUFFICIENT_STOCK' })
    expect((await mock.getInventory({ limit: 100 })).items[0].onHand).toBe(item.onHand)
  })

  it('cùng key + cùng nội dung → trả kết quả cũ, không trừ 2 lần; khác nội dung → 409', async () => {
    const item = (await mock.getInventory({ limit: 100 })).items.find((i) => i.available >= 1)!
    const first = await mock.decrease({ skuId: item.skuId, quantity: 1, idempotencyKey: 'dec-3' })
    expect(await mock.decrease({ skuId: item.skuId, quantity: 1, idempotencyKey: 'dec-3' })).toEqual(first)
    await expect(mock.restock({ skuId: item.skuId, quantity: 1, idempotencyKey: 'dec-3' })).rejects.toMatchObject({
      errorCode: 'IDEMPOTENCY_KEY_REUSED',
    })
  })

  it('nhập thêm cũng vào lịch sử (RESTOCK, delta dương)', async () => {
    const item = (await mock.getInventory({ limit: 100 })).items[1]
    await mock.restock({ skuId: item.skuId, quantity: 5, idempotencyKey: 'res-1' })
    const [latest] = (await mock.getHistory({ skuId: item.skuId })).items
    expect(latest).toMatchObject({ type: 'RESTOCK', quantityDelta: 5, quantityAfter: item.onHand + 5, note: null })
  })
})
