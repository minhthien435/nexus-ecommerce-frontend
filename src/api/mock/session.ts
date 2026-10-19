// Người đang đăng nhập trong mock: đọc `sub` từ access token giả `mock.<base64 payload>.signature` (auth.mock.ts)
import { ApiError } from '../client/errors'
import { tokenStore } from '../client/tokenStore'
import { resource } from './store'

export async function currentUser() {
  const token = tokenStore.get()
  let userId: string | undefined
  try {
    userId = token ? (JSON.parse(atob(token.split('.')[1])) as { sub?: string }).sub : undefined
  } catch {
    userId = undefined
  }
  const user = userId ? await resource('users').get(userId) : null
  if (!user) throw new ApiError({ statusCode: 401, errorCode: 'UNAUTHORIZED', message: 'Please log in again.' })
  return user
}
