// CỬA VÀO DUY NHẤT để gọi API. Component, page, hook chỉ import từ đây:
//
//   import { authApi, landingApi, ApiError } from '@/api'
//
// VITE_API_MODE=mock dùng dữ liệu giả trong api/mock, =real gọi Backend.
// Bản mock và bản real của mỗi module có cùng tên hàm và cùng kiểu trả về,
// nên đổi chế độ không phải sửa component.
import * as adminReal from './admin.api'
import * as authReal from './auth.api'
import * as cartReal from './cart.api'
import * as catalogReal from './catalog.api'
import * as landingReal from './landing.api'
import * as usersReal from './users.api'
import * as adminMock from './mock/admin.mock'
import * as authMock from './mock/auth.mock'
import * as cartMock from './mock/cart.mock'
import * as catalogMock from './mock/catalog.mock'
import * as landingMock from './mock/landing.mock'
import * as usersMock from './mock/users.mock'

export const API_MODE = import.meta.env.VITE_API_MODE === 'real' ? 'real' : 'mock'
const isReal = API_MODE === 'real'

// Chế độ real: hàm nào BE đã có thì gọi BE, chưa có thì vẫn lấy từ mock.
// Kiểu R extends Partial<M> bắt buộc hàm real phải cùng chữ ký với hàm mock.
const pick = <M extends object, R extends Partial<M>>(mock: M, real: R): M => (isReal ? { ...mock, ...real } : mock)

export const authApi = pick(authMock, authReal)
export const landingApi = pick(landingMock, landingReal)
export const cartApi = pick(cartMock, cartReal)
export const catalogApi = pick(catalogMock, catalogReal)
export const usersApi = pick(usersMock, usersReal)
export const adminApi = pick(adminMock, adminReal)

// Bộ lọc tìm kiếm BE đã hỗ trợ. BE chưa lọc theo số sao (NEX-202) nên chế độ real ẩn bộ lọc này.
export const CATALOG_FILTERS = { rating: !isReal }

export { ApiError, isApiError, isComingSoon, toApiError } from './client/errors'
export { tokenStore } from './client/tokenStore'
export { ENDPOINTS } from './endpoints'
export { clearGuestCart, getGuestCartItems, takeCartMerge } from './guestCart'
