# Mock API

Dùng để làm và demo giao diện khi Backend chưa xong. Component **không gọi mock trực tiếp**, chỉ import từ `@/api`:

```js
import { authApi, landingApi } from '@/api'
```

Mỗi module API có 2 bản cùng tên hàm và cùng kiểu trả về:

- `api/mock/*.mock.ts`: dữ liệu giả, giả lập đúng response và mã lỗi của API doc
- `api/*.api.ts`: gọi Backend thật

Đổi giữa hai bản bằng `VITE_API_MODE` trong `.env.local`. Code component không phải sửa.

## Cài đặt

1. Copy `.env.example` thành `.env.local`, để `VITE_API_MODE=mock`.
2. `npm run dev`

Mọi dữ liệu đọc từ `src/api/mock/seed/`, thay đổi (đăng ký, đổi mật khẩu...) lưu trong localStorage của trình duyệt. Chạy được ngay, không cần mạng.

> ⚠️ Mật khẩu trong mock lưu dạng chữ thường. **Không nhập mật khẩu thật** khi test.

## Tài khoản demo

| Email | Mật khẩu | Role | Ghi chú |
|---|---|---|---|
| buyer@nexus.vn | Buyer@123 | BUYER | |
| seller@nexus.vn | Seller@123 | SELLER | |
| admin@nexus.vn | Admin@123 | ADMIN | |
| support@nexus.vn | Support@123 | STAFF | |
| restricted@nexus.vn | Buyer@123 | BUYER | 35 điểm (RESTRICTED): chỉ đặt giá phiên dưới 5.000.000₫ (BR-02) |
| suspended@nexus.vn | Buyer@123 | BUYER | Bị khóa, đăng nhập sẽ báo 403 |

## Danh sách hàm

### `authApi` (Issue 1–4)

| Hàm | Endpoint | Trả về | Lỗi có thể gặp |
|---|---|---|---|
| `register(body)` | `POST /auth/register` | `{ id, email, fullName, roles }` | 400 `VALIDATION_ERROR`, 409 `RESOURCE_ALREADY_EXISTS` |
| `login({ email, password })` | `POST /auth/login` | `{ accessToken, expiresIn, user }` | 400, 401 `UNAUTHORIZED`, 401 `ACCOUNT_TEMPORARILY_LOCKED`, 403 `FORBIDDEN` |
| `logout()` | `POST /auth/logout` | `null` | |
| `getMe()` | `GET /auth/me` | thông tin user | 401 |
| `refresh()` | `POST /auth/refresh` | `{ accessToken, expiresIn }` | 401 |
| `restoreSession()` | refresh + me | user hoặc `null` | Gọi một lần khi mở app |
| `forgotPassword({ email })` | `POST /auth/forgot-password` ⚠️ | `{ email, expiresIn, devOtp }` | 400, 404 |
| `verifyResetOtp({ email, otp })` | `POST /auth/verify-reset-otp` ⚠️ | `{ resetToken }` | 400 OTP sai, 422 hết hạn |
| `resetPassword({ resetToken, newPassword, confirmPassword })` | `POST /auth/reset-password` ⚠️ | `null` | 400 trùng mật khẩu cũ, 422 |

⚠️ = BE chưa thiết kế, đây là API đề xuất. Mock không gửi email: OTP được in ra console và trả về trong `devOtp`.

Luật validate nằm ở `utils/validators.ts`, form có thể dùng lại để báo lỗi ngay khi nhập.

Bắt lỗi trong form:

```js
try {
  await authApi.register(values)
} catch (e) {
  // e là ApiError: e.statusCode, e.errorCode, e.message, e.fieldErrors = { email: '...', ... }
  setErrors(e.fieldErrors)
}
```

### `landingApi` (Issue 5)

| Hàm | Endpoint | Ghi chú |
|---|---|---|
| `getSpotlightAuction()` | chưa có | Phiên nổi bật ở hero |
| `getAuctions({ status, page, limit, sort })` | `GET /auction/sessions` | `status`: LIVE / SCHEDULED / ENDED (BR-05.1) |
| `getFeaturedProducts({ categoryId, page, limit })` | `GET /catalog/products` | Lọc theo danh mục gốc, gồm cả danh mục con |
| `getFlashDeals({ limit })` | chưa có | Trả thêm `endTime` cho đồng hồ flash sale |
| `getNewArrivals({ limit })` | `GET /catalog/products?sort=newest` | |
| `getCategories()` | `GET /catalog/categories` | Dạng cây |
| `getTrustedSellers({ limit })` | chưa có | |
| `getTrendingKeywords()` | chưa có | Mảng chuỗi |
| `getPlatformStats()` | chưa có | Số liệu ở hero |

Các hàm trả danh sách đều có dạng `{ items, meta }` với `meta` giống API doc (`page`, `limit`, `totalItems`, `totalPages`, `hasNextPage`, `hasPrevPage`).

Thời gian đấu giá trong seed lưu dạng "còn X phút" (`endsInMinutes`), mock tự đổi ra `endTime` tính từ lúc mở trang, nên đồng hồ đếm ngược lúc nào cũng chạy. Phiên hết giờ sẽ chuyển sang `ENDED`; tải lại trang để bắt đầu lại.

Định dạng giá và đồng hồ: `utils/format.ts` (`formatVND`, `formatCountdown`, `secondsUntil`).

### `catalogApi` (FE-205, FE-206, FE-207)

| Hàm | Endpoint | Ghi chú |
|---|---|---|
| `getCategories()` | `GET /catalog/categories` | Cây tối đa 3 cấp (NEX-201) |
| `searchProducts({ keyword, categoryId, minPrice, maxPrice, brand, rating, sort, page, limit })` | `GET /catalog/products` | `sort`: `newest`, `price_asc`, `price_desc`; bỏ trống = độ liên quan. `categoryId` lọc cả danh mục con. Tìm không dấu |
| `getProductBySlug(slug)` | `GET /catalog/products/:slug` | Trả thêm `description`, `images` (tối đa 5), `specs`, `skus`. Không có thì 404 |

Mỗi SKU có `id`, `skuCode`, `attributes` (ví dụ `{ color: 'Silver' }`), `price`, `originalPrice`, `availableQuantity`. Mô tả, ảnh và SKU của vài sản phẩm nằm trong `seed/productDetails.json`; sản phẩm khác có 1 SKU mặc định trùng id sản phẩm. Thêm vào giỏ gửi id của SKU.

BE chưa chốt JSON sản phẩm: chỗ đọc dữ liệu BE nằm gọn trong `toProduct` / `toSku` / `toProductDetail` của `catalog.api.ts`.

### `usersApi` (FE-209, cần đăng nhập)

| Hàm | Endpoint | Ghi chú |
|---|---|---|
| `updateProfile({ fullName?, phone?, avatarUrl? })` | `PATCH /users/profile` | Chỉ gửi trường đã đổi; trả hồ sơ mới |
| `changePassword({ currentPassword, newPassword })` | `POST /users/change-password` | Sai mật khẩu hiện tại: 400 |
| `getAddresses()` / `createAddress(body)` / `updateAddress(id, body)` / `deleteAddress(id)` | `/users/addresses` | Mã tỉnh / quận / phường theo Tổng cục Thống kê, tên tra bằng `loadLocations()` (`api/locations.ts`) |

### `adminApi` (FE-215, FE-216, chỉ ADMIN)

| Hàm | Endpoint | Ghi chú |
|---|---|---|
| `listUsers({ search, status, role, sortBy, sortOrder, page, limit })` | `GET /admin/users` | Trả `{ items, meta }` |
| `getUser(id)`, `lockUser(id)`, `unlockUser(id)`, `deleteUser(id)` | `/admin/users/:id` | Không khoá / xoá được admin cuối cùng; SUSPENDED không khoá / mở được |
| `assignRole(id, roleCode)`, `revokeRole(id, roleCode)` | `/admin/users/:id/roles` | |
| `createCategory(body)`, `updateCategory(id, body)`, `deleteCategory(id)` | `/admin/categories` | Tối đa 3 cấp; còn sản phẩm / danh mục con thì không xoá được (409) |

## Làm mới dữ liệu local

Mở DevTools console và gõ `__resetMock()` để xóa mọi thay đổi trong localStorage, quay về seed ban đầu.

Ảnh sản phẩm nằm trong `public/mock-images/`, lấy từ bản thiết kế Stitch.
