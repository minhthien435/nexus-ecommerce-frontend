// GHN: Tỉnh → Quận → Phường và phí ship (demo 09/11, Hoàng). Đúng hợp đồng BE nhánh codex/dev3-ghn-checkout (703ca15,
// docs/ghn-shipping-checkout.md), CHƯA merge vào main: tới lúc đó khi chạy dev dùng dữ liệu mẫu (withSampleFallback).
// Mọi route cần đăng nhập. Mã ở đây là mã của GHN, khác mã GSO trong public/data/vn-locations.json.
// BE lỗi GHN (thiếu cấu hình, tuyến không hỗ trợ, shop chưa có địa chỉ gửi GHN_ORIGIN_UNAVAILABLE…) → 503.
import type { ShippingFeeBody, ShippingFeeQuote, ShippingLocation } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /fulfillment/shipping/locations/provinces
export async function getProvinces(): Promise<ShippingLocation[]> {
  const { data } = await http.get<ShippingLocation[]>(ENDPOINTS.shipping.provinces)
  return data
}

// GET /fulfillment/shipping/locations/districts?provinceId= (mã tỉnh GHN)
export async function getDistricts(provinceCode: string): Promise<ShippingLocation[]> {
  const { data } = await http.get<ShippingLocation[]>(ENDPOINTS.shipping.districts, { params: { provinceId: Number(provinceCode) } })
  return data
}

// GET /fulfillment/shipping/locations/wards?districtId= (mã quận GHN)
export async function getWards(districtCode: string): Promise<ShippingLocation[]> {
  const { data } = await http.get<ShippingLocation[]>(ENDPOINTS.shipping.wards, { params: { districtId: Number(districtCode) } })
  return data
}

// POST /fulfillment/shipping/calculate-fee { toDistrictId, toWardCode, weightInGrams } → cước GHN + ngày giao dự kiến
export async function calculateFee(body: ShippingFeeBody): Promise<ShippingFeeQuote> {
  const { data } = await http.post<ShippingFeeQuote>(ENDPOINTS.shipping.fee, body)
  return { ...data, fee: Number(data.fee) }
}
