# Mock API cho Sprint 1

Dùng để làm và demo giao diện khi Backend chưa xong. Component **không gọi mock trực tiếp**, chỉ import từ `@/api`:

```js
import { authApi, landingApi } from '@/api'
```

Mỗi module API có 2 bản cùng tên hàm và cùng kiểu trả về:

- `api/mock/*.mock.js`: dữ liệu giả, giả lập đúng response và mã lỗi của API doc
- `api/*.api.js`: gọi Backend thật

Đổi giữa hai bản bằng `VITE_API_MODE` trong `.env.local`. Code component không phải sửa.

## Cài đặt

1. Copy `.env.example` thành `.env.local`.
2. Chọn nguồn dữ liệu:
   - **Không dùng mockapi.io:** để trống `VITE_MOCKAPI_URL`. Mọi dữ liệu đọc từ `src/api/mock/seed/`, thay đổi (đăng ký, đổi mật khẩu...) lưu trong localStorage của trình duyệt. Chạy được ngay, không cần mạng.
   - **Dùng mockapi.io:** làm theo mục bên dưới để cả team dùng chung một bộ dữ liệu, ví dụ tài khoản người này đăng ký thì người kia đăng nhập được.
3. `npm run dev`

## Tạo resource trên mockapi.io

> Gói free của mockapi.io chỉ cho **2 resource** mỗi project, và **phải khai báo kiểu cho từng field trong Schema** thì dữ liệu dán vào mới giữ đủ trường. Team đang dùng `users` + `products`; các resource còn lại app tự đọc seed trong repo.

1. Tạo project trên https://mockapi.io, đặt API prefix là `/api/v1`.
2. Tạo 2 resource có tên **đúng y** như sau. Ở phần **Schema**, thêm từng field với kiểu tương ứng (cột giữa chọn kiểu, **không** để `Faker.js`). Field `id` giữ mặc định.

   **`users`** (dán `api/mock/seed/users.json`)

   | Kiểu | Field |
   |---|---|
   | String | `email`, `password`, `fullName`, `phoneNumber`, `identityNumber`, `gender`, `dateOfBirth`, `address`, `avatarUrl`, `status`, `trustLevel`, `lockedUntil`, `createdAt` |
   | Array | `roles` |
   | Number | `reputationScore`, `failedLoginAttempts` |

   **`products`** (dán `api/mock/seed/products.json`)

   | Kiểu | Field |
   |---|---|
   | String | `slug`, `name`, `imageUrl`, `categoryId`, `status`, `createdAt` |
   | Number | `price`, `originalPrice`, `discountPercent`, `rating`, `reviewCount`, `soldCount`, `availableQuantity`, `dealSoldPercent` |
   | Boolean | `freeShipping`, `isFeatured`, `isDeal`, `isNew` |
   | Object | `seller` |

   Cách dán: mở resource, chọn **Data**, xóa dữ liệu mẫu, dán toàn bộ nội dung file JSON, rồi lưu. mockapi có thể đổi `id` thành `1`, `2`, `3`..., code không phụ thuộc dạng id nên không sao.
3. Mở thử `https://<project>.mockapi.io/api/v1/users` và `.../products` trên trình duyệt, kiểm tra các field còn đủ (ví dụ `roles`, `seller.shopName`). Thiếu field nào thì thêm vào Schema rồi dán lại.
4. Điền vào `.env.local` (mỗi người tự tạo, dùng chung một URL):
   ```
   VITE_MOCKAPI_URL=https://<project>.mockapi.io/api/v1
   VITE_MOCKAPI_RESOURCES=users,products
   ```
   Resource nào không có trong danh sách thì vẫn đọc seed trong repo. Nếu resource trên mockapi đặt tên khác, ghi dạng `users:user` (tên trong code : tên trên mockapi). Project hiện tại của team dùng `VITE_MOCKAPI_RESOURCES=users:user,products`. Sửa `.env.local` xong phải tắt và chạy lại `npm run dev`.

> ⚠️ Project mockapi.io ai có link cũng đọc được, và mật khẩu trong mock lưu dạng chữ thường. **Không nhập mật khẩu thật** khi test.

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

Luật validate nằm ở `utils/validators.js`, form có thể dùng lại để báo lỗi ngay khi nhập.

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

Định dạng giá và đồng hồ: `utils/format.js` (`formatVND`, `formatCountdown`, `secondsUntil`).

## Làm mới dữ liệu local

Mở DevTools console và gõ `__resetMock()` để xóa mọi thay đổi trong localStorage, quay về seed ban đầu.

Ảnh sản phẩm nằm trong `public/mock-images/`, lấy từ bản thiết kế Stitch.
