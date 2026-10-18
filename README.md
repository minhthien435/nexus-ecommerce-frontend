# Nexus E-commerce Frontend

Frontend của Nexus: sàn thương mại điện tử kèm đấu giá trực tuyến. Dùng React 19, Vite và React Router 7, viết bằng **TypeScript**, style bằng **Tailwind CSS v4** với design token của dự án.

## Chạy dự án

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
npm run dev                  # http://localhost:5173
```

Mặc định app chạy với **mock API**, không cần Backend. Tài khoản demo xem ở [src/api/mock/README.md](src/api/mock/README.md).

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy dev server |
| `npm run build` | Kiểm tra kiểu TypeScript rồi build production vào `dist/` |
| `npm run typecheck` | Chỉ kiểm tra kiểu TypeScript (`tsc -b`), không build |
| `npm run preview` | Chạy thử bản build |
| `npm run lint` | Kiểm tra code bằng oxlint (tự chạy trước mỗi commit) |

## Cấu trúc thư mục

```
src/
├── api/                    ← TOÀN BỘ việc gọi API nằm ở đây, không để ở chỗ khác
│   ├── index.ts            ← cửa vào duy nhất: import { authApi, landingApi } from '@/api'
│   ├── endpoints.ts        ← mọi URL endpoint
│   ├── auth.api.ts         ← gọi BE thật, mỗi module BE một file
│   ├── landing.api.ts
│   ├── client/             ← http client (gắn token, tự refresh khi 401), ApiError, tokenStore
│   └── mock/               ← bản mock của từng module + dữ liệu seed
├── app/                    ← App.tsx và router.tsx (khai báo route)
├── assets/                 ← ảnh, icon import trong code
├── components/
│   ├── common/             ← dùng chung: Logo, Icon, Badge, Marquee (dải chạy chữ), Section, PagePlaceholder
│   ├── layout/             ← LandingLayout, MainLayout, AuthLayout, Header, Footer, MobileTabBar
│   ├── landing/            ← các phần của Landing page (hero, banner trượt, dải chạy chữ, tính năng...)
│   ├── home/               ← các mục của Home page (đấu giá, sản phẩm, flash deals, người bán...)
│   ├── product/            ← ProductCard (+ skeleton)
│   ├── auction/            ← AuctionCard, CountdownChip
│   └── auth/               ← form và thành phần của Login / Register / Forgot password
├── constants/              ← ROUTES, business.ts (quy tắc nghiệp vụ BR-01..BR-05: role, cấp uy tín, trạng thái)
├── contexts/               ← React Context (AuthProvider, ToastProvider)
├── hooks/                  ← custom hook: useAuth, useToast, useAsync, useCountdown, useShopActions
├── pages/                  ← mỗi route một trang, chỉ ghép các component lại
│   ├── landing/            ← "/" giới thiệu Nexus (khách chưa đăng nhập)
│   ├── home/               ← "/home" trang mua sắm (đăng nhập xong về đây)
│   ├── auth/
│   └── errors/
├── types/index.ts          ← kiểu dữ liệu dùng chung: User, Product, Auction, ApiEnvelope...
├── styles/index.css        ← chỉ nạp Tailwind (vài dòng @import), không viết style ở đây
├── lib/utils.ts            ← hàm cn() ghép class (shadcn/ui)
├── utils/                  ← hàm thuần: format giá, đồng hồ, validators
├── vite-env.d.ts           ← khai báo kiểu cho biến môi trường VITE_*
└── main.tsx
public/mock-images/         ← ảnh sản phẩm cho mock data
public/videos/              ← video hero đã nén (MP4 + WebM + ảnh poster)
```

## Quy tắc gọi API (bắt buộc)

1. **Component, page, hook không gọi `fetch` hay `axios` trực tiếp.** Mọi lời gọi đi qua `@/api`:
   ```js
   import { authApi, ApiError } from '@/api'
   ```
2. **Không viết cứng URL.** Mọi đường dẫn nằm trong [src/api/endpoints.ts](src/api/endpoints.ts).
3. **Mỗi module Backend có 2 file cùng tên hàm và cùng kiểu trả về:**
   - `api/xxx.api.ts` gọi BE thật
   - `api/mock/xxx.mock.ts` trả dữ liệu giả

   Chọn bản nào là việc của `api/index.ts`, theo biến `VITE_API_MODE`.
4. **Kiểu trả về thống nhất:**
   - Hàm trả **dữ liệu đã bóc envelope** (`res.data`), không trả cả `{ success, data }`.
   - Danh sách trả `{ items, meta }`.
   - Lỗi ném ra `ApiError` có `statusCode`, `errorCode`, `message` và `fieldErrors`. `fieldErrors` có dạng `{ email: '...' }`, dùng để gắn lỗi vào form.
5. **Access token chỉ nằm trong bộ nhớ** (`tokenStore`), không lưu vào localStorage. Refresh token do BE gửi qua HTTP-Only cookie. Phần gắn token và tự refresh khi gặp 401 đã có sẵn trong `api/client/http.js`.

### Thêm một API mới

Ví dụ module `cart`:

1. Thêm URL vào `ENDPOINTS.cart` trong `endpoints.ts`.
2. Tạo `api/cart.api.ts`, mỗi endpoint một hàm:
   ```ts
   export async function getMyCart() {
     const { data } = await http.get<Cart>(ENDPOINTS.cart.root) // Cart khai báo trong src/types
     return data
   }
   ```
3. Tạo `api/mock/cart.mock.ts` với **đúng tên hàm đó**, dùng `resource()` và `mockDelay()` trong `api/mock/store.ts`.
4. Đăng ký trong `api/index.ts`:
   ```ts
   export const cartApi = pick(cartMock, cartReal)
   ```
   `pick` bắt hàm real phải cùng chữ ký với hàm mock: lệch kiểu là TypeScript báo lỗi ngay.
5. Ở component: `import { cartApi } from '@/api'`.

## Quy tắc code

- **Đặt tên file:**
  - Component: `PascalCase.tsx`. Style viết thẳng bằng class Tailwind trong JSX, không tạo file `.css` riêng.
  - Hook: `useXxx.ts`.
  - Các file khác: `camelCase.ts`.
- **TypeScript (chế độ `strict`):**
  - Kiểu dùng chung đặt trong `src/types/index.ts`, import bằng `import type { Product } from '@/types'`. Kiểu chỉ dùng trong một file thì khai báo ngay trong file đó.
  - Props của component khai báo bằng `interface XxxProps` ngay trên component.
  - Không dùng `any`. Lỗi bắt trong `catch` có kiểu `unknown`, đổi sang `ApiError` bằng `toApiError(e)` từ `@/api`.
  - Form Formik: khai báo kiểu giá trị form (`interface LoginValues`) và dùng `FormikHelpers<LoginValues>` cho hàm submit.
  - Chạy `npm run typecheck` trước khi tạo Merge Request.
- **Không bao giờ hiện lỗi kỹ thuật ra giao diện** (ví dụ `property phoneNumber should not exist`, lỗi 500, stack trace):
  - Lỗi trong `catch` luôn đổi bằng `toApiError(e)` rồi hiện `error.message` hoặc `error.fieldErrors`. Hai giá trị này đã được lọc trong `api/client/errors.ts`.
  - Không hiện `error.detail`, `e.message` của lỗi JavaScript hay nguyên payload từ server. Câu gốc chỉ in ra console khi chạy dev.
  - Trang bị lỗi lúc chạy sẽ hiện `RouteErrorPage` (đã gắn `errorElement` trong router), không hiện màn hình lỗi mặc định.
- **Import bằng alias `@/`** (trỏ tới `src/`), ví dụ `import { ROUTES } from '@/constants/routes'`. Tránh `../../..`.
- **Không viết cứng đường dẫn trang**, dùng `ROUTES.login`, `ROUTES.product(slug)`... Chuyển trang bằng `<Link>` hoặc `useNavigate()` của `react-router`.
- **Style bằng Tailwind CSS v4**, cấu hình ở [tailwind.config.ts](tailwind.config.ts) (nạp bằng `@config` trong `styles/index.css`):
  - Màu, font, mốc màn hình, animation: khai báo trong `theme.extend` của config. Không viết CSS vào `index.css`.
  - Dùng màu của dự án, không viết cứng mã màu: `bg-brand`, `bg-action`, `text-price`, `bg-amber`, `text-ink` (chữ chính), `text-muted` (chữ phụ), `border-line` (viền), `bg-canvas` (nền trang), `bg-surface`, `text-success`, `text-danger`.
  - Bo góc 4px: `rounded`. Viền: `border border-line` (Tailwind v4 mặc định viền màu chữ, nên luôn ghi màu viền).
  - Mốc màn hình mobile-first: `xs` > 480px, `sm` > 640px (tablet), `md` > 900px, `lg` > 1100px (desktop). Ví dụ `grid-cols-2 sm:grid-cols-4 lg:grid-cols-5`.
  - Khung nội dung: `page-container` (rộng tối đa 1280px, lề 16px). Class chung khác: `icon`, `skeleton`, `live-dot` (khai báo trong plugin của config).
  - Ghép class có điều kiện bằng `cn()` trong `lib/utils.ts`: `cn('rounded border', active && 'border-action')`. Class sau thắng class trước cùng loại.
  - Component dùng chung: `Section`, `CardGrid`, `SectionLink`, `SectionEmpty`, `SectionError` (common/Section.tsx), `Badge`, `Icon`, `ProductCard`, `AuctionCard`, `CountdownChip`, `Pagination`, `Breadcrumb`, `EmptyState` (xem [Component dùng chung](#component-dùng-chung) bên dưới).
  - Không bật preflight (reset CSS) của Tailwind; lớp nền tối giản (body, button, img...) nằm trong plugin của config.
- **Component UI cơ bản dùng [shadcn/ui](https://ui.shadcn.com)** (nằm ở `components/ui`, cấu hình ở `components.json`):
  - Nút: `<Button>`, `<Button variant="secondary">`, `size="sm"` / `"lg"`. Bọc link: `<Button asChild><Link to={ROUTES.home}>Home</Link></Button>`.
  - Thêm component: `npx shadcn@latest add <tên>`, rồi chỉnh màu / bo góc cho khớp DESIGN.md (màu shadcn như `bg-primary`, `border-input` đã trỏ về token dự án trong config).
  - Nếu CLI sinh `import { cn } from "cn"` và cài gói `cn`: đổi lại thành `import { cn } from '@/lib/utils'` rồi `npm uninstall cn`.
- **Design** theo `design.md` và các màn hình Stitch:
  - Flat, không gradient, không glass, không shadow lớn.
  - Bo góc 4px, font Inter.
  - Giá hiển thị bằng `formatVND()`.
- **Mỗi màn hình có đủ trạng thái loading, rỗng và lỗi.**
- **Responsive 3 mức:** desktop 1440px, tablet 768px, mobile 375px.

### Component dùng chung

Nằm trong `components/common`, dựng trên shadcn/ui (`components/ui`). Dùng lại, không tự viết bản riêng.

```tsx
import Pagination from '@/components/common/Pagination'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'

// Phân trang: nhận thẳng meta của API (page, totalPages, hasNextPage). Chỉ có 1 trang thì tự ẩn.
<Pagination meta={data.meta} onPageChange={(page) => setParams({ ...params, page })} />

// Đường dẫn trang: mục cuối là trang hiện tại, không cần `to`.
<Breadcrumb items={[{ label: 'Home', to: ROUTES.home }, { label: 'Electronics', to: ROUTES.search }, { label: product.name }]} />

// Không có dữ liệu: icon (Material Symbols), tiêu đề, mô tả và nút gợi ý (tuỳ chọn).
<EmptyState
  icon="search"
  title="No products found"
  description="Try a different keyword or clear the filters."
  action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
/>
```

| Component | Props | Ghi chú |
|---|---|---|
| `Pagination` | `meta`, `onPageChange(page)`, `className?` | Hiện trang đầu, trang cuối và 1 trang mỗi bên trang hiện tại; mobile ẩn chữ Previous / Next |
| `Breadcrumb` | `items: { label, to? }[]`, `className?` | Mục cuối cắt bớt chữ nếu quá dài |
| `EmptyState` | `title`, `icon?`, `description?`, `action?`, `className?` | Cho cả trang hoặc khối lớn. Mục nhỏ trong Home dùng `SectionEmpty` |

### Thêm trang mới

1. Thêm đường dẫn vào `constants/routes.ts`.
2. Tạo `pages/<nhóm>/<Tên>Page.tsx`. Trang chỉ ghép các component, logic để trong component hoặc hook.
3. Khai báo route trong `app/router.tsx`, dưới `MainLayout` hoặc `AuthLayout`.

### Gọi API trong component

```ts
import { landingApi } from '@/api'
import { useAsync } from '@/hooks/useAsync'

const { data, error, loading, reload } = useAsync(() => landingApi.getAuctions({ limit: 5 }), [])
```

Mỗi danh sách cần đủ 3 trạng thái: skeleton khi `loading`, `<SectionError onRetry={reload} />` khi lỗi, `<SectionEmpty />` khi rỗng. Xem mẫu ở `components/home/LiveAuctionsSection.tsx`.

### Thông báo (toast)

```ts
import { useToast } from '@/hooks/useToast'
const { showToast } = useToast()
showToast({ type: 'success', title: 'Account created', message: 'Welcome to Nexus' }) // type: success | error | info
```

### Icon

Dùng component `Icon`: `<Icon name="gavel" className="text-[18px] text-action" />` (chỉnh cỡ bằng `text-[..px]`). Để trang nhẹ, `index.html` chỉ tải các icon đang dùng: thêm icon mới thì thêm tên vào tham số `icon_names` (giữ thứ tự a-z).

### Quy tắc nghiệp vụ (business-rules-nexus.docx)

Các quy tắc FE cần dùng nằm trong `constants/business.ts`, không gõ cứng chuỗi ở component:

- **Role (BR-01):** `BUYER`, `SELLER`, `STAFF`, `ADMIN`. Chỉ `BUYER` được đặt giá.
- **Cấp uy tín (BR-02):** `VIP` (90–100), `TRUSTED` (80–89), `STANDARD` (50–79, tối đa 20.000.000₫/phiên), `RESTRICTED` (30–49, tối đa 5.000.000₫/phiên), `UNTRUSTED` (0–29, cấm đấu giá). Kiểm tra bằng `checkBidEligibility(user, amount)`.
- **Trạng thái sản phẩm (BR-03):** `ACTIVE`, `OUT_OF_STOCK` (vẫn hiện, khoá nút mua), `DRAFT` và `ARCHIVED` (ẩn với người mua). Xem `utils/product.ts`.
- **Trạng thái đấu giá (BR-05):** `SCHEDULED`, `LIVE`, `PAUSED`, `ENDED`, `SETTLED`, `FAILED`.

FE kiểm tra để báo lỗi sớm cho người dùng; BE vẫn là nơi kiểm tra cuối cùng.

### Trạng thái đăng nhập

```ts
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
| 1 | Đăng ký | `pages/auth/RegisterPage.tsx`, form trong `components/auth/`, gọi `authApi.register`, validate bằng `utils/validators.ts` |
| 2 | Đăng xuất | `logout()` trong `contexts/AuthProvider.tsx` (đã có), nút ở `components/layout/Header.tsx` |
| 3 | Đăng nhập | `pages/auth/LoginPage.tsx`, dùng `login()` từ `useAuth()` |
| 4 | Quên mật khẩu | `pages/auth/ForgotPasswordPage.tsx`, gọi `authApi.forgotPassword` → `verifyResetOtp` → `resetPassword` |
| 5 | Landing page + Home page | `pages/landing/LandingPage.tsx` (`/`, layout `LandingLayout`) và `pages/home/HomePage.tsx` (`/home`, layout `MainLayout`), các phần trong `components/landing/` và `components/home/`, gọi `landingApi` |

Trong mỗi file trang đã có comment TODO ghi rõ API cần gọi và các lỗi cần xử lý.
