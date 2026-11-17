import { describe, expect, it } from 'vitest'
import type { Address } from '@/types'
import { addressText, isShippableAddress } from './address'
import { buildShipmentReason, carrierShortName, isGhnAddress, parseShipmentReason, shipmentOf } from './shipment'

describe('parseShipmentReason / buildShipmentReason', () => {
  it('tách đủ đơn vị, mã vận đơn và ghi chú từ câu BE ghi', () => {
    const reason = 'Đơn vị vận chuyển: GHN | Mã vận đơn: GHN123 | Ghi chú: Hàng dễ vỡ'
    expect(parseShipmentReason(reason)).toEqual({ carrierName: 'GHN', trackingCode: 'GHN123', note: 'Hàng dễ vỡ' })
  })

  it('dựng câu rồi tách lại ra đúng dữ liệu ban đầu', () => {
    const info = { carrierName: 'Viettel Post', trackingCode: 'VTP-9', note: null }
    expect(parseShipmentReason(buildShipmentReason(info))).toEqual(info)
  })

  it('không có đơn vị lẫn mã vận đơn thì null', () => {
    expect(parseShipmentReason('Ghi chú: chỉ có ghi chú')).toBeNull()
    expect(parseShipmentReason('')).toBeNull()
    expect(parseShipmentReason(null)).toBeNull()
  })

  it('dựng câu bỏ qua phần trống, trống hết thì null', () => {
    expect(buildShipmentReason({ trackingCode: 'X1' })).toBe('Mã vận đơn: X1')
    expect(buildShipmentReason({})).toBeNull()
  })
})

describe('shipmentOf', () => {
  it('ưu tiên cột riêng của đơn, ghi chú lấy từ câu lịch sử', () => {
    const order = { carrierName: 'GHN', trackingCode: 'NEW-1' }
    expect(shipmentOf(order, 'Đơn vị vận chuyển: Old | Mã vận đơn: OLD-1 | Ghi chú: Gọi trước')).toEqual({
      carrierName: 'GHN',
      trackingCode: 'NEW-1',
      note: 'Gọi trước',
    })
  })

  it('đơn cũ chưa có cột riêng thì đọc từ câu lịch sử', () => {
    const order = { carrierName: null, trackingCode: null }
    expect(shipmentOf(order, 'Đơn vị vận chuyển: GHTK | Mã vận đơn: T-7')).toEqual({
      carrierName: 'GHTK',
      trackingCode: 'T-7',
      note: null,
    })
  })

  it('chưa giao thì null', () => {
    expect(shipmentOf({ carrierName: null, trackingCode: null })).toBeNull()
  })
})

describe('carrierShortName', () => {
  it('lấy chữ trong ngoặc', () => {
    expect(carrierShortName('Giao Hàng Nhanh (GHN)')).toBe('GHN')
  })

  it('Viettel Post viết tắt là VTP', () => {
    expect(carrierShortName('Viettel Post')).toBe('VTP')
  })

  it('còn lại lấy chữ cái đầu mỗi từ, tối đa 4 ký tự', () => {
    expect(carrierShortName('J&T Express')).toBe('JE')
    expect(carrierShortName('one two three four five')).toBe('OTTF')
  })
})

describe('địa chỉ giao hàng', () => {
  const ghn = { addressScheme: 'ghn_v3', provinceName: 'Hồ Chí Minh', wardName: 'Phường Bến Nghé' } as const

  it('chỉ địa chỉ GHN 2 cấp có đủ tỉnh / phường mới giao được', () => {
    expect(isShippableAddress(ghn)).toBe(true)
    expect(isGhnAddress(ghn)).toBe(true)
    expect(isShippableAddress({ ...ghn, wardName: '' })).toBe(false)
    expect(isShippableAddress({ ...ghn, addressScheme: 'legacy' } as never)).toBe(false)
    expect(isShippableAddress(null)).toBe(false)
  })

  it('địa chỉ mới: ghép số nhà, phường, tỉnh', () => {
    const address = { addressLine: '1 Lê Lợi', wardName: 'Phường Bến Nghé', provinceName: 'Hồ Chí Minh' } as Address
    expect(addressText(address)).toBe('1 Lê Lợi, Phường Bến Nghé, Hồ Chí Minh')
  })

  it('địa chỉ cũ 3 cấp: ghép tên từ file mã GSO nếu đã tải', () => {
    const address = { addressLine: '1 Lê Lợi', provinceCode: '79', districtCode: '760', wardCode: '26734' } as Address
    const gso = { format: () => '1 Lê Lợi, Bến Nghé, Quận 1, Hồ Chí Minh' }
    expect(addressText(address, gso as never)).toBe('1 Lê Lợi, Bến Nghé, Quận 1, Hồ Chí Minh')
  })

  it('chưa tải file mã thì chỉ hiện số nhà / đường', () => {
    const address = { addressLine: '1 Lê Lợi', districtCode: '760' } as Address
    expect(addressText(address)).toBe('1 Lê Lợi')
  })
})
