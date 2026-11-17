import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Order } from '@/types'

// Giả lập API đơn hàng: test không gọi BE thật
const getOrder = vi.fn()
vi.mock('@/api', () => ({ ordersApi: { getOrder: (id: string) => getOrder(id) } }))

const { chatRoleOf, resolveOrderShopId } = await import('./chat')

beforeEach(() => getOrder.mockReset())

describe('chatRoleOf', () => {
  it('lấy vai trò BE trả sẵn', () => {
    expect(chatRoleOf({ myRole: 'SELLER' } as never)).toBe('SELLER')
  })
})

describe('resolveOrderShopId', () => {
  it('dòng danh sách đã có shopId thì dùng luôn, không gọi API', async () => {
    expect(await resolveOrderShopId({ id: 'o1', shopId: 'shop-1' } as Order)).toBe('shop-1')
    expect(getOrder).not.toHaveBeenCalled()
  })

  it('thiếu shopId thì lấy từ chi tiết đơn', async () => {
    getOrder.mockResolvedValue({ shopId: 'shop-2' })
    expect(await resolveOrderShopId({ id: 'o2' } as Order)).toBe('shop-2')
    expect(getOrder).toHaveBeenCalledWith('o2')
  })

  it('chi tiết đơn cũng không có thì null', async () => {
    getOrder.mockResolvedValue({})
    expect(await resolveOrderShopId({ id: 'o3' } as Order)).toBeNull()
  })

  it('đơn không có id thì null, không gọi API', async () => {
    expect(await resolveOrderShopId({} as Order)).toBeNull()
    expect(getOrder).not.toHaveBeenCalled()
  })
})
