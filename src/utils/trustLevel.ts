import type { TrustLevelKey } from '@/types'

/**
 * Cấp uy tín người bán: BE (AuctionService.computeTrustLevel, Top Sellers) trả TOP_SELLER / TRUSTED / STANDARD / NEW,
 * FE dùng TrustLevelKey (VIP / TRUSTED / STANDARD …). Đổi THEO TÊN, không tính lại từ reputationScore: ngưỡng TRUSTED
 * của FE (80) khác BE (70), tính lại sẽ hạ nhầm shop 70–79 điểm. NEW (< 50 điểm) coi như STANDARD.
 * Người mua (/auth/me, BE IdentityReputationService.calculateTrustLevel) dùng VERIFIED_ELITE / TRUSTED / STANDARD /
 * UNTRUSTED: VERIFIED_ELITE (≥ 90) ứng với VIP của FE. Key đã là của FE (mock) thì giữ nguyên.
 */
const BE_TRUST_LEVEL: Record<string, TrustLevelKey> = {
  TOP_SELLER: 'VIP',
  VERIFIED_ELITE: 'VIP',
  TRUSTED: 'TRUSTED',
  STANDARD: 'STANDARD',
  NEW: 'STANDARD',
  VIP: 'VIP',
  RESTRICTED: 'RESTRICTED',
  UNTRUSTED: 'UNTRUSTED',
}

/** Cấp uy tín BE gửi → TrustLevelKey của FE; trống / lạ thì STANDARD */
export const toTrustLevelKey = (raw: string | null | undefined): TrustLevelKey => BE_TRUST_LEVEL[raw ?? ''] ?? 'STANDARD'
