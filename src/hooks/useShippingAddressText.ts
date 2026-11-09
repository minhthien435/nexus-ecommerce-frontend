import { loadLocations } from '@/api/locations'
import { useAsync } from '@/hooks/useAsync'
import type { OrderShippingAddress } from '@/types'

/**
 * Địa chỉ giao đầy đủ của 1 đơn. BE chỉ lưu mã tỉnh / quận / phường: ghép tên bằng file tĩnh vn-locations.json
 * (tải 1 lần, dùng chung với sổ địa chỉ, không gọi BE). Chưa tải xong hoặc lỗi thì trả số nhà / đường.
 */
export function useShippingAddressText(address: OrderShippingAddress | null): string | undefined {
  // Đơn đặt bằng địa chỉ ghn_v3: BE lưu sẵn tên phường / tỉnh, không cần tra mã
  const named = address?.provinceName && address.wardName ? [address.fullAddress, address.wardName, address.provinceName].filter(Boolean).join(', ') : null
  const hasCodes = !named && Boolean(address?.provinceCode && address.districtCode && address.wardCode)
  const locations = useAsync(() => (hasCodes ? loadLocations() : Promise.resolve(null)), [hasCodes])
  if (named) return named
  return address && hasCodes && locations.data
    ? locations.data.format({
        addressLine: address.fullAddress,
        provinceCode: address.provinceCode!,
        districtCode: address.districtCode!,
        wardCode: address.wardCode!,
      })
    : address?.fullAddress
}
