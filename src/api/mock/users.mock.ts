// Mock tài khoản người dùng (FE-209). Cùng tên hàm, tham số và kiểu trả về với users.api.ts.
// Luật kiểm tra giống BE: UpdateProfileDto, ChangePasswordDto, CreateAddressDto (identity/users/dtos).
import { PROFILE_COMPLETION_REWARD_POINTS, trustLevelOf } from '@/constants/business'
import type { Address, AddressBody, ChangePasswordBody, FieldError, UpdateProfileBody, User } from '@/types'
import { isAppLanguage } from '@/utils/language'
import { PATTERNS } from '@/utils/validators'
import { ApiError } from '../client/errors'
import { currentUser } from './session'
import { v3NamesOf } from './shipping.mock'
import { mockDelay, resource, type AddressRecord } from './store'

const users = resource('users')
const addresses = resource('addresses')

const validationError = (errors: FieldError[]) =>
  new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'Invalid input data', errors })

const PHONE_10_DIGITS = /^\d{10}$/

function toUser(record: Awaited<ReturnType<typeof currentUser>>): User {
  const { password: _password, failedLoginAttempts: _attempts, lockedUntil: _lockedUntil, ...user } = record
  return {
    ...user,
    profileCompletionRewarded: user.profileCompletionRewarded ?? false,
    preferredLanguage: user.preferredLanguage ?? null,
  }
}

const toAddress = ({ userId: _userId, ...address }: AddressRecord): Address => address

// PATCH /users/profile
export async function updateProfile(body: UpdateProfileBody): Promise<User> {
  await mockDelay()
  const user = await currentUser()
  const errors: FieldError[] = []
  if (body.fullName !== undefined && !body.fullName.trim()) {
    errors.push({ field: 'fullName', rule: 'required', message: 'Full name is required' })
  }
  if (body.phone && !PHONE_10_DIGITS.test(body.phone)) {
    errors.push({ field: 'phone', rule: 'pattern', message: 'Phone number must have 10 digits' })
  }
  // Giống BE UpdateProfileDto: @IsIn(['vi', 'en']) khi có gửi (null cũng bị từ chối)
  if (body.preferredLanguage !== undefined && !isAppLanguage(body.preferredLanguage)) {
    errors.push({ field: 'preferredLanguage', rule: 'isIn', message: 'preferredLanguage must be one of the following values: vi, en' })
  }
  if (errors.length) throw validationError(errors)
  if (body.phone && (await users.all()).some((u) => u.id !== user.id && u.phoneNumber === body.phone)) {
    throw new ApiError({ statusCode: 409, errorCode: 'RESOURCE_ALREADY_EXISTS', message: 'Phone already exists' })
  }
  const nextFullName = body.fullName !== undefined ? body.fullName.trim() : user.fullName
  const nextPhone = body.phone !== undefined ? (body.phone ?? '') : user.phoneNumber
  const nextAvatar = body.avatarUrl !== undefined ? body.avatarUrl : user.avatarUrl
  // Chỉ cộng thưởng 1 lần duy nhất khi profileCompletionRewarded chưa phải true và đủ 3 trường
  const shouldReward =
    user.profileCompletionRewarded !== true &&
    Boolean(nextFullName?.trim() && nextPhone?.trim() && nextAvatar?.trim())
  const nextScore = shouldReward
    ? Math.min(100, (user.reputationScore ?? 50) + PROFILE_COMPLETION_REWARD_POINTS)
    : user.reputationScore

  const updated = await users.update(user.id, {
    ...(body.fullName !== undefined && { fullName: nextFullName }),
    ...(body.phone !== undefined && { phoneNumber: nextPhone }),
    ...(body.avatarUrl !== undefined && { avatarUrl: nextAvatar }),
    ...(body.preferredLanguage !== undefined && { preferredLanguage: body.preferredLanguage }),
    ...(shouldReward && {
      profileCompletionRewarded: true,
      reputationScore: nextScore,
      trustLevel: trustLevelOf(nextScore),
    }),
  })
  return toUser(updated ?? user)
}

// POST /users/change-password
export async function changePassword(body: ChangePasswordBody): Promise<null> {
  await mockDelay()
  const user = await currentUser()
  if (user.password !== body.currentPassword) {
    throw new ApiError({ statusCode: 400, errorCode: 'BAD_REQUEST', message: 'Current password is incorrect' })
  }
  if (!PATTERNS.password.test(body.newPassword)) {
    throw validationError([
      {
        field: 'newPassword',
        rule: 'pattern',
        message: 'Password must have at least 8 characters, an uppercase letter, a lowercase letter, a number and a special character',
      },
    ])
  }
  if (body.newPassword === body.currentPassword) {
    throw new ApiError({ statusCode: 400, errorCode: 'BAD_REQUEST', message: 'New password must be different from current password' })
  }
  await users.update(user.id, { password: body.newPassword })
  return null
}

const mine = async () => {
  const user = await currentUser()
  return { user, list: (await addresses.all()).filter((a) => a.userId === user.id) }
}

function validateAddress(body: Partial<AddressBody>, partial: boolean) {
  const errors: FieldError[] = []
  // Giống CreateAddressDto: địa chỉ ghn_v3 không có districtCode
  const required = body.addressScheme === 'ghn_v3' ? (['recipientName', 'provinceCode', 'wardCode', 'addressLine'] as const) : (['recipientName', 'provinceCode', 'districtCode', 'wardCode', 'addressLine'] as const)
  for (const field of required) {
    const value = body[field]
    if ((!partial || value !== undefined) && !String(value ?? '').trim()) {
      errors.push({ field, rule: 'required', message: 'This field is required' })
    }
  }
  if ((!partial || body.recipientPhone !== undefined) && !PHONE_10_DIGITS.test(body.recipientPhone ?? '')) {
    errors.push({ field: 'recipientPhone', rule: 'pattern', message: 'Phone number must have 10 digits' })
  }
  if (errors.length) throw validationError(errors)
}

// Giống BE resolveLocation: ghn_v3 thì tra tên tỉnh / phường theo danh sách GHN mới (sai mã → 400), xoá Quận; cũ thì không có tên
function resolveScheme(body: Pick<AddressBody, 'addressScheme' | 'provinceCode' | 'wardCode' | 'districtCode'>) {
  if (body.addressScheme !== 'ghn_v3') return { addressScheme: 'legacy' as const, districtCode: body.districtCode ?? null, provinceName: null, wardName: null }
  const names = v3NamesOf(body.provinceCode, body.wardCode)
  if (!names) throw new ApiError({ statusCode: 400, errorCode: 'BAD_REQUEST', message: 'Invalid GHN v3 province or ward' })
  return { addressScheme: 'ghn_v3' as const, districtCode: null, ...names }
}

// Đặt 1 địa chỉ làm mặc định thì bỏ cờ mặc định ở các địa chỉ khác (BE làm trong 1 transaction)
async function clearDefault(list: AddressRecord[], exceptId?: string) {
  await Promise.all(list.filter((a) => a.isDefault && a.id !== exceptId).map((a) => addresses.update(a.id, { isDefault: false })))
}

// GET /users/addresses
export async function getAddresses(): Promise<Address[]> {
  await mockDelay()
  const { list } = await mine()
  return list.map(toAddress).sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
}

// POST /users/addresses
export async function createAddress(body: AddressBody): Promise<Address> {
  await mockDelay()
  validateAddress(body, false)
  const { user, list } = await mine()
  // Địa chỉ đầu tiên luôn là mặc định
  const isDefault = body.isDefault || list.length === 0
  if (isDefault) await clearDefault(list)
  return toAddress(await addresses.create({ ...body, ...resolveScheme(body), isDefault, userId: user.id }))
}

// PATCH /users/addresses/:id
export async function updateAddress(id: string, body: Partial<AddressBody>): Promise<Address> {
  await mockDelay()
  validateAddress(body, true)
  const { list } = await mine()
  if (!list.some((a) => a.id === id)) {
    throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Address not found' })
  }
  const current = list.find((a) => a.id === id)!
  // Giống BE: nâng địa chỉ cũ lên ghn_v3 phải gửi lại cả tỉnh lẫn phường
  if (body.addressScheme === 'ghn_v3' && current.addressScheme !== 'ghn_v3' && (!body.provinceCode || !body.wardCode)) {
    throw new ApiError({ statusCode: 400, errorCode: 'BAD_REQUEST', message: 'Explicit province and ward are required to upgrade an address' })
  }
  if (body.isDefault) await clearDefault(list, id)
  const scheme = body.addressScheme ?? current.addressScheme
  const location = body.provinceCode || body.wardCode || body.addressScheme ? resolveScheme({ addressScheme: scheme, provinceCode: body.provinceCode ?? current.provinceCode, wardCode: body.wardCode ?? current.wardCode, districtCode: body.districtCode ?? current.districtCode ?? undefined }) : {}
  return toAddress((await addresses.update(id, { ...body, ...location }))!)
}

// DELETE /users/addresses/:id
export async function deleteAddress(id: string): Promise<null> {
  await mockDelay()
  const { list } = await mine()
  if (!list.some((a) => a.id === id)) {
    throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Address not found' })
  }
  await addresses.remove(id)
  return null
}
