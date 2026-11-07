// GHN, bản mock (cùng dạng shipping.api.ts). Dữ liệu thật lấy từ GHN sandbox ngày 07/11 (seed/ghnLocations.json):
// đủ 63 tỉnh nhưng chỉ có quận / phường của TP.HCM, Hà Nội, Đà Nẵng (tỉnh khác trả danh sách rỗng).
// Phí ship giả lập: nội thành rẻ hơn liên tỉnh, cộng thêm theo cân nặng, giống cách BE chọn dịch vụ (2 dưới 20kg, 5 từ 20kg).
import type { ShippingFeeBody, ShippingFeeQuote, ShippingLocation } from '@/types'
import { ApiError } from '../client/errors'
import ghnLocations from './seed/ghnLocations.json'
import { mockDelay } from './store'

interface Seed {
  provinces: { provinceId: number; name: string }[]
  districts: { districtId: number; provinceId: number; name: string }[]
  wards: { wardCode: string; districtId: number; name: string }[]
}
const { provinces, districts, wards } = ghnLocations as Seed

/** Kho của shop sandbox ở TP.HCM (GHN ProvinceID 202) */
const ORIGIN_PROVINCE_ID = 202

export async function getProvinces(): Promise<ShippingLocation[]> {
  await mockDelay(150)
  return provinces.map((p) => ({ code: String(p.provinceId), name: p.name }))
}

export async function getDistricts(provinceCode: string): Promise<ShippingLocation[]> {
  await mockDelay(150)
  return districts.filter((d) => d.provinceId === Number(provinceCode)).map((d) => ({ code: String(d.districtId), name: d.name }))
}

export async function getWards(districtCode: string): Promise<ShippingLocation[]> {
  await mockDelay(150)
  return wards.filter((w) => w.districtId === Number(districtCode)).map((w) => ({ code: w.wardCode, name: w.name }))
}

export async function calculateFee({ toDistrictId, toWardCode, weightInGrams }: ShippingFeeBody): Promise<ShippingFeeQuote> {
  await mockDelay(400)
  if (!Number.isInteger(weightInGrams) || weightInGrams < 1 || weightInGrams > 5_000_000) {
    throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'weightInGrams must be a positive integer' })
  }
  const district = districts.find((d) => d.districtId === toDistrictId)
  if (!district || !wards.some((w) => w.districtId === toDistrictId && w.wardCode === toWardCode)) {
    throw new ApiError({ statusCode: 503, errorCode: 'GHN_ROUTE_UNAVAILABLE', message: 'GHN does not deliver to this address' })
  }
  const sameCity = district.provinceId === ORIGIN_PROVINCE_ID
  const extraKg = Math.max(0, Math.ceil((weightInGrams - 500) / 500))
  const fee = (sameCity ? 22000 : 32000) + extraKg * (sameCity ? 2500 : 5000)
  const expected = new Date(Date.now() + (sameCity ? 1 : 3) * 86_400_000)
  expected.setHours(23, 59, 0, 0)
  return { fee, currency: 'VND', weightGrams: weightInGrams, serviceTypeId: weightInGrams >= 20_000 ? 5 : 2, expectedDeliveryTime: expected.toISOString() }
}
