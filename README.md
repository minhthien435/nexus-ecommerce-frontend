# Nexus E-commerce Frontend

Frontend của Nexus: sàn thương mại điện tử kèm đấu giá trực tuyến. Dùng React 19, Vite và React Router 7, viết bằng JavaScript, style bằng CSS thuần với design token.

## Chạy dự án

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
npm run dev                  # http://localhost:5173
```

Mặc định app chạy với **mock API**, không cần Backend. Tài khoản demo và cách dùng mockapi.io xem ở [src/api/mock/README.md](src/api/mock/README.md).

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy dev server |
| `npm run build` | Build production vào `dist/` |
| `npm run preview` | Chạy thử bản build |
| `npm run lint` | Kiểm tra code bằng oxlint (tự chạy trước mỗi commit) |

## Cấu trúc thư mục

```
src/
├── api/                    ← TOÀN BỘ việc gọi API nằm ở đây, không để ở chỗ khác
│   ├── index.js            ← cửa vào duy nhất: import { authApi, landingApi } from '@/api'
│   ├── endpoints.js        ← mọi URL endpoint
│   ├── auth.api.js         ← gọi BE thật, mỗi module BE một file
│   ├── landing.api.js
│   ├── client/             ← http client (gắn token, tự refresh khi 401), ApiError, tokenStore
│   └── mock/               ← bản mock của từng module + dữ liệu seed
├── app/                    ← App.jsx và router.jsx (khai báo route)
├── assets/                 ← ảnh, icon import trong code
├── components/
│   ├── common/             ← dùng chung: Logo, Section (tiêu đề + trạng thái lỗi/rỗng), PagePlaceholder
│   ├── layout/             ← MainLayout, AuthLayout, Header, Footer
│   ├── landing/            ← các section của Landing Page
│   ├── product/            ← ProductCard (+ skeleton)
│   ├── auction/            ← AuctionCard, CountdownChip
│   └── auth/               ← form và thành phần của Login / Register / Forgot password
├── constants/              ← ROUTES và các hằng số khác
├── contexts/               ← React Context (AuthProvider, ToastProvider)
├── hooks/                  ← custom hook: useAuth, useToast, useAsync, useCountdown, useShopActions
├── pages/                  ← mỗi route một trang, chỉ ghép các component lại
│   ├── landing/
│   ├── auth/
│   └── errors/
├── styles/index.css        ← design token (màu, font, bo góc) + style chung (.btn, .container...)
├── utils/                  ← hàm thuần: format giá, đồng hồ, validators
└── main.jsx
public/mock-images/         ← ảnh sản phẩm cho mock data
public/videos/              ← video hero đã nén (MP4 + WebM + ảnh poster)
```

## Quy tắc gọi API (bắt buộc)

1. **Component, page, hook không gọi `fetch` hay `axios` trực tiếp.** Mọi lời gọi đi qua `@/api`:
   ```js
   import { authApi, ApiError } from '@/api'
   ```
2. **Không viết cứng URL.** Mọi đường dẫn nằm trong [src/api/endpoints.js](src/api/endpoints.js).
3. **Mỗi module Backend có 2 file cùng tên hàm và cùng kiểu trả về:**
   - `api/xxx.api.js` gọi BE thật
   - `api/mock/xxx.mock.js` trả dữ liệu giả

   Chọn bản nào là việc của `api/index.js`, theo biến `VITE_API_MODE`.
4. **Kiểu trả về thống nhất:**
   - Hàm trả **dữ liệu đã bóc envelope** (`res.data`), không trả cả `{ success, data }`.
   - Danh sách trả `{ items, meta }`.
   - Lỗi ném ra `ApiError` có `statusCode`, `errorCode`, `message` và `fieldErrors`. `fieldErrors` có dạng `{ email: '...' }`, dùng để gắn lỗi vào form.
5. **Access token chỉ nằm trong bộ nhớ** (`tokenStore`), không lưu vào localStorage. Refresh token do BE gửi qua HTTP-Only cookie. Phần gắn token và tự refresh khi gặp 401 đã có sẵn trong `api/client/http.js`.

### Thêm một API mới

Ví dụ module `cart`:

1. Thêm URL vào `ENDPOINTS.cart` trong `endpoints.js`.
2. Tạo `api/cart.api.js`, mỗi endpoint một hàm:
   ```js
   export async function getMyCart() {
     const { data } = await http.get(ENDPOINTS.cart.root)
     return data
   }
   ```
3. Tạo `api/mock/cart.mock.js` với **đúng tên hàm đó**, dùng `resource()` và `mockDelay()` trong `api/mock/store.js`.
4. Đăng ký trong `api/index.js`:
   ```js
   export const cartApi = pick(cartMock, cartReal)
   ```
5. Ở component: `import { cartApi } from '@/api'`.

## Quy tắc code

- **Đặt tên file:**
  - Component: `PascalCase.jsx`, CSS đi kèm cùng tên (`HeroSection.jsx` + `HeroSection.css`).
  - Hook: `useXxx.js`.
  - Các file khác: `camelCase.js`.
- **Import bằng alias `@/`** (trỏ tới `src/`), ví dụ `import { ROUTES } from '@/constants/routes'`. Tránh `../../..`.
- **Không viết cứng đường dẫn trang**, dùng `ROUTES.login`, `ROUTES.product(slug)`... Chuyển trang bằng `<Link>` hoặc `useNavigate()` của `react-router`.
- **CSS:**
  - Dùng biến trong `styles/index.css` (`var(--color-action)`, `var(--radius)`...), không viết cứng mã màu.
  - Class đặt theo tên component: `.hero__title`, `.site-header__nav`.
  - Nút dùng class có sẵn: `.btn .btn-primary`, `.btn-secondary`, `.btn-sm`.
- **Design** theo `design.md` và các màn hình Stitch:
  - Flat, không gradient, không glass, không shadow lớn.
  - Bo góc 4px, font Inter.
  - Giá hiển thị bằng `formatVND()`.
- **Mỗi màn hình có đủ trạng thái loading, rỗng và lỗi.**
- **Responsive 3 mức:** desktop 1440px, tablet 768px, mobile 375px.

### Thêm trang mới

1. Thêm đường dẫn vào `constants/routes.js`.
2. Tạo `pages/<nhóm>/<Tên>Page.jsx`. Trang chỉ ghép các component, logic để trong component hoặc hook.
3. Khai báo route trong `app/router.jsx`, dưới `MainLayout` hoặc `AuthLayout`.

### Gọi API trong component

```js
import { landingApi } from '@/api'
import { useAsync } from '@/hooks/useAsync'

const { data, error, loading, reload } = useAsync(() => landingApi.getAuctions({ limit: 5 }), [])
```

Mỗi danh sách cần đủ 3 trạng thái: skeleton khi `loading`, `<SectionError onRetry={reload} />` khi lỗi, `<SectionEmpty />` khi rỗng. Xem mẫu ở `components/landing/LiveAuctionsSection.jsx`.

### Thông báo (toast)

```js
import { useToast } from '@/hooks/useToast'
const { showToast } = useToast()
showToast({ type: 'success', title: 'Account created', message: 'Welcome to Nexus' }) // type: success | error | info
```

### Icon

Dùng Material Symbols: `<span className="material-symbols-outlined">gavel</span>`. Để trang nhẹ, `index.html` chỉ tải các icon đang dùng: thêm icon mới thì thêm tên vào tham số `icon_names` (giữ thứ tự a-z).

### Trạng thái đăng nhập

```js
import { useAuth } from '@/hooks/useAuth'
const { user, status, login, logout } = useAuth() // status: 'loading' | 'authenticated' | 'guest'
```

`login()` và `logout()` đã gọi API và cập nhật trạng thái cho toàn app. Header tự đổi giữa nút "Log in / Register" và "Hi, tên / Log out".

## Git

- **Commit theo Conventional Commits** (commitlint sẽ chặn nếu sai). Ví dụ:
  ```
  feat(auth): add register form
  fix(landing): countdown not stopping at zero
  ```
  Các type hợp lệ: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- **Trước mỗi commit, husky tự chạy `npm run lint`.**
- **Tên nhánh** (đề xuất): `feature/issue-<số>-<mô-tả-ngắn>`, ví dụ `feature/issue-1-register`. Tạo Merge Request vào `main`.
- **Không commit `.env.local`.**

## Sprint 1: ai làm ở đâu

| Issue | Việc | File bắt đầu |
|---|---|---|
| 1 | Đăng ký | `pages/auth/RegisterPage.jsx`, form trong `components/auth/`, gọi `authApi.register`, validate bằng `utils/validators.js` |
| 2 | Đăng xuất | `logout()` trong `contexts/AuthProvider.jsx` (đã có), nút ở `components/layout/Header.jsx` |
| 3 | Đăng nhập | `pages/auth/LoginPage.jsx`, dùng `login()` từ `useAuth()` |
| 4 | Quên mật khẩu | `pages/auth/ForgotPasswordPage.jsx`, gọi `authApi.forgotPassword` → `verifyResetOtp` → `resetPassword` |
| 5 | Landing Page | `pages/landing/LandingPage.jsx` + các section trong `components/landing/`, gọi `landingApi` |

Trong mỗi file trang đã có comment TODO ghi rõ API cần gọi và các lỗi cần xử lý.
