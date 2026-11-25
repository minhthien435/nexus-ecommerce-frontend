// Mock PATCH /users/profile phải nhận preferredLanguage giống BE (ca5d07b, UpdateProfileDto @IsIn(['vi', 'en']))
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../client/errors'

const record = {
  id: 'usr-001',
  email: 'buyer@nexus.vn',
  fullName: 'Buyer',
  phoneNumber: '0900000001',
  avatarUrl: null as string | null,
  reputationScore: 50,
  profileCompletionRewarded: true,
  preferredLanguage: null as 'vi' | 'en' | null,
  password: 'x',
  failedLoginAttempts: 0,
  lockedUntil: null,
}
vi.mock('./session', () => ({ currentUser: async () => record }))
vi.mock('./shipping.mock', () => ({ v3NamesOf: () => ({}) }))
vi.mock('./store', () => ({
  mockDelay: async () => {},
  resource: () => ({
    all: async () => [record],
    update: async (_id: string, changes: Partial<typeof record>) => Object.assign(record, changes),
  }),
}))

const { updateProfile } = await import('./users.mock')

describe('users.mock: preferredLanguage', () => {
  it('lưu ngôn ngữ và trả lại trong hồ sơ', async () => {
    const fresh = await updateProfile({ preferredLanguage: 'vi' })
    expect(fresh.preferredLanguage).toBe('vi')
    expect(fresh).not.toHaveProperty('password')
  })

  it('không gửi preferredLanguage thì giữ nguyên giá trị cũ', async () => {
    record.preferredLanguage = 'en'
    const fresh = await updateProfile({ fullName: 'Buyer Two' })
    expect(fresh.preferredLanguage).toBe('en')
  })

  it('giá trị lạ hoặc null bị 400 VALIDATION_ERROR như BE', async () => {
    for (const bad of ['fr', null]) {
      const error = await updateProfile({ preferredLanguage: bad as never }).catch((e: unknown) => e)
      expect(error).toBeInstanceOf(ApiError)
      expect(error).toMatchObject({ statusCode: 400, errorCode: 'VALIDATION_ERROR' })
    }
  })
})
