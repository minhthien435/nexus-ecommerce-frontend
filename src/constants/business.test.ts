// Luật đặt giá và cấp uy tín người mua phải khớp BE (auction.service placeBid, IdentityReputationService)
import { describe, expect, it } from 'vitest'
import { toUser } from '@/api/auth.api'
import { toTrustLevelKey } from '@/utils/trustLevel'
import { canBidWithScore, checkBidEligibility, MIN_BID_REPUTATION } from './business'

describe('được đặt giá hay không (cùng luật BE)', () => {
  it('từ 50 điểm trở lên thì được, dưới 50 thì không', () => {
    expect(MIN_BID_REPUTATION).toBe(50)
    expect(canBidWithScore(50)).toBe(true)
    expect(canBidWithScore(68)).toBe(true)
    expect(canBidWithScore(49)).toBe(false)
    expect(canBidWithScore(30)).toBe(false)
  })

  it('chưa có điểm thì BE coi là 50', () => {
    expect(canBidWithScore(undefined)).toBe(true)
    expect(checkBidEligibility(null)).toEqual({ allowed: true })
  })

  it('không còn hạn mức giá thầu theo cấp: người 50 điểm vẫn được đặt phiên rất đắt', () => {
    expect(checkBidEligibility({ reputationScore: 50 })).toEqual({ allowed: true })
    expect(checkBidEligibility({ reputationScore: 38 })).toEqual({ allowed: false, reasonKey: 'belowThreshold' })
  })
})

describe('cấp uy tín người mua từ /auth/me', () => {
  it('thang BE của người mua đổi sang thang hiển thị FE', () => {
    expect(toTrustLevelKey('VERIFIED_ELITE')).toBe('VIP')
    expect(toTrustLevelKey('TRUSTED')).toBe('TRUSTED')
    expect(toTrustLevelKey('UNTRUSTED')).toBe('UNTRUSTED')
    expect(toTrustLevelKey(null)).toBe('STANDARD')
  })

  it('toUser chuẩn hoá trustLevel, phone → phoneNumber', () => {
    const user = toUser({ id: 'u1', phone: '0900000000', trustLevel: 'VERIFIED_ELITE', avatarUrl: undefined } as never)
    expect(user.trustLevel).toBe('VIP')
    expect(user.phoneNumber).toBe('0900000000')
    expect(user.avatarUrl).toBeNull()
  })
})
