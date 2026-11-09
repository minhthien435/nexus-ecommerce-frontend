// GHN: Tỉnh → Quận → Phường và phí ship (demo 09/11, Hoàng). Đúng hợp đồng BE nhánh codex/dev3-ghn-checkout (703ca15,
// docs/ghn-shipping-checkout.md), CHƯA merge vào main: tới lúc đó khi chạy dev dùng dữ liệu mẫu (withSampleFallback).
// Mọi route cần đăng nhập. Mã ở đây là mã của GHN, khác mã GSO trong public/data/vn-locations.json.
// BE lỗi GHN (thiếu cấu hình, tuyến không hỗ trợ, shop chưa có địa chỉ gửi GHN_ORIGIN_UNAVAILABLE…) → 503.
import type { ShippingFeeBody, ShippingFeeQuote, ShippingLocation, ShippingQuote, ShippingQuoteBody } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// ---- Địa chỉ mới 2 cấp (BE ee83576): dùng cho sổ địa chỉ + checkout từ nay ----

// GET /fulfillment/shipping/locations/v2/provinces: 34 tỉnh / thành sau sáp nhập
export async function getNewProvinces(): Promise<ShippingLocation[]> {
  const { data } = await http.get<ShippingLocation[]>(ENDPOINTS.shipping.provincesV2)
  return data
}

// GET /fulfillment/shipping/locations/v2/wards?provinceId= (mã tỉnh mới)
export async function getNewWards(provinceCode: string): Promise<ShippingLocation[]> {
  const { data } = await http.get<ShippingLocation[]>(ENDPOINTS.shipping.wardsV2, { params: { provinceId: Number(provinceCode) } })
  return data
}

// POST /commerce/orders/shipping-quote { addressId, selectedCartItemIds } → tổng phí + phí từng shop.
// Địa chỉ phải là ghn_v3 (cũ → 400); món thiếu cân nặng → SHIPPING_WEIGHT_MISSING; GHN lỗi → 503
export async function quoteShipping(body: ShippingQuoteBody): Promise<ShippingQuote> {
  const { data } = await http.post<ShippingQuote & { totalFee: number | string }>(ENDPOINTS.orders.shippingQuote, body)
  return { ...data, totalFee: Number(data.totalFee), sellers: data.sellers.map((s) => ({ ...s, fee: Number(s.fee) })) }
}

// ---- Địa chỉ cũ 3 cấp (vẫn còn trên BE, chỉ để đọc / chuyển dần) ----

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
