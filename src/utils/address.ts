import type { Locations } from '@/api/locations'
import type { Address } from '@/types'

/**
 * Địa chỉ dùng được để checkout / giao GHN: kiểu mới 2 cấp (ghn_v3) đã có tên tỉnh / phường (BE ee83576).
 * Địa chỉ cũ 3 cấp vẫn đọc được nhưng BE từ chối báo giá / đặt hàng, người dùng phải chọn lại Tỉnh → Phường
 */
export const isShippableAddress = (address: Pick<Address, 'addressScheme' | 'provinceName' | 'wardName'> | null | undefined) =>
  Boolean(address && address.addressScheme === 'ghn_v3' && address.provinceName && address.wardName)

/**
 * 1 dòng địa chỉ đầy đủ. ghn_v3: tên phường / tỉnh BE lưu sẵn. Cũ: ghép tên từ mã GSO trong file tĩnh nếu đã tải,
 * không thì chỉ số nhà / đường
 */
export function addressText(address: Address, gso?: Locations | null): string {
  if (address.provinceName && address.wardName) return [address.addressLine, address.wardName, address.provinceName].filter(Boolean).join(', ')
  if (gso && address.districtCode) {
    return gso.format({ addressLine: address.addressLine, provinceCode: address.provinceCode, districtCode: address.districtCode, wardCode: address.wardCode })
  }
  return address.addressLine
}
