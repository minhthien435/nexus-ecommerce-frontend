// Seller tự đăng ký SKU vào Flash Deal (kế hoạch 23/11). Đã đối chiếu BE a02323f (SellerFlashDealController,
// quyền FLASH_DEAL.REGISTER): cùng route, cùng field, tiền là number.
import type {
  FlashDealEligibleSku,
  FlashDealEligibleSkuQuery,
  FlashDealIneligibleReason,
  FlashDealRegistration,
  FlashDealRegistrationBody,
  FlashDealRegistrationCounts,
  FlashDealRegistrationState,
  Paginated,
  SellerFlashDealCampaign,
  SellerFlashDealCampaignDetail,
  SellerFlashDealQuery,
  UpdateFlashDealRegistrationBody,
  FlashDealCampaign,
} from '@/types'
import {
  toFlashDealRegistration,
  toRegistrationRules,
  type RawFlashDealRegistration,
  type RawRegistrationRules,
} from '@/utils/flashDealRegistration'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

interface RawPage<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

const toPage = <R, T>(raw: RawPage<R>, map: (item: R) => T): Paginated<T> => ({
  items: (raw.items ?? []).map(map),
  meta: {
    page: raw.page,
    limit: raw.limit,
    totalItems: raw.total,
    totalPages: raw.totalPages,
    hasNextPage: raw.page < raw.totalPages,
    hasPrevPage: raw.page > 1,
  },
})

interface RawSellerCampaign extends FlashDealCampaign, RawRegistrationRules {
  registrationState: FlashDealRegistrationState
  myRegistrations?: Partial<FlashDealRegistrationCounts>
  canRegister: boolean
  ineligibleReason?: FlashDealIneligibleReason | null
}

const toSellerCampaign = (raw: RawSellerCampaign): SellerFlashDealCampaign => ({
  id: raw.id,
  title: raw.title,
  slug: raw.slug,
  status: raw.status,
  startsAt: raw.startsAt,
  endsAt: raw.endsAt,
  ...toRegistrationRules(raw),
  registrationState: raw.registrationState,
  myRegistrations: {
    pending: Number(raw.myRegistrations?.pending ?? 0),
    approved: Number(raw.myRegistrations?.approved ?? 0),
    rejected: Number(raw.myRegistrations?.rejected ?? 0),
  },
  canRegister: raw.canRegister,
  ineligibleReason: raw.ineligibleReason ?? null,
})

interface RawEligibleSku extends Omit<FlashDealEligibleSku, 'price' | 'availableQty'> {
  price: number | string
  availableQty: number | string
}

// GET .../campaigns?state=OPEN|UPCOMING|CLOSED: đợt có nhận đăng ký, kèm số đăng ký của mình và seller có được đăng ký không
export async function listSellerFlashDealCampaigns({ page = 1, limit = 10, state }: SellerFlashDealQuery = {}): Promise<Paginated<SellerFlashDealCampaign>> {
  const { data } = await http.get<RawPage<RawSellerCampaign>>(ENDPOINTS.sellerFlashDeals.campaigns, { params: { page, limit, state } })
  return toPage(data, toSellerCampaign)
}

export async function getSellerFlashDealCampaign(id: string): Promise<SellerFlashDealCampaignDetail> {
  const { data } = await http.get<RawSellerCampaign & { registrations?: RawFlashDealRegistration[] }>(ENDPOINTS.sellerFlashDeals.campaign(id))
  return { ...toSellerCampaign(data), registrations: (data.registrations ?? []).map(toFlashDealRegistration) }
}

// SKU của mình đủ điều kiện cho đợt (còn hàng, không trong phiên đấu giá, chưa đăng ký)
export async function listEligibleFlashDealSkus(
  campaignId: string,
  { page = 1, limit = 10, q }: FlashDealEligibleSkuQuery = {},
): Promise<Paginated<FlashDealEligibleSku>> {
  const { data } = await http.get<RawPage<RawEligibleSku>>(ENDPOINTS.sellerFlashDeals.eligibleSkus(campaignId), {
    params: { page, limit, q: q?.trim() || undefined },
  })
  return toPage(data, (raw) => ({ ...raw, imageUrl: raw.imageUrl ?? null, price: Number(raw.price), availableQty: Number(raw.availableQty) }))
}

export async function createFlashDealRegistration(campaignId: string, body: FlashDealRegistrationBody): Promise<FlashDealRegistration> {
  const { data } = await http.post<RawFlashDealRegistration>(ENDPOINTS.sellerFlashDeals.register(campaignId), body)
  return toFlashDealRegistration(data)
}

export async function updateFlashDealRegistration(id: string, body: UpdateFlashDealRegistrationBody): Promise<FlashDealRegistration> {
  const { data } = await http.patch<RawFlashDealRegistration>(ENDPOINTS.sellerFlashDeals.registration(id), body)
  return toFlashDealRegistration(data)
}

// Rút đăng ký còn chờ duyệt: BE chuyển WITHDRAWN (không xoá dòng)
export async function withdrawFlashDealRegistration(id: string): Promise<FlashDealRegistration> {
  const { data } = await http.delete<RawFlashDealRegistration>(ENDPOINTS.sellerFlashDeals.registration(id))
  return toFlashDealRegistration(data)
}
