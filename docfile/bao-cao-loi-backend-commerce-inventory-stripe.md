# Báo Cáo Tổng Hợp Các Lỗi Backend Nghiêm Trọng (Commerce, Inventory, Stripe & Seed Data)

- **Người gửi:** Frontend Team (Trần Hải Nguyên)
- **Ngày gửi:** 26/10/2026
- **Mức độ ảnh hưởng:** **BLOCKER (Toàn bộ luồng Checkout, Quản lý Giỏ hàng và Hủy đơn bị tê liệt hoàn toàn)**
- **Phạm vi:** Module Commerce (`OrderService`, `CartService`), Module Fulfillment (`InventoryReservationService`), Payments (Stripe) và Dữ liệu Seed.

---

## ⚠️ TỔNG QUAN VẤN ĐỀ: "TAM GIÁC TỬ THẦN" (TOTAL DEADLOCK)

Hiện tại, người dùng đang gặp phải **vòng lặp bế tắc 100% không thể thoát ra** khi thực hiện quy trình mua sắm:

```mermaid
flowchart TD
    A["1. User bấm 'Proceed to Checkout'"] --> B["Backend tạo Order (PENDING_PAYMENT)<br/>Khóa cart_items: reserved_order_id = orderId"]
    B --> C["2. User F5 / Reload trang hoặc mạng chập chờn"]
    C --> D["3. User bấm lại Checkout / Payment<br/>❌ 409 Conflict: CART_ITEM_RESERVED"]
    D --> E["4. User vào 'My Orders' để bấm Hủy đơn (Cancel)<br/>❌ 503 Service Unavailable: Lỗi Inventory Release"]
    E --> F["5. Đơn hàng hết hạn 15 phút (Soft-Hold Expiry)<br/>❌ Backend hủy đơn nhưng QUÊN xóa reserved_order_id"]
    F --> G["6. User quay lại Giỏ hàng (/cart)<br/>❌ Không thể thêm, sửa số lượng, hay xóa hàng<br/>(Bị kẹt vĩnh viễn!)"]
    G -.->|Bế tắc hoàn toàn| D
```

---

## CHI TIẾT CÁC LỖI VÀ HƯỚNG DẪN FIX

### 1. [CRITICAL / BLOCKER] Giỏ hàng bị kẹt vĩnh viễn (Deadlock 409) do không mở khóa `cart_items`

#### Hiện tượng trên Frontend
1. **Trường hợp 1 (F5 / Reload khi đang Checkout):**
   - Khách hàng từ giỏ hàng bấm *Proceed to checkout*. Khi đang ở trang checkout, người dùng F5/reload trang hoặc bấm lại nút thanh toán.
   - API `POST /api/v1/commerce/orders/checkout` lập tức văng:
     ```json
     {
       "statusCode": 409,
       "errorCode": "CART_ITEM_RESERVED",
       "message": "A selected cart item is reserved by an active checkout"
     }
     ```
2. **Trường hợp 2 (Đơn hàng quá hạn 15 phút):**
   - Đơn hàng sau 15 phút không thanh toán sẽ tự chuyển sang `CANCELLED` và biến mất khỏi tab *Pending payment*.
   - Khách quay về giỏ hàng (`/cart`) thì **không thể sửa số lượng, không thể xóa mặt hàng**. Mọi API `PATCH /commerce/cart/items/:id` hoặc `DELETE /commerce/cart/items/:id` đều văng lỗi `409 CART_ITEM_RESERVED`.
   - Vào danh sách đơn hàng thì không có đơn chờ nào để hủy $\rightarrow$ **Tài khoản bị đóng băng giỏ hàng vĩnh viễn.**

#### Nguyên nhân kỹ thuật trong Code Backend
- **Tại `OrderService.checkout()` (`order.service.ts` dòng 334):**
  ```ts
  if (cartItems.some((item) => Boolean(item.reservedOrderId))) {
    throw new ConflictException({
      errorCode: 'CART_ITEM_RESERVED',
      message: 'A selected cart item is reserved by an active checkout',
    });
  }
  ```
  Backend chỉ kiểm tra thô sơ `Boolean(item.reservedOrderId)`. Nếu người dùng refresh trang và gửi request checkout mới, backend lập tức chặn 409 thay vì tái sử dụng session hiện có hoặc kiểm tra xem đơn hàng đó đã bị hủy/hết hạn hay chưa.
- **Tại `reconcileExpiredStripeOrders()` (`order.service.ts` dòng 525) & `order-expiry.processor.ts` dòng 32:**
  Khi đơn hàng hết hạn 15 phút:
  ```ts
  const transition = await this.orderStateMachine.expire(candidate.orderId, manager);
  if (transition.outcome !== 'EXPIRED') return;
  await this.inventoryReservation.release(transition.inventoryReceipts, manager);
  await this.orderStateMachine.finalizeExpiry(candidate.orderId, manager);
  ```
  Backend gọi nhả tồn kho kho hàng (`inventory.release`), **nhưng BỎ QUÊN KHÔNG MỞ KHÓA GIỎ HÀNG** (không set `reserved_order_id = null` trong bảng `commerce.cart_items`).

#### Giải pháp sửa (Backend Code)
1. Trong `order.service.ts` hàm `reconcileExpiredStripeOrders` và trong `order-expiry.processor.ts`:
   Bổ sung lệnh mở khóa giỏ hàng ngay khi `transition.outcome === 'EXPIRED'`:
   ```ts
   await manager.getRepository(CartItemEntity).update(
     { reservedOrderId: candidate.orderId },
     { reservedOrderId: null, reservationExpiresAt: null },
   );
   ```
2. Trong `order.service.ts` hàm `checkout`:
   Nên kiểm tra điều kiện giữ chỗ có thực sự còn hiệu lực không (`item.reservationExpiresAt > new Date()`). Nếu đơn hàng liên quan đã `CANCELLED` hoặc đã quá hạn `reservationExpiresAt`, cần tự động giải phóng trước khi kiểm tra conflict.

---

### 2. [CRITICAL] Lỗi 503 Service Unavailable khi Buyer bấm "Cancel Order" (`PATCH /orders/:id/cancel`)

#### Hiện tượng trên Frontend
- Người dùng vào trang *My orders*, thấy đơn hàng ở trạng thái *Pending payment*. Bấm nút **Cancel order** và xác nhận trên Modal:
- Toast báo lỗi đỏ: **`Could not cancel the order: Something went wrong on our side`**.
- API `PATCH /api/v1/commerce/orders/:id/cancel` trả về **HTTP 503**.

#### Nguyên nhân kỹ thuật trong Code Backend
Trong file `src/modules/commerce/services/order.service.ts` (hàm `cancelOrder`, dòng 590-610):
```ts
for (const order of pending) {
  // ...
  const items = await manager.getRepository(OrderItemEntity).find({
    select: { skuId: true, quantity: true, warehouseId: true },
    where: { orderId: order.id },
    order: { id: 'ASC' },
  });
  await this.inventoryReservation.release(
    orderInventoryReceipts(items),
    manager,
  );
}
// Đoạn code nhả giỏ hàng nằm ở DƯỚI:
await manager.getRepository(CartItemEntity).update(
  { reservedOrderId: In(pending.map((order) => order.id)) },
  { reservedOrderId: null, reservationExpiresAt: null },
);
```
1. **Lỗi `warehouseId` bị null:** Khi tạo đơn hàng từ giỏ hàng, nếu các `OrderItemEntity` không được gán `warehouseId`, hàm helper `orderInventoryReceipts(items)` sẽ lập tức ném ngoại lệ:
   ```text
   503 Service Unavailable: ORDER_INVENTORY_RECEIPT_MISSING
   ```
2. **Lỗi thiếu dòng kho trong database:** Trong `InventoryReservationService.release()`, backend thực thi:
   ```sql
   UPDATE fulfillment.inventory_items SET available_qty = available_qty + ...
   WHERE warehouse_id = :warehouseId AND sku_id = :skuId
   ```
   Nếu dữ liệu seed chưa có bản ghi tồn kho cho SKU này trong kho, câu lệnh update ảnh hưởng 0 dòng $\rightarrow$ backend ném ngoại lệ:
   ```text
   503 Service Unavailable: INVALID_INVENTORY_DATA (Reserved inventory row is missing)
   ```
3. **Hậu quả:** Vì ném exception 503 giữa chừng, **toàn bộ Database Transaction bị ROLLBACK**. Đoạn code nhả giỏ hàng `CartItemEntity.update(...)` ở dòng tiếp theo **KHÔNG BAO GIỜ ĐƯỢC CHẠY**. Đơn hàng không hủy được và giỏ hàng tiếp tục bị khóa chết!

#### Giải pháp sửa (Backend Code & Database Seed)
1. **Xử lý Graceful trong `cancelOrder`:** Việc giải phóng tồn kho (Inventory Release) nếu gặp lỗi thiếu kho không nên làm sập (503) quyền hủy đơn của Buyer. Nên bọc `try / catch` ghi log warning để transaction hủy đơn và mở khóa giỏ hàng (`CartItemEntity`) vẫn được hoàn tất thành công.
2. **Bổ sung Seed Data:** Seed đầy đủ 1 kho mặc định (`is_default = true, is_active = true`) trong bảng `fulfillment.warehouses`, và khởi tạo sẵn các dòng tương ứng trong `fulfillment.inventory_items` cho toàn bộ các SKU trong catalog.

---

### 3. [HIGH] Thiếu Module Stripe Payment và Webhook (`payment_intent.succeeded`)

#### Hiện tượng trên Frontend
1. Khi vào `/checkout/payment`, gọi `POST /api/v1/commerce/payments/stripe/create-intent` trả về **404 Not Found**.
2. Khi khách hàng test thanh toán thành công thẻ Stripe, trang kết quả báo thành công nhưng trong DB và danh sách đơn hàng, đơn hàng vẫn mãi mãi ở trạng thái **`PENDING_PAYMENT`**, không bao giờ chuyển sang **`PAID`**.

#### Nguyên nhân kỹ thuật
- Backend hiện chỉ có `OrderController` (`/commerce/orders`), **chưa triển khai module `Payments` cho Stripe**.
- Backend chưa có webhook endpoint (`POST /api/v1/commerce/payments/stripe/webhook`) để đón sự kiện `payment_intent.succeeded` từ Stripe Webhook Service.

#### Giải pháp sửa
1. Cung cấp API `POST /api/v1/commerce/payments/stripe/create-intent`: Nhận `orderId` hoặc `checkoutSessionId`, gọi Stripe API tạo Payment Intent và trả về `clientSecret`.
2. Cung cấp Webhook endpoint: Nhận sự kiện `payment_intent.succeeded`:
   - Xác thực Webhook Signature bằng Stripe Signing Secret.
   - Chuyển `order.status = 'PAID'`.
   - Xóa các item đã thanh toán khỏi `commerce.cart_items`.

---

### 4. [MEDIUM] Dữ liệu Seed: Link ảnh sản phẩm Amazon bị lỗi `400 Bad Request`

#### Hiện tượng
- Hàng loạt sản phẩm Amazon trên sàn (IKEA Milk Frother, Dry Iron...) hiển thị khung xám trống *"No image"*.
- Mở URL ảnh gốc trên tab mới nhận thông báo lỗi từ Amazon CDN: **`Bad Request`**.

#### Nguyên nhân
File seed thô từ Kaggle (`amazon.csv`) chứa token CDN tạm thời dạng:
```text
https://m.media-amazon.com/images/W/WEBP_402378-T2/images/I/21JwUdnWL4L._SX300_SY300_QL70_FMwebp_.jpg
```
Cụm `/images/W/WEBP_.../` đã bị server Amazon CDN khai tử.

#### Giải pháp sửa (Chạy 1 câu lệnh SQL duy nhất)
Cắt bỏ cụm `/images/W/.../images/` thành `/images/`:
```sql
UPDATE catalog.product_skus 
SET primary_image_url = REGEXP_REPLACE(primary_image_url, '/images/W/[^/]+/images/', '/images/')
WHERE primary_image_url LIKE '%/images/W/%';
```

---

### 5. [LOW] Dữ liệu Seed: Giá sản phẩm bị gán nhầm đơn vị tiền tệ

#### Hiện tượng
Sản phẩm Amazon có giá chỉ **`199 ₫`**, **`229 ₫`**, **`457 ₫`** (vài trăm đồng), trong khi phí ship là **`30.000 ₫`**, gây bất hợp lý lớn về mặt trải nghiệm UI/UX.

#### Nguyên nhân
Dữ liệu gốc là **Rupee Ấn Độ (₹)** (ví dụ: ₹199, ₹229), script seed import thẳng số nguyên vào cột giá VND mà không quy đổi tỉ giá.

#### Giải pháp sửa
Trong script seed hoặc migration, nhân giá sản phẩm với hệ số tỉ giá (ví dụ $\times 300$) để đưa giá về khoảng 60.000đ – 150.000đ phù hợp thực tế.

---

## 🚀 CÂU LỆNH SQL CỨU HỘ KHẨN CẤP CHO DEV & TESTER (UNBLOCK LOCAL)

Để giải phóng giỏ hàng cho tất cả tài khoản đang bị kẹt ngay lập tức để có thể tiếp tục test:

```sql
-- 1. Giải phóng toàn bộ giỏ hàng đang bị kẹt
UPDATE commerce.cart_items 
SET reserved_order_id = NULL, reservation_expires_at = NULL;

-- 2. Hủy các checkout session đang treo dở dang
UPDATE commerce.checkout_sessions 
SET status = 'CANCELLED' 
WHERE status IN ('INITIATED', 'PROCESSING');

-- 3. Hủy các đơn hàng đang treo không thể thanh toán
UPDATE commerce.orders 
SET status = 'CANCELLED' 
WHERE status = 'PENDING_PAYMENT';
```

