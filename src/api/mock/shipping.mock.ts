// GHN, bản mock (cùng dạng shipping.api.ts). Dữ liệu thật lấy từ GHN sandbox ngày 07/11 (seed/ghnLocations.json):
// đủ 63 tỉnh nhưng chỉ có quận / phường của TP.HCM, Hà Nội, Đà Nẵng (tỉnh khác trả danh sách rỗng).
// Phí ship giả lập: nội thành rẻ hơn liên tỉnh, cộng thêm theo cân nặng, giống cách BE chọn dịch vụ (2 dưới 20kg, 5 từ 20kg).
import type { ShippingFeeBody, ShippingFeeQuote, ShippingLocation, ShippingQuote, ShippingQuoteBody } from '@/types'
import { ApiError } from '../client/errors'
import ghnLocations from './seed/ghnLocations.json'
import ghnV3 from './seed/ghnV3Locations.json'
import { mockDelay, resource } from './store'

interface Seed {
  provinces: { provinceId: number; name: string }[]
  districts: { districtId: number; provinceId: number; name: string }[]
  wards: { wardCode: string; districtId: number; name: string }[]
}
const { provinces, districts, wards } = ghnLocations as Seed

// ---- GHN 2 cấp (lấy từ GHN sandbox ngày 09/11): đủ 34 tỉnh, phường của TP.HCM, Hà Nội, Đà Nẵng ----
const v3 = ghnV3 as { provinces: ShippingLocation[]; wards: Record<string, ShippingLocation[]> }
/** Kho gửi ở TP.HCM (mã tỉnh mới 1000001) */
const ORIGIN_PROVINCE_V3 = '1000001'

export async function getNewProvinces(): Promise<ShippingLocation[]> {
  await mockDelay(150)
  return structuredClone(v3.provinces)
}

export async function getNewWards(provinceCode: string): Promise<ShippingLocation[]> {
  await mockDelay(150)
  return structuredClone(v3.wards[provinceCode] ?? [])
}

/** Tìm tên tỉnh / phường mới theo mã (users.mock dùng khi lưu địa chỉ ghn_v3) */
export const v3NamesOf = (provinceCode: string, wardCode: string) => {
  const province = v3.provinces.find((p) => p.code === provinceCode)
  const ward = (v3.wards[provinceCode] ?? []).find((w) => w.code === wardCode)
  return province && ward ? { provinceName: province.name, wardName: ward.name } : null
}

// Giống BE: địa chỉ phải là ghn_v3; mock không có giỏ phía server nên coi cả giỏ là 1 shop, 500 g mỗi món
export async function quoteShipping({ addressId, selectedCartItemIds }: ShippingQuoteBody): Promise<ShippingQuote> {
  await mockDelay(400)
  const address = await resource('addresses').get(addressId)
  if (!address) throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Address not found' })
  if (address.addressScheme !== 'ghn_v3') {
    throw new ApiError({ statusCode: 400, errorCode: 'BAD_REQUEST', message: 'An upgraded GHN two-level saved address is required' })
  }
  const weightGrams = Math.max(1, selectedCartItemIds.length) * 500
  const fee = (address.provinceCode === ORIGIN_PROVINCE_V3 ? 22000 : 32000) + Math.max(0, selectedCartItemIds.length - 1) * 2500
  return { currency: 'VND', totalFee: fee, sellers: [{ sellerId: 'usr-002', weightGrams, fee }] }
}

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
