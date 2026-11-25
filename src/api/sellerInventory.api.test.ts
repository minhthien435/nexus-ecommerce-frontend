// API lịch sử kho / giảm kho thật (BE 032e993): gửi đúng tham số, đọc đúng dạng BE trả
import { beforeEach, describe, expect, it, vi } from 'vitest'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('./client/http', () => ({ http }))

const api = await import('./sellerInventory.api')

beforeEach(() => {
  http.get.mockReset()
  http.post.mockReset()
})

describe('sellerInventory.api', () => {
  it('getHistory: gửi bộ lọc, đổi phân trang phẳng của BE sang meta', async () => {
    const entry = { id: 'h1', type: 'ORDER_DEDUCT', quantityDelta: -2 }
    http.get.mockResolvedValue({ data: { items: [entry], total: 41, page: 2, limit: 20, totalPages: 3 } })
    const page = await api.getHistory({ page: 2, skuId: 'sku-1', type: 'ORDER_DEDUCT', from: '2026-11-20T00:00:00.000Z' })
    expect(http.get).toHaveBeenCalledWith('/fulfillment/seller/inventory/history', {
      params: { page: 2, limit: 20, skuId: 'sku-1', type: 'ORDER_DEDUCT', from: '2026-11-20T00:00:00.000Z', to: undefined },
    })
    expect(page.items).toEqual([entry])
    expect(page.meta).toEqual({ page: 2, limit: 20, totalItems: 41, totalPages: 3, hasNextPage: true, hasPrevPage: true })
  })

  it('decrease: POST /adjust/decrease, trả số tồn mới', async () => {
    http.post.mockResolvedValue({
      data: {
        skuId: 'sku-1',
        type: 'MANUAL_DECREASE',
        quantityDelta: -2,
        totalQuantity: 8,
        reservedQuantity: 1,
        unavailableQuantity: 0,
        availableQuantity: 7,
      },
    })
    const body = { skuId: 'sku-1', quantity: 2, idempotencyKey: 'k1', note: 'Broken' }
    expect(await api.decrease(body)).toEqual({ skuId: 'sku-1', onHand: 8, reserved: 1, available: 7 })
    expect(http.post).toHaveBeenCalledWith('/fulfillment/seller/inventory/adjust/decrease', body)
  })
})
