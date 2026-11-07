// GHN, bản mock (cùng dạng shipping.api.ts). Dữ liệu thật lấy từ GHN sandbox ngày 07/11 (seed/ghnLocations.json):
// đủ 63 tỉnh nhưng chỉ có quận / phường của TP.HCM, Hà Nội, Đà Nẵng (tỉnh khác trả danh sách rỗng).
// Phí ship giả lập: nội thành rẻ hơn liên tỉnh, cộng thêm theo cân nặng.
import type { ShippingDistrict, ShippingFeeBody, ShippingFeeQuote, ShippingProvince, ShippingWard } from '@/types'
import { ApiError } from '../client/errors'
import ghnLocations from './seed/ghnLocations.json'
import { mockDelay } from './store'

const { provinces, districts, wards } = ghnLocations as { provinces: ShippingProvince[]; districts: ShippingDistrict[]; wards: ShippingWard[] }

/** Kho mặc định của shop mẫu ở TP.HCM (GHN ProvinceID 202) */
const WAREHOUSE_PROVINCE_ID = 202

export async function getProvinces(): Promise<ShippingProvince[]> {
  await mockDelay(150)
  return structuredClone(provinces)
}

export async function getDistricts(provinceId: number): Promise<ShippingDistrict[]> {
  await mockDelay(150)
  return structuredClone(districts.filter((d) => d.provinceId === provinceId))
}

export async function getWards(districtId: number): Promise<ShippingWard[]> {
  await mockDelay(150)
  return structuredClone(wards.filter((w) => w.districtId === districtId))
}

export async function calculateFee({ toDistrictId, toWardCode, weightInGrams }: ShippingFeeBody): Promise<ShippingFeeQuote> {
  await mockDelay(400)
  const district = districts.find((d) => d.districtId === toDistrictId)
  if (!district || !wards.some((w) => w.districtId === toDistrictId && w.wardCode === toWardCode)) {
    throw new ApiError({ statusCode: 400, errorCode: 'GHN_ADDRESS_INVALID', message: 'Địa chỉ nhận hàng không hợp lệ với GHN' })
  }
  const sameCity = district.provinceId === WAREHOUSE_PROVINCE_ID
  const extraKg = Math.max(0, Math.ceil((weightInGrams - 500) / 500))
  const fee = (sameCity ? 22000 : 32000) + extraKg * (sameCity ? 2500 : 5000)
  const days = sameCity ? 1 : 3
  const expected = new Date(Date.now() + days * 86_400_000)
  expected.setHours(23, 59, 0, 0)
  return { fee, expectedDeliveryTime: expected.toISOString() }
}
