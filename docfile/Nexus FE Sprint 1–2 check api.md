Nexus · Team 4 · Frontend

# Sprint 1 → 2: ai làm gì, gọi API nào, và check Network

Trang này có 3 phần. Phần 1 tóm tắt việc từng người. Phần 2 chỉ cách mở tab Network để xem một thao tác gọi những request nào. Phần 3 là checklist chung: mỗi người tự check màn của mình, chọn kết quả và ghi chú, cả nhóm mở link đều thấy. Mọi API có tiền tố `/api/v1`. Cập nhật 19/10/2026.

[1 · Tổng kết Sprint 1 → 2](#p1) [2 · Cách check Network](#p2) [3 · Checklist cả nhóm](#p3)

PHẦN 1

## Tổng kết Sprint 1 → Sprint 2 theo từng người

Sprint 1 lấy theo lịch sử commit trên `main`. Sprint 2 lấy theo issue GitLab (bấm mã để mở issue).

**12**task Sprint 2 đã xongFE-201 → 210, 215, 216

**2**task chưa làm (làm bằng mock được)FE-211, FE-212

**2**task chờ BackendFE-213, FE-214

### Công Thành

Khung FE, Landing, Home, tìm kiếm, sản phẩm, hồ sơ, Admin

#### Sprint 1

Khung

Dựng khung FE: lớp gọi API (http client, mock / real), router, layout, AuthProvider, trang lỗi, chuyển sang TypeScript

- POST/auth/refresh (mỗi lần mở trang)
- GET/auth/me (sau khi refresh thành công)

Issue 5

Landing page và các khối Home (lúc đó dùng mock)

- GET/auction/sessions?status=LIVE (dòng giá chạy, BE chưa có)

#### Sprint 2

[FE-201](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/1)

Component dùng chung: Pagination, EmptyState, Breadcrumb XongKhông gọi API

[FE-202](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/2)

Sửa class màu không sinh CSS XongKhông gọi API

[FE-205](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/5)

Trang tìm kiếm `/search` Xong

- GET/catalog/products?keyword&categoryId&minPrice&maxPrice&brand&sort&page&limit=20
- GET/catalog/categories

[FE-206](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/6)

Chi tiết sản phẩm `/product/:slug` Xong

- GET/catalog/products/:slug
- GET/catalog/products?categoryId&limit=6 (sản phẩm tương tự)
- POST/commerce/cart/items

[FE-207](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/7)

Danh mục 3 cấp, Home dùng dữ liệu thật `/home` Xong

- GET/catalog/categories
- GET/catalog/products?limit=8 (Featured) · ?sort=newest&limit=4 (New Arrivals)
- GET/auction/sessions?status=LIVE (BE chưa có)

[FE-209](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/9)

Hồ sơ, đổi mật khẩu, sổ địa chỉ `/account/profile` (nhận từ Nguyên) Xong

- PATCH/users/profile · POST/users/change-password
- GET/users/addresses · POST/users/addresses
- PATCH/users/addresses/:id · DELETE/users/addresses/:id

[FE-215](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/36)

Admin: quản lý người dùng `/admin/users` Xong

- GET/admin/users · /admin/users/:id
- PATCH/admin/users/:id/lock · /unlock
- POST/admin/users/:id/roles · DELETE/admin/users/:id/roles/:roleCode · /admin/users/:id

[FE-216](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/37)

Admin: quản lý danh mục `/admin/categories` Xong

- GET/admin/categories · POST/admin/categories
- PATCH/admin/categories/:id · DELETE/admin/categories/:id

### Trần Hải Nguyên

Đăng ký, quên mật khẩu, Google, giỏ hàng, chặn quyền

#### Sprint 1

Auth

Đăng ký, đăng xuất, quên mật khẩu 3 bước, popup đăng nhập chung, đăng nhập Google, Ghi nhớ đăng nhập, chuyển hướng khách

- POST/auth/register · /auth/logout · /auth/google
- POST/auth/forgot-password · /auth/verify-reset-otp · /auth/reset-password

#### Sprint 2

[FE-203](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/3)

Chặn route theo đăng nhập / role XongKhông gọi API riêng (dùng kết quả /auth/refresh + /auth/me lúc mở trang)

[FE-204](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/4)

Thêm vào giỏ, giỏ của khách, gộp giỏ khi đăng nhập Xong

- POST/commerce/cart/items { skuId, quantity }
- POST/auth/login kèm guestCartItems

[FE-208](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/8)

Trang giỏ hàng `/cart` Xong

- GET/commerce/cart
- PATCH/commerce/cart/items/:skuId · DELETE/commerce/cart/items/:skuId

### Thanh Thảo

Đăng nhập, đấu giá

#### Sprint 1

Auth

Trang đăng nhập, reCAPTCHA, thanh độ mạnh mật khẩu, sửa hết hạn OTP, mock khoá tài khoản

- POST/auth/login { email, password, captchaToken, rememberMe }

#### Sprint 2

[FE-210](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/10)

Socket.IO client + hook phòng đấu giá (giả lập) Xong

- SOCKET/auction: joinRoom, leaveRoom, bidPlaced, auctionTick, auctionEnded
- POST/auction/sessions/:id/bids

[FE-211](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/11)

Danh sách phiên đấu giá `/auctions` Chưa làmMock, BE làm GET /auction/sessions ở Sprint 3

[FE-212](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/12)

Phòng đấu giá `/auctions/:id` Chưa làmMock + hook FE-210

[FE-213](https://git.fsoft-academy.edu.vn/hcm26_cpl_nodejs_01/team4/nexus-ecommerce/nexus-ecommerce-frontend/-/issues/13)

Trang shop người bán `/shop/:id` Chờ BackendCần GET /catalog/products?sellerId=…

PHẦN 2

## Cách check một thao tác gọi những request nào

Ý tưởng: xoá sạch danh sách, làm đúng một thao tác, rồi đếm và mở từng request ra xem. So với cột "Phải gọi" trong checklist ở phần 3.

1. ### Chạy đúng môi trường
   - BE chạy ở cổng 3000, FE chạy `npm run dev` ở cổng 5173, file `.env.local` để chế độ real (không dùng mock).
   - Mở Chrome, bấm F12, chọn tab **Network**.
2. ### Bật 3 ô trên thanh Network
   - **Fetch/XHR**: chỉ hiện request gọi API, ẩn ảnh, CSS, JS.
   - **Preserve log**: giữ danh sách khi chuyển trang hoặc F5.
   - **Disable cache**: luôn tải mới, đếm cho đúng.
3. ### Xoá danh sách, làm đúng một thao tác
   - Bấm nút **Clear** (hình tròn gạch chéo 🚫) cho danh sách trống.
   - Làm đúng thao tác ghi trong checklist, ví dụ "bấm Add to cart". Những dòng hiện ra là các request của thao tác đó.
4. ### Đếm request
   - Có request không nằm trong cột "Phải gọi" → chọn **Dư request**.
   - Một request bị gọi 2 lần trở lên → cũng là **Dư request**, trừ trường hợp StrictMode ở bước dưới.
   - Thiếu request, sai method (POST thành PATCH) hoặc sai đường dẫn → chọn **Thiếu / sai**.
5. ### Lưu ý StrictMode: lúc mở trang có thể thấy 2 dòng giống hệt
   - Khi chạy `npm run dev`, React chạy mỗi lần tải dữ liệu 2 lần để dò lỗi. Hai dòng giống hệt nhau, cách nhau vài ms, lúc vừa mở trang: **không tính là dư**.
   - Muốn đếm chính xác: chạy `npm run build` rồi `npx vite preview --port 4173`, mở `localhost:4173`. Bản build không chạy 2 lần.
   - Bấm nút (Add to cart, Save…) thì không bị nhân đôi. Bấm 1 lần mà ra 2 request giống nhau là dư thật.
6. ### Bấm vào 1 request, xem tab Headers

   HeadersPayloadPreviewResponseInitiator

   Request URLhttp://localhost:5173/api/v1/commerce/cart/items Request MethodPOST Status Code201 Created —Request Headers AuthorizationBearer eyJhbGciOi… Content-Typeapplication/json Cookie… (trình duyệt tự gửi)

   Xem phần **General** (URL, method, status) và **Request Headers** (không phải Response Headers).
   - **Authorization: Bearer …**: có nghĩa là request gửi kèm "vé" đăng nhập. API cần đăng nhập (giỏ hàng, hồ sơ, admin) **phải có**. API công khai (catalog, đấu giá) và các API đăng nhập / đăng ký **không nên có**.
   - **Content-Type: application/json**: chỉ có khi request có body (POST, PATCH). GET, DELETE mà có dòng này là lạ.
   - **Cookie**: quan trọng với `/auth/refresh` và `/auth/logout` (cookie chứa refresh token). Các request khác không cần để ý.
7. ### Xem tab Payload: dữ liệu FE gửi lên

   HeadersPayloadPreviewResponseInitiator

   Request Payload{ "skuId": "8f2c…", "quantity": 2 }

   GET thì Payload hiện **Query String Parameters** (các tham số sau dấu `?`). POST / PATCH thì hiện **Request Payload** (body JSON).
   - So từng trường với cột Payload trong checklist. Có trường không nằm trong danh sách → **Dư trường**. Ghi tên trường vào ghi chú.
   - Tham số rỗng như `keyword=` hoặc `brand=` cũng tính là dư trường.
   - Để ý kiểu dữ liệu: `"quantity": 2` là số, `"quantity": "2"` là chuỗi (sai).
   - BE bật chế độ chặn trường lạ: gửi dư trường thường bị trả 400. Nên dư trường là lỗi thật, không phải chuyện nhỏ.
8. ### Xem Preview / Response: dữ liệu BE trả về
   - BE trả dạng `{ success, statusCode, message, data, meta }`. Dữ liệu chính nằm trong `data`.
   - Response có nhiều trường FE không dùng tới là việc của BE, không phải lỗi FE. Nếu thấy, ghi vào ghi chú, ví dụ "response sản phẩm trả cả mô tả dài ở trang danh sách".
9. ### Xem Initiator để biết ai gọi
   - Tab **Initiator** chỉ ra file đã gọi request, ví dụ `HomeSidebar.tsx`. Request dư thì ghi tên file vào ghi chú để biết ai sửa.
10. ### Ghi kết quả vào checklist (phần 3)
    - Chọn một ô: Đúng, Dư request, Dư trường, Thiếu / sai, hoặc Chưa check được.
    - Ghi chú ngắn, ví dụ: *"GET /catalog/categories gọi 3 lần, initiator CategoriesSection + HomeSidebar"*, rồi bấm **Lưu ghi chú**.

### Những thứ trông như lỗi nhưng là bình thường

- `POST /auth/refresh` trả **401** khi chưa đăng nhập: không có phiên để làm mới.
- `GET /auction/sessions` trả **404**: BE chưa làm API đấu giá, giao diện hiện Coming soon.
- Hai dòng giống hệt lúc mở trang khi chạy `npm run dev` (StrictMode, bước 5).
- Request tới `google.com` (reCAPTCHA, đăng nhập Google): không phải API của mình.
- `/data/vn-locations.json`: file tỉnh / quận / phường có sẵn trong FE, không qua BE.
- Sau mỗi lần thêm / sửa / xoá trong giỏ có thêm `GET /commerce/cart`: cố ý, để lấy giỏ mới cập nhật icon giỏ.

### Không dán token vào ghi chú

- Giá trị sau chữ `Bearer` và giá trị `Cookie` là vé đăng nhập. Ai có nó là vào được tài khoản.
- Ghi "có Bearer" hoặc "không có Bearer" là đủ. Đừng chụp màn hình phần đó gửi nhóm chat.
- Cũng không dán mật khẩu, email thật của người khác vào ghi chú: ai mở link cũng đọc được.

PHẦN 3

## Checklist cả nhóm

Mỗi thẻ là một thao tác: làm theo, so với cột "Phải gọi", rồi chọn kết quả. Kết quả và ghi chú lưu chung, ai mở link cũng thấy, kèm tên người cập nhật cuối. Đường dẫn bỏ tiền tố `/api/v1`.

Đang kết nối nơi lưu kết quả…

Nguồn: issue Sprint 1–2 trên GitLab nexus-ecommerce-frontend và code trên nhánh main (19/10/2026). Request mong đợi lấy từ `src/api/*.ts`.