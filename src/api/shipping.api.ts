// GHN: Tỉnh → Quận → Phường và phí ship (demo 09/11, Hoàng BE-05 / BE-06). BE CHƯA CÓ: đường dẫn + body theo kế hoạch,
// tên field trả về là FE đề xuất (provinceId / districtId / wardCode / name, fee / expectedDeliveryTime). BE push thì sửa
// file này cho khớp, trang không phải đổi. Mã ở đây là mã của GHN, khác mã GSO trong public/data/vn-locations.json.
import type { ShippingDistrict, ShippingFeeBody, ShippingFeeQuote, ShippingProvince, ShippingWard } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /fulfillment/shipping/locations/provinces
export async function getProvinces(): Promise<ShippingProvince[]> {
  const { data } = await http.get<ShippingProvince[]>(ENDPOINTS.shipping.provinces, { auth: false })
  return data
}

// GET /fulfillment/shipping/locations/districts?provinceId=
export async function getDistricts(provinceId: number): Promise<ShippingDistrict[]> {
  const { data } = await http.get<ShippingDistrict[]>(ENDPOINTS.shipping.districts, { params: { provinceId }, auth: false })
  return data
}

// GET /fulfillment/shipping/locations/wards?districtId=
export async function getWards(districtId: number): Promise<ShippingWard[]> {
  const { data } = await http.get<ShippingWard[]>(ENDPOINTS.shipping.wards, { params: { districtId }, auth: false })
  return data
}

// POST /fulfillment/shipping/calculate-fee { toDistrictId, toWardCode, weightInGrams } → cước GHN + ngày giao dự kiến.
// Chỉ để hiển thị: BE tự tính lại phí khi checkout
export async function calculateFee(body: ShippingFeeBody): Promise<ShippingFeeQuote> {
  const { data } = await http.post<ShippingFeeQuote & { fee: number | string }>(ENDPOINTS.shipping.fee, body)
  return { ...data, fee: Number(data.fee) }
}
