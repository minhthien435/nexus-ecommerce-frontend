// Flash Deal gọi BE (BE-FD-02, công khai, không cần đăng nhập). Contract theo kế hoạch Flash Deal bản 2;
// BE merge thì đối chiếu lại type ở types/index.ts (FlashDealItem, FlashDealCampaign, SkuFlashDeal).
import type { FlashDealCampaign, FlashDealQuery, FlashDeals } from '@/types'
import { toFlashDealPage, type RawFlashDealPage } from '@/utils/flashDeal'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /flash-deals/active?page&limit&categoryId&campaignId: deal của đợt đang chạy (không gửi campaignId thì đợt sắp
// kết thúc trước). Đợt chưa / đã hết giờ thì items rỗng, campaign null
export async function getActiveFlashDeals({ page = 1, limit = 4, categoryId, campaignId }: FlashDealQuery = {}): Promise<FlashDeals> {
  const { data } = await http.get<RawFlashDealPage>(ENDPOINTS.flashDeals.active, {
    params: { page, limit, categoryId, campaignId },
    auth: false,
  })
  return toFlashDealPage(data)
}

// GET /flash-deals/campaigns: đợt đang chạy + sắp diễn ra trong 24h tới (tab khung giờ ở /flash-deals)
export async function getFlashDealCampaigns(): Promise<FlashDealCampaign[]> {
  const { data } = await http.get<FlashDealCampaign[]>(ENDPOINTS.flashDeals.campaigns, { auth: false })
  return data
}
