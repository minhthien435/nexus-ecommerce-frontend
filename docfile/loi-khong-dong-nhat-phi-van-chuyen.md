# Lỗi không đồng nhất tổng tiền giữa Cart, Checkout và Payment

## 1. Hiện tượng

Với sản phẩm có giá **2.863đ**, ba màn hình frontend đang hiển thị tổng tiền khác nhau:

| Màn hình | Tiền hàng | Phí vận chuyển | Tổng hiển thị |
| --- | ---: | ---: | ---: |
| Cart | 2.863đ | Miễn phí | 2.863đ |
| Checkout | 2.863đ | 30.000đ | 32.863đ |
| Payment | 2.863đ | Không cộng phí ship | 2.863đ |

## 2. Nguyên nhân phía frontend

Các màn hình frontend đang không dùng chung một quy tắc hoặc một nguồn dữ liệu để hiển thị phí vận chuyển và tổng tiền.

### Cart đang hiển thị miễn phí vận chuyển

File:

`../nexus-ecommerce-frontend/src/components/cart/CartSummary.tsx`

Các dòng liên quan:

- Dòng 124: hiển thị nhãn `Estimated Shipping`.
- Dòng 125: tooltip mô tả giao hàng tiêu chuẩn miễn phí.
- Dòng 130: gán cứng nội dung `Free`.

Vì vậy, tại Cart, tổng tiền chỉ gồm tiền hàng.

### Checkout tự cộng phí vận chuyển 30.000đ

File:

`../nexus-ecommerce-frontend/src/pages/checkout/CheckoutPage.tsx`

Các dòng liên quan:

- Dòng 18: khai báo `DEFAULT_SHIPPING_FEE = 30000`.
- Dòng 19: khai báo ngưỡng miễn phí vận chuyển `FREE_SHIPPING_THRESHOLD = 1000000`.
- Dòng 79: đơn hàng dưới ngưỡng được cộng `30.000đ` phí vận chuyển.
- Dòng 80: tính tổng bằng `subtotal + shippingFee - discountAmount`.

Do đó Checkout hiển thị:

```text
2.863đ + 30.000đ = 32.863đ
```

### Payment không sử dụng tổng tiền vừa tính tại Checkout

File:

`../nexus-ecommerce-frontend/src/pages/checkout/CheckoutPage.tsx`

- Dòng 80 tạo biến `totalAmount` có bao gồm phí ship 30.000đ.
- Nhưng dòng 127 không truyền biến `totalAmount` này sang Payment.
- Dòng 127 truyền `result.totalAmount` vào query string:

```ts
`${ROUTES.checkoutPayment}?sessionId=${encodeURIComponent(result.checkoutSessionId)}&amount=${result.totalAmount}`
```

File:

`../nexus-ecommerce-frontend/src/pages/checkout/PaymentPage.tsx`

- Dòng 20 đọc `amount` từ query string.
- Dòng 23 dùng giá trị đó làm `totalAmount` ban đầu.
- Dòng 61–65 chỉ tải lại tổng tiền theo order khi có `orderId` và query string không có `amount`.

Vì vậy số tiền hiển thị tại Payment không lấy từ phép tính `totalAmount` ở dòng 80 của Checkout.

## 3. File và dòng cần sửa

### Phương án tạm thời được đề xuất

Trong thời gian chưa dùng phí vận chuyển 30.000đ, chỉnh Checkout về phí ship 0đ để đồng nhất với Cart và Payment.

Sửa file:

`../nexus-ecommerce-frontend/src/pages/checkout/CheckoutPage.tsx`

Thực hiện:

1. Xóa hoặc ngừng sử dụng dòng 18:

   ```ts
   const DEFAULT_SHIPPING_FEE = 30000
   ```

2. Xóa hoặc ngừng sử dụng dòng 19:

   ```ts
   const FREE_SHIPPING_THRESHOLD = 1000000
   ```

3. Thay dòng 79:

   ```ts
   const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0
     ? 0
     : DEFAULT_SHIPPING_FEE
   ```

   thành:

   ```ts
   const shippingFee = 0
   ```

4. Giữ nguyên công thức dòng 80:

   ```ts
   const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount)
   ```

Sau thay đổi, Checkout sẽ không còn tự cộng 30.000đ.

### File không cần sửa trong phương án tạm thời

`../nexus-ecommerce-frontend/src/components/cart/CartSummary.tsx`

Cart đã hiển thị `Free`, phù hợp với phí ship 0đ.

`../nexus-ecommerce-frontend/src/pages/checkout/PaymentPage.tsx`

Payment đang hiển thị giá trị nhận được qua query string. Khi Checkout không còn hiển thị phí ship 30.000đ, ba màn hình sẽ thống nhất về mặt hiển thị.

## 4. Hướng cải thiện frontend sau này

Khi có dữ liệu phí vận chuyển chính thức:

1. Không gán cứng `30.000đ` trong `CheckoutPage.tsx`.
2. Tạo một kiểu dữ liệu tổng tiền dùng chung, gồm `subtotal`, `shippingFee`, `discountAmount` và `totalAmount`.
3. Cart, Checkout và Payment cùng hiển thị từ nguồn dữ liệu thống nhất.
4. Không truyền số tiền thanh toán qua URL nếu có thể lấy lại theo `checkoutSessionId`.
5. Payment nên tải lại chi tiết checkout session thay vì phụ thuộc vào tham số `amount` trên URL.

## 5. Kết luận

Nguyên nhân phía frontend là:

- Cart gán cứng phí vận chuyển là `Free`.
- Checkout tự tính phí vận chuyển 30.000đ.
- Payment không dùng biến tổng tiền đã tính tại Checkout mà dùng `result.totalAmount` được truyền qua URL.

Vị trí cần sửa ngay là dòng 18, 19 và 79 trong `CheckoutPage.tsx`. Đặt `shippingFee = 0` sẽ làm phần hiển thị tổng tiền trên frontend thống nhất trong giai đoạn hiện tại.
