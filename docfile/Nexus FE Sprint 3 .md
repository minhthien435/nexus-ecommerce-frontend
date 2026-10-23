Nexus · Team 4 · Frontend

# Sprint 3: phân công FE, API và trạng thái

Phân công lấy đúng theo issue Sprint 3 trên GitLab (FE-301 → FE-309). Mỗi task ghi route, API theo kế hoạch Backend và biên bản thống nhất FE-BE ngày 23/10, cùng trạng thái hiện tại. Mọi API có tiền tố `/api/v1`.

[Lịch 2 tuần](#lich) [Phân công](#tong) [Đã có sẵn](#co-san) [Công Thành](#thanh) [Trần Hải Nguyên](#nguyen) [Thanh Thảo](#thao) [Cách làm trước](#chuan-bi) [BE đã chốt](#hoi-be)

## Lịch 2 tuần, khớp với Backend

FE làm giao diện bằng dữ liệu giả ngay từ đầu tuần. Khi BE báo xong API thì chuyển sang chế độ real và sửa chỗ lệch.

Tuần 1 · Sprint 3.1

### Đặt hàng, đơn hàng, thanh toán Stripe

24/10 – 30/10/2026

1. **24/10**Thành xong FE-301 StaffLayout (đã có). Lớp API dùng chung đã có trên main.
2. **25–27/10**Làm giao diện bằng dữ liệu mẫu: Checkout (FE-304), Stripe (FE-305), Seller sản phẩm (FE-302), danh sách phiên (FE-307).
3. **27–28/10**BE ghép toàn trình đặt hàng → Stripe → PAID. FE bắt đầu chuyển sang real.
4. **29–30/10**Ghép thật, sửa chỗ lệch dữ liệu, test luồng mua bằng thẻ Stripe test.

Tuần 2 · Sprint 3.2

### Đấu giá realtime, Socket.IO, chống bắn tỉa

31/10 – 06/11/2026

1. **31/10–02/11**Phòng đấu giá và form đặt giá (FE-307, FE-308), quản lý phiên của Seller (FE-309), tồn kho (FE-303).
2. **03–04/11**BE nối Socket với lõi đặt giá. FE ghép socket thật, thử 2 tab đặt giá cùng lúc.
3. **05/11**BE chạy thử tải 100+ kết nối. FE sửa lỗi, kiểm tra gia hạn 30s/60s.
4. **06/11**Sprint Review: demo mua hàng và đấu giá.

## Phân công chính thức (GitLab, milestone Sprint 3)

Lấy đúng theo issue #15 → #23 trên GitLab. Cột trạng thái tính tới 23/10/2026. Bấm mã task để xuống chi tiết.

| Người | Task | Trạng thái |
| --- | --- | --- |
| **Công Thành** | [FE-301](#FE-301) StaffLayout cho Seller / Admin / Support (làm trước) | Đã làm |
| [FE-302](#FE-302) Seller: quản lý sản phẩm | Chưa làm |  |
| [FE-303](#FE-303) Seller: tồn kho | Chưa làm |  |
| **Trần Hải Nguyên** | [FE-304](#FE-304) Trang thanh toán (Checkout) | Chưa làm API có sẵn |
| [FE-305](#FE-305) Thanh toán Stripe và trang kết quả | Chưa làm API, route có sẵn |  |
| [FE-306](#FE-306) Đơn của tôi và chi tiết đơn | Có sẵn trên main cần xem lại |  |
| **Thanh Thảo** | [FE-307](#FE-307) Nối phòng đấu giá và danh sách với BE thật (realtime) | Chưa làm |
| [FE-308](#FE-308) Form đặt giá | Chưa làm |  |
| [FE-309](#FE-309) Seller: tạo và quản lý phiên đấu giá | Phần tạo phiên có sẵn |  |

Hai trang **Đơn của tôi / chi tiết đơn** (FE-306) và **form tạo phiên** (một phần FE-309) đã được làm sẵn và push lên `main` trước khi đối chiếu GitLab. Nguyên và Thảo nhận lại để xem, sửa tiếp theo tiêu chí của issue, không cần làm từ đầu.

## Đã có sẵn trên main cho cả nhóm

Không thuộc riêng issue nào, dùng chung cho FE-304 → FE-309.

| Thứ | Ở đâu | Dùng cho |
| --- | --- | --- |
| `ordersApi`: `listOrders`, `getOrder`, `cancelOrder`, `checkout` | `src/api/orders.api.ts` | FE-304, FE-306 |
| `paymentsApi.createStripeIntent({ checkoutSessionId } \| { orderId })` | `src/api/payments.api.ts` | FE-305 |
| `sellerApi`: `getMyProducts` (`?sellerId=`), `createAuction` | `src/api/seller.api.ts` | FE-302, FE-309 |
| Kiểu `Order`, `CheckoutResult`, `CreateAuctionBody`… theo biên bản BE 23/10 | `src/types/index.ts` | Cả nhóm |
| Đường dẫn mới: `/commerce/orders/*`, Stripe, `/auctions/*` | `src/api/endpoints.ts` | Cả nhóm |
| Tên sự kiện socket mới (`joinAuction`, `bid:placed`…) | `src/constants/socketEvents.ts` | FE-307, FE-308 |
| Dữ liệu mẫu khi BE chưa có API (chỉ khi chạy dev, có nhãn "Sample data") | `withSampleFallback` trong `src/api/index.ts` | Làm giao diện trước khi BE xong |
| Khối đấu giá Home / Landing gọi `GET /auctions` | `LiveAuctionsSection`, `HomeSidebar`, `BidTicker` | FE-307 |

## Công Thành

Khung nhân viên, Seller: sản phẩm và tồn kho

FE-301Issue #15 · làm trước

### Xây dựng StaffLayout cho Seller / Admin / Support Đã làm

Route

`/seller/*` (SELLER, ADMIN), `/admin/*` (ADMIN), `/support/*` (STAFF, ADMIN). Sai role ra 403, khách mở popup đăng nhập

Dùng

Khai báo route con trong khối `<StaffLayout area="seller" />` của `router.tsx`; thêm mục menu ở `src/constants/staff.ts`

Đã có

Menu nền tối, mục đang chọn màu cam, thu gọn trên điện thoại (nút ☰). Lối vào "Seller Hub" / "Support desk" / "Admin console" trên Header và trong menu tài khoản. Admin console (FE-215, FE-216) chuyển sang dùng chung layout này

Thiết kế

Stitch `nexus_seller_center_dashboard` (STAFF SHELL)

FE-302Issue #16 · BE NEX-203

### Xây dựng màn Seller: quản lý sản phẩm Chưa làm

Route

`/seller/products` (đang Coming soon trong Seller Hub)

API

- GET/catalog/products?sellerId=… · danh sách sản phẩm của shop (BE đã đồng ý thêm, chưa xong)
- POST / PATCH sản phẩm, SKU, ảnh · chưa có trong API doc, hỏi BE (NEX-203). Làm mock trước

Tiêu chí

Lọc theo DRAFT / ACTIVE / OUT_OF_STOCK / ARCHIVED, tìm theo tên, phân trang; form tạo / sửa bằng Formik + Yup

Thiết kế

Stitch `nexus_seller_center_product_management_creation_flow`

FE-303Issue #17 · BE NEX-203

### Xây dựng màn Seller: tồn kho Chưa làm

Route

`/seller/inventory` (đang Coming soon trong Seller Hub)

API

Chưa có trong API doc, hỏi BE (NEX-203). Tồn kho đang ở `fulfillment.inventory_items` theo SKU và kho

Tiêu chí

Tồn khả dụng và đang giữ cho đơn chờ thanh toán; đánh dấu sản phẩm dưới ngưỡng; lịch sử nhập / xuất

Thiết kế

Stitch `nexus_seller_center_inventory_stock_ledger`

## Trần Hải Nguyên

Checkout, thanh toán, đơn hàng

FE-304Issue #18 · BE NEX-301

### Xây dựng trang thanh toán (Checkout) Chưa làm

Route

`/checkout` (đã chặn chỉ BUYER, đang Coming soon)

API

- GET/users/addresses · có sẵn (FE-209)
- POST/commerce/orders/checkout { selectedCartItemIds, addressId, paymentMethod } · id là `cart.items[].id`. Dùng `ordersApi.checkout`

Nhận về

`{ checkoutSessionId, expiresAt, totalAmount, orders[] }`, mỗi shop 1 đơn. Đồng hồ giữ hàng 15 phút theo `expiresAt`; hết hàng trả 409

Thiết kế

Stitch `nexus_shopping_cart_checkout_review`

FE-305Issue #19 · BE NEX-302

### Tích hợp thanh toán Stripe và trang kết quả Chưa làm

Route

`/checkout/payment`, `/checkout/result` (đã khai báo, đang Coming soon). Nút "Pay now" ở trang đơn hàng đã trỏ tới `/checkout/payment?orderId=…`

API

- POST/commerce/payments/stripe/create-intent { checkoutSessionId } · trả riêng 1 đơn thì `{ orderId }`. Dùng `paymentsApi.createStripeIntent`

Cần thêm

`VITE_STRIPE_PUBLISHABLE_KEY`, thư viện `@stripe/react-stripe-js`. Thẻ test `4242 4242 4242 4242`

Thiết kế

Stitch `nexus_checkout_payment_confirmation`, `nexus_payment_result_status_showcase_success_failed_pending`

FE-306Issue #20 · BE NEX-301

### Xây dựng trang Đơn của tôi và chi tiết đơn hàng Có sẵn trên main

Đã có

`/account/orders` (tab trạng thái, phân trang, huỷ, Pay now) và `/account/orders/:id` (dòng thời gian, món hàng, tiền, địa chỉ, huỷ). Code: `OrdersPage.tsx`, `OrderDetailPage.tsx`, `components/orders`

Còn thiếu

- Tab **COMPLETED** (issue có, máy trạng thái trong kế hoạch BE chưa có: hỏi BE)
- Chỗ cho nút đánh giá (FE-401) và tra cứu vận đơn (FE-403)
- Nối nút "Pay now" với trang thanh toán của FE-305

## Thanh Thảo

Đấu giá realtime, Seller: phiên đấu giá

FE-307Issue #21 · BE NEX-303, 304

### Nối phòng đấu giá và danh sách đấu giá với BE thật (realtime) Chưa làm

Route

`/auctions`, `/auctions/:id` (nối tiếp FE-211, FE-212 từ Sprint 2)

API

- GET/auctions?status=LIVE|UPCOMING|ENDED · gửi đúng tên tab, BE tự đổi enum
- GET/auctions/:id · chi tiết và 10 lượt đặt gần nhất

Socket

- GỬIjoinAuction / leaveAuction { sessionId } · sessionId = auction.id
- NHẬNbid:placed · auction:tick · auction:sniped · auction:ended

Ghi chú

Hook `useAuctionRoom` còn dùng tên cũ (`joinRoom`, `bidPlaced`…); tên mới ở `src/constants/socketEvents.ts`

FE-308Issue #22 · BE NEX-303.2

### Xây dựng form đặt giá Chưa làm

API

- GỬIplaceBid { sessionId, amount }
- POST/auctions/:id/bids { bidAmount } · dự phòng khi socket lỗi; BE nhận cả `{ amount }`

Lỗi

403 uy tín thấp, giá dưới mức tối thiểu (giá hiện tại + bước giá), tự đặt khi đang dẫn đầu

FE-309Issue #23 · BE NEX-303.1

### Xây dựng màn Seller: tạo và quản lý phiên đấu giá Phần tạo phiên có sẵn

Đã có

`/seller/auctions/new` trong Seller Hub: chọn sản phẩm của shop, giá khởi điểm, bước giá, giờ bắt đầu / kết thúc (1 giờ tới 7 ngày), xem trước, `POST /auctions` qua `sellerApi.createAuction`. Code: `pages/seller/CreateAuctionPage.tsx`

Còn thiếu

- Danh sách phiên của shop ở `/seller/auctions` và theo dõi phiên đang chạy
- Chặn người bán điểm uy tín dưới 50 (tiêu chí 2 của issue)

Thiết kế

Stitch `nexus_seller_center_auction_management_live_bidding_console`

## Cách làm trước khi BE xong

Đường dẫn, kiểu dữ liệu và tên sự kiện socket đã có sẵn trên `main` (xem mục [Đã có sẵn](#co-san)).

1. Dùng hàm có sẵn trong `src/api`; thiếu thì thêm đường dẫn vào `endpoints.ts` và viết hàm trong `xxx.api.ts`.
2. Viết bản dữ liệu mẫu cùng dạng trong `api/mock/`, nối bằng `withSampleFallback` trong `api/index.ts`: chạy real mà BE chưa có route thì khi dev tự lấy dữ liệu mẫu.
3. Làm giao diện như bình thường, trang hiện nhãn "Sample data" khi đang dùng dữ liệu mẫu (`isSampleData`).
4. BE xong: tự chuyển sang dữ liệu thật. Mở Network so response thật với mẫu, lệch chỗ nào chỉ sửa hàm đổi dữ liệu (`toOrder`…).

## Backend đã chốt 9 điểm (biên bản 23/10)

Theo biên bản thống nhất hợp đồng FE-BE Sprint 3 (`docs/fe-be-alignment-sprint-3.md` bên BE). Cả 9 điểm FE hỏi đều đã có câu trả lời.

| # | FE hỏi | BE chốt | FE làm gì |
| --- | --- | --- | --- |
| 1 | Swagger `/api/docs` | Cài ngay ngày đầu Sprint 3.1 | Mở `localhost:3000/api/docs` để xem dạng dữ liệu thật |
| 2 | Response checkout | `checkoutSessionId` + mảng `orders` (`orderNumber`, `total`, `paymentDeadlineAt`, `itemsCount`) | Hiện tổng theo phiên, đơn theo từng shop. Đã cập nhật `toOrder` |
| 3 | `selectedCartItemIds` | Là `cart.items[].id`; bỏ trống thì checkout cả giỏ | FE-301 lấy id dòng giỏ, không phải `skuId` |
| 4 | Body create-intent | `{ checkoutSessionId }`; trả riêng 1 đơn thì `{ orderId }` | Thanh toán 1 lần cho mọi shop. `paymentsApi` đã nhận cả hai |
| 5 | Loại tiền | Chốt `VND` toàn hệ thống, BE đổi giá trong DB | Không cần sửa FE |
| 6 | `UPCOMING` hay `SCHEDULED` | FE gửi `UPCOMING` / `LIVE` / `ENDED`, BE tự đổi | FE-211 gửi đúng tên tab |
| 7 | `sessionId` và `/auctions/:id` | Là một (`auction.id`); socket nhận cả `auctionId` | Dùng `auction.id` cho cả REST và socket |
| 8 | `{ amount }` hay `{ bidAmount }` | Giữ `{ bidAmount }`, BE nhận cả hai | Hook FE-210 không phải sửa body |
| 9 | Sản phẩm của Seller | Thêm `?sellerId=` vào `GET /catalog/products` | Dùng cho FE-307 và FE-213 |

Nguồn: issue Sprint 3 trên GitLab nexus-ecommerce-frontend (#15 → #23), KẾ-HOẠCH-TRIỂN-KHAI-PHÂN-CÔNG-NHIỆM-VỤ-SPRINT-3.docx (Backend, 23/10/2026), biên bản thống nhất FE-BE Sprint 3 (23/10/2026) và code trên nhánh main. Trạng thái tính tới 23/10/2026.