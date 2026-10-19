// Tài khoản người dùng gọi BE thật (API doc §3.2, FE-209): hồ sơ, đổi mật khẩu, sổ địa chỉ.
// Mọi API ở đây cần đăng nhập (Bearer token, http tự gắn).
import type { Address, AddressBody, ChangePasswordBody, UpdateProfileBody, User } from '@/types'
import { toUser } from './auth.api'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// PATCH /users/profile: BE trả lại hồ sơ mới (cùng dạng GET /auth/me)
export async function updateProfile(body: UpdateProfileBody): Promise<User> {
  const { data } = await http.patch<User>(ENDPOINTS.users.profile, body)
  return toUser(data)
}

// POST /users/change-password
export async function changePassword(body: ChangePasswordBody): Promise<null> {
  await http.post<null>(ENDPOINTS.users.changePassword, body)
  return null
}

// GET /users/addresses: địa chỉ mặc định lên đầu
export async function getAddresses(): Promise<Address[]> {
  const { data } = await http.get<Address[]>(ENDPOINTS.users.addresses)
  return sortAddresses(data ?? [])
}

export async function createAddress(body: AddressBody): Promise<Address> {
  const { data } = await http.post<Address>(ENDPOINTS.users.addresses, body)
  return data
}

export async function updateAddress(id: string, body: Partial<AddressBody>): Promise<Address> {
  const { data } = await http.patch<Address>(ENDPOINTS.users.address(id), body)
  return data
}

// DELETE /users/addresses/:id (BE trả 204, không có nội dung)
export async function deleteAddress(id: string): Promise<null> {
  await http.delete<null>(ENDPOINTS.users.address(id))
  return null
}

const sortAddresses = (list: Address[]) => [...list].sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
