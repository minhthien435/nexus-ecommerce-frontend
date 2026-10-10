# HỢP ĐỒNG API TOÀN DIỆN — PROJECT NEXUS (E-COMMERCE & AUCTION)
> **Phiên bản:** 1.0 (Official API Contract Specification)  
> **Dành cho:** Team Frontend & Team Backend (Pair Programming / Parallel Development)  
> **Tài liệu tham chiếu:** `srs-nexus-ecommerce-auction-v1.md`, `cau-truc-backend-nestjs-nexus.md`, `ke-hoach-trien-khai-bmad-nexus.md`

---

## 1. QUY ƯỚC CHUNG TOÀN HỆ THỐNG (GLOBAL CONVENTIONS)

### 1.1. Base URL & Versioning
- **Local Development Base URL:** `http://localhost:3000/api/v1`
- **Postman Variable:** `{{baseUrl}}` (Giá trị: `http://localhost:3000/api/v1`)
- Mọi endpoint bắt buộc có tiền tố `/api/v1`.

### 1.2. Chuẩn Header
| Header Key | Bắt buộc | Mô tả |
|---|---|---|
| `Content-Type` | Bắt buộc với POST, PUT, PATCH | `application/json` |
| `Authorization` | Bắt buộc với Private APIs | `Bearer {{accessToken}}` |
| `X-Idempotency-Key` | Khuyên dùng với Checkout / Thanh toán | UUID v4 để ngăn duplicate request khi mạng lag |

### 1.3. Chuẩn Envelope Response (Định dạng phản hồi thống nhất)

Tất cả các API của Nexus Backend đều tuân thủ 1 định dạng phản hồi chuẩn duy nhất:

#### A. Phản hồi thành công đơn lẻ (Single Object) — HTTP 200 / 201
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Thao tác thành công",
  "data": {
    "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "name": "Sản phẩm mẫu"
  },
  "timestamp": "2026-10-08T12:00:00.000Z"
}
```

#### B. Phản hồi danh sách có phân trang (Pagination List) — HTTP 200
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Lấy danh sách thành công",
  "data": [
    { "id": "uuid-1", "name": "Item 1" },
    { "id": "uuid-2", "name": "Item 2" }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "totalItems": 45,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPrevPage": false
  },
  "timestamp": "2026-10-08T12:00:00.000Z"
}
```

#### C. Phản hồi lỗi (Error Response) — HTTP 400, 401, 403, 404, 409, 422, 500
```json
{
  "success": false,
  "statusCode": 400,
  "errorCode": "VALIDATION_ERROR",
  "message": "Dữ liệu đầu vào không hợp lệ",
  "errors": [
    {
      "field": "email",
      "rule": "isEmail",
      "message": "Email không đúng định dạng"
    },
    {
      "field": "password",
      "rule": "minLength",
      "message": "Mật khẩu phải có tối thiểu 8 ký tự"
    }
  ],
  "timestamp": "2026-10-08T12:00:00.000Z",
  "path": "/api/v1/auth/register"
}
```

### 1.4. Bảng mã lỗi tiêu chuẩn (Standard Error Codes)
| HTTP Code | Error Code (`errorCode`) | Ý nghĩa nghiệp vụ |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Dữ liệu gửi lên sai định dạng hoặc thiếu trường bắt buộc |
| `401` | `UNAUTHORIZED` | Chưa đăng nhập hoặc Access Token đã hết hạn / không hợp lệ |
| `401` | `TOKEN_REUSE_DETECTED` | Phát hiện hành vi dùng lại Refresh Token cũ (thu hồi toàn bộ phiên) |
| `403` | `FORBIDDEN` | Đã đăng nhập nhưng không đủ quyền (Role/Privilege không thỏa mãn) |
| `404` | `RESOURCE_NOT_FOUND` | Không tìm thấy bản ghi theo ID |
| `409` | `RESOURCE_ALREADY_EXISTS` | Xung đột dữ liệu (Email đã đăng ký, mã SKU trùng lặp) |
| `409` | `INSUFFICIENT_STOCK` | Hết hàng tồn kho hoặc số lượng yêu cầu vượt quá tồn kho khả dụng |
| `409` | `AUCTION_OUTBID` | Giá đấu mới thấp hơn hoặc bằng giá cao nhất hiện tại |
| `422` | `UNPROCESSABLE_ENTITY` | Logic nghiệp vụ không thỏa mãn (ví dụ: hủy đơn khi đã giao hàng) |
| `500` | `INTERNAL_SERVER_ERROR` | Lỗi nội bộ server chưa xác định |

---

## 2. HƯỚNG DẪN CẤU HÌNH POSTMAN WORKSPACE CHO TEAM

### 2.1. Cấu hình Environment Variables trong Postman
Tạo Environment tên `Nexus-Local`:
- `baseUrl`: `http://localhost:3000/api/v1`
- `accessToken`: (để trống, script tự điền)

### 2.2. Script tự động lưu Token (Post-response Script)
Trong Postman, tại tab **Scripts > Post-response** (hoặc tab **Tests**) của request `POST /auth/login`, dán đoạn code sau:

```javascript
if (pm.response.code === 200 || pm.response.code === 201) {
    const res = pm.response.json();
    if (res.data && res.data.accessToken) {
        pm.environment.set("accessToken", res.data.accessToken);
        console.log("✅ Đã tự động lưu accessToken vào Environment!");
    }
}
```

### 2.3. Cấu hình Bearer Token cho toàn bộ Collection
1. Click vào root folder của Collection `Nexus E-Commerce & Auction`.
2. Chọn tab **Authorization**:
   - **Type:** `Bearer Token`
   - **Token:** `{{accessToken}}`
3. Tất cả các request bên trong chỉ cần chọn `Inherit auth from parent` là tự động có token hợp lệ.

---

## 3. CHI TIẾT ENDPOINTS SPRINT 1 (IDENTITY & ACCESS MANAGEMENT)
> **Mục tiêu Sprint 1:** Triển khai hoàn chỉnh Authentication, User Management, Address, RBAC.

### 3.1. Authentication Module (`/api/v1/auth`)

#### 1. Đăng ký tài khoản (Register)
- **Method:** `POST`
- **Endpoint:** `/api/v1/auth/register`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "email": "customer@example.com",
    "password": "Password123@",
    "fullName": "Nguyễn Văn A",
    "phoneNumber": "0987654321"
  }
  ```
- **Response Success (201 Created):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "message": "Đăng ký tài khoản thành công",
    "data": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "customer@example.com",
      "fullName": "Nguyễn Văn A",
      "roles": ["BUYER"]
    },
    "timestamp": "2026-10-08T12:00:00.000Z"
  }
  ```

#### 2. Đăng nhập (Login)
- **Method:** `POST`
- **Endpoint:** `/api/v1/auth/login`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "email": "customer@example.com",
    "password": "Password123@"
  }
  ```
- **Response Success (200 OK):**
  > *Lưu ý: Refresh Token được gửi kèm trong HTTP-Only Secure Cookie `refreshToken` để chống tấn công XSS.*
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Đăng nhập thành công",
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": 900,
      "user": {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "email": "customer@example.com",
        "fullName": "Nguyễn Văn A",
        "roles": ["BUYER"],
        "status": "ACTIVE"
      }
    },
    "timestamp": "2026-10-08T12:00:00.000Z"
  }
  ```

#### 3. Làm mới Access Token (Refresh Token)
- **Method:** `POST`
- **Endpoint:** `/api/v1/auth/refresh`
- **Auth:** Cookie `refreshToken`
- **Request Body:** Không có (đọc từ Cookie)
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Cấp mới Access Token thành công",
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": 900
    },
    "timestamp": "2026-10-08T12:00:00.000Z"
  }
  ```

#### 4. Đăng xuất (Logout)
- **Method:** `POST`
- **Endpoint:** `/api/v1/auth/logout`
- **Auth:** Bearer Token
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Đăng xuất thành công",
    "data": null,
    "timestamp": "2026-10-08T12:00:00.000Z"
  }
  ```

#### 5. Lấy thông tin tài khoản hiện tại (Get Current User)
- **Method:** `GET`
- **Endpoint:** `/api/v1/auth/me`
- **Auth:** Bearer Token
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Lấy thông tin thành công",
    "data": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "customer@example.com",
      "fullName": "Nguyễn Văn A",
      "phoneNumber": "0987654321",
      "avatarUrl": "https://cdn.nexus.com/avatars/user1.jpg",
      "roles": ["BUYER"],
      "reputationScore": 100,
      "trustLevel": "STANDARD",
      "createdAt": "2026-10-01T08:00:00.000Z"
    },
    "timestamp": "2026-10-08T12:00:00.000Z"
  }
  ```

---

### 3.2. User Profile & Address Module (`/api/v1/users`)

#### 1. Cập nhật thông tin cá nhân (Update Profile)
- **Method:** `PATCH`
- **Endpoint:** `/api/v1/users/profile`
- **Auth:** Bearer Token
- **Request Body:**
  ```json
  {
    "fullName": "Nguyễn Văn A (Đã cập nhật)",
    "phoneNumber": "0912345678",
    "avatarUrl": "https://cdn.nexus.com/avatars/new.png"
  }
  ```

#### 2. Đổi mật khẩu (Change Password)
- **Method:** `POST`
- **Endpoint:** `/api/v1/users/change-password`
- **Auth:** Bearer Token
- **Request Body:**
  ```json
  {
    "currentPassword": "Password123@",
    "newPassword": "NewPassword456@"
  }
  ```

#### 3. Danh sách sổ địa chỉ nhận hàng (List Addresses)
- **Method:** `GET`
- **Endpoint:** `/api/v1/users/addresses`
- **Auth:** Bearer Token
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Lấy danh sách địa chỉ thành công",
    "data": [
      {
        "id": "addr-uuid-1",
        "recipientName": "Nguyễn Văn A",
        "phoneNumber": "0987654321",
        "provinceCode": "79",
        "provinceName": "TP. Hồ Chí Minh",
        "districtCode": "769",
        "districtName": "TP. Thủ Đức",
        "wardCode": "26734",
        "wardName": "Phường Linh Trung",
        "streetAddress": "Số 1 Đường Võ Văn Ngân",
        "isDefault": true
      }
    ],
    "timestamp": "2026-10-08T12:00:00.000Z"
  }
  ```

#### 4. Thêm địa chỉ mới (Create Address)
- **Method:** `POST`
- **Endpoint:** `/api/v1/users/addresses`
- **Auth:** Bearer Token
- **Request Body:**
  ```json
  {
    "recipientName": "Nguyễn Văn B",
    "phoneNumber": "0909123456",
    "provinceCode": "79",
    "districtCode": "760",
    "wardCode": "26740",
    "streetAddress": "123 Lê Lợi, Phường Bến Nghé, Quận 1",
    "isDefault": false
  }
  ```

---

## 4. CHI TIẾT ENDPOINTS SPRINT 2 (CATALOG & CART)

### 4.1. Catalog Module (`/api/v1/catalog`)

#### 1. Lấy danh mục phân cấp (Categories Tree)
- **Method:** `GET`
- **Endpoint:** `/api/v1/catalog/categories`
- **Auth:** Public
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Lấy danh mục thành công",
    "data": [
      {
        "id": "cat-1",
        "name": "Thời trang nam",
        "slug": "thoi-trang-nam",
        "children": [
          { "id": "cat-1-1", "name": "Áo sơ mi", "slug": "ao-so-mi" }
        ]
      }
    ]
  }
  ```

#### 2. Tìm kiếm & lọc sản phẩm (Search Products)
- **Method:** `GET`
- **Endpoint:** `/api/v1/catalog/products?page=1&limit=10&keyword=ao&categoryId=cat-1&minPrice=100000&maxPrice=500000&sort=price_asc`
- **Auth:** Public
- **Response Success (200 OK):** Trả về theo định dạng Envelope Pagination chuẩn (§1.3.B).

#### 3. Chi tiết sản phẩm (Product Detail)
- **Method:** `GET`
- **Endpoint:** `/api/v1/catalog/products/:slug`
- **Auth:** Public
- **Response Success (200 OK):** Chứa thông tin sản phẩm, danh sách biến thể (variants: màu sắc, kích cỡ), tồn kho khả dụng (`availableQuantity`) và media gallery.

---

### 4.2. Commerce - Cart Module (`/api/v1/commerce/cart`)

#### 1. Lấy thông tin giỏ hàng hiện tại (Get My Cart)
- **Method:** `GET`
- **Endpoint:** `/api/v1/commerce/cart`
- **Auth:** Bearer Token
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Lấy giỏ hàng thành công",
    "data": {
      "cartId": "cart-uuid",
      "items": [
        {
          "variantId": "variant-uuid-1",
          "productName": "Áo Polo Nam Slimfit",
          "sku": "POLO-BLK-M",
          "quantity": 2,
          "unitPrice": 250000,
          "subtotal": 500000,
          "imageUrl": "https://cdn.nexus.com/polo.jpg"
        }
      ],
      "totalItems": 2,
      "grandTotal": 500000
    }
  }
  ```

#### 2. Thêm vào giỏ hàng (Add Item to Cart)
- **Method:** `POST`
- **Endpoint:** `/api/v1/commerce/cart/items`
- **Auth:** Bearer Token
- **Request Body:**
  ```json
  {
    "variantId": "variant-uuid-1",
    "quantity": 1
  }
  ```

#### 3. Cập nhật số lượng item (Update Item Quantity)
- **Method:** `PATCH`
- **Endpoint:** `/api/v1/commerce/cart/items/:variantId`
- **Request Body:** `{ "quantity": 3 }`

#### 4. Xóa item khỏi giỏ hàng (Remove Item)
- **Method:** `DELETE`
- **Endpoint:** `/api/v1/commerce/cart/items/:variantId`

---

## 5. CHI TIẾT ENDPOINTS SPRINT 3 (CHECKOUT & AUCTION)

### 5.1. Checkout & Orders (`/api/v1/commerce/orders`)

#### 1. Đặt hàng (Create Order / Checkout)
- **Method:** `POST`
- **Endpoint:** `/api/v1/commerce/orders/checkout`
- **Auth:** Bearer Token
- **Header:** `X-Idempotency-Key: <UUID>`
- **Request Body:**
  ```json
  {
    "addressId": "addr-uuid-1",
    "paymentMethod": "STRIPE", // hoặc "COD"
    "couponCode": "SUMMER2026",
    "note": "Giao hàng giờ hành chính"
  }
  ```
- **Response Success (201 Created):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "message": "Tạo đơn hàng thành công",
    "data": {
      "orderId": "order-uuid-1",
      "orderNumber": "NEXUS-20261008-001",
      "status": "PENDING_PAYMENT",
      "totalAmount": 550000,
      "paymentClientSecret": "pi_123456_secret_789" // Dành cho Stripe SDK ở Frontend
    }
  }
  ```

---

### 5.2. Auction Module (`/api/v1/auction`)

#### 1. Danh sách phiên đấu giá (List Auctions)
- **Method:** `GET`
- **Endpoint:** `/api/v1/auction/sessions?status=LIVE&page=1&limit=10`
- **Auth:** Public

#### 2. Chi tiết phòng đấu giá (Get Auction Room)
- **Method:** `GET`
- **Endpoint:** `/api/v1/auction/sessions/:sessionId`
- **Response:** Chứa `currentPrice`, `bidStep`, `endTime`, `highestBidderId`, danh sách lịch sử bids gần nhất.

#### 3. Đặt giá thầu (Place Bid)
- **Method:** `POST`
- **Endpoint:** `/api/v1/auction/sessions/:sessionId/bids`
- **Auth:** Bearer Token
- **Request Body:**
  ```json
  {
    "bidAmount": 1500000
  }
  ```
- **Response Error (409 Conflict):** Nếu giá đặt đã bị người khác vượt qua trước:
  ```json
  {
    "success": false,
    "statusCode": 409,
    "errorCode": "AUCTION_OUTBID",
    "message": "Giá thầu của bạn đã bị vượt qua bởi người khác",
    "data": { "currentHighestPrice": 1600000 }
  }
  ```

---

## 6. CHI TIẾT ENDPOINTS SPRINT 4 (FULFILLMENT, WEBHOOKS, NOTIFICATION & ADMIN)

### 6.1. Fulfillment & Logistics Module (`/api/v1/fulfillment`)

#### 1. Tra cứu tiến trình vận đơn (Track Shipment)
- **Method:** `GET`
- **Endpoint:** `/api/v1/fulfillment/shipments/track/:trackingCode`
- **Auth:** Public hoặc Bearer Token
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Tra cứu vận đơn thành công",
    "data": {
      "trackingCode": "GHN-2026-X992",
      "carrier": "GHN",
      "status": "DELIVERING",
      "estimatedDeliveryDate": "2026-10-12T17:00:00.000Z",
      "history": [
        { "status": "PICKED_UP", "location": "Kho Tân Bình, TP.HCM", "timestamp": "2026-10-09T08:30:00.000Z" },
        { "status": "IN_TRANSIT", "location": "Trung tâm khai thác Thủ Đức", "timestamp": "2026-10-10T14:15:00.000Z" }
      ]
    }
  }
  ```

#### 2. Xử lý yêu cầu hoàn tiền / trả hàng (Create Refund Request)
- **Method:** `POST`
- **Endpoint:** `/api/v1/fulfillment/refunds`
- **Auth:** Bearer Token
- **Request Body:**
  ```json
  {
    "orderId": "order-uuid-1",
    "reason": "Sản phẩm bị lỗi đường may",
    "evidenceImages": [
      "https://cdn.nexus.com/refunds/evidence1.jpg"
    ]
  }
  ```

---

### 6.2. Webhooks Module (`/api/v1/webhooks`)
> *Lưu ý quan trọng:* Toàn bộ Webhook endpoints được bảo vệ bằng chữ ký HMAC bí mật, không dùng JWT Bearer Token thông thường.

#### 1. Stripe Payment Webhook
- **Method:** `POST`
- **Endpoint:** `/api/v1/webhooks/stripe`
- **Headers:** `Stripe-Signature: t=1612345678,v1=...`
- **Body:** Raw buffer JSON do Stripe gửi tới (`payment_intent.succeeded`, `payment_intent.payment_failed`).
- **Response Success:** `200 OK` `{ "received": true }`

#### 2. Carrier Logistics Webhook (GHN / GHTK)
- **Method:** `POST`
- **Endpoint:** `/api/v1/webhooks/carriers`
- **Headers:** `X-Carrier-Signature: ...`
- **Body:** Chứa cập nhật trạng thái đơn vận (`DELIVERED`, `DELIVERY_FAILED`, `RETURNED`).

---

### 6.3. Notification Module (`/api/v1/notifications`)

#### 1. Lấy danh sách thông báo của tôi (Get My Notifications)
- **Method:** `GET`
- **Endpoint:** `/api/v1/notifications?page=1&limit=20`
- **Auth:** Bearer Token
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Lấy danh sách thông báo thành công",
    "data": [
      {
        "id": "noti-uuid-1",
        "title": "Bạn đã thắng phiên đấu giá!",
        "content": "Chúc mừng bạn đã trúng đấu giá sản phẩm Tai nghe Sony WH-1000XM5 với giá 4.500.000đ.",
        "type": "AUCTION_WON",
        "isRead": false,
        "actionUrl": "/orders/checkout?auctionId=auc-123",
        "createdAt": "2026-10-08T11:00:00.000Z"
      }
    ],
    "meta": { "unreadCount": 3 }
  }
  ```

#### 2. Đánh dấu đã đọc một thông báo (Mark As Read)
- **Method:** `PATCH`
- **Endpoint:** `/api/v1/notifications/:id/read`
- **Auth:** Bearer Token

#### 3. Đánh dấu đã đọc tất cả (Mark All As Read)
- **Method:** `PATCH`
- **Endpoint:** `/api/v1/notifications/read-all`
- **Auth:** Bearer Token

---

### 6.4. Admin & Reputation System Module (`/api/v1/admin`)
> *Quyền truy cập:* Yêu cầu Role `ADMIN` hoặc `SUPER_ADMIN`.

#### 1. Thống kê tổng quan Dashboard (Get Analytics Overview)
- **Method:** `GET`
- **Endpoint:** `/api/v1/admin/analytics/overview`
- **Auth:** Bearer Token (Admin)
- **Response Success (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Lấy thống kê thành công",
    "data": {
      "totalRevenue": 150000000,
      "totalOrders": 1250,
      "totalUsers": 5400,
      "activeAuctions": 18,
      "disputeRate": "0.4%"
    }
  }
  ```

#### 2. Xử phạt & Khóa tài khoản vi phạm (Penalize User)
- **Method:** `POST`
- **Endpoint:** `/api/v1/admin/users/:userId/penalize`
- **Auth:** Bearer Token (Admin)
- **Request Body:**
  ```json
  {
    "penaltyType": "SUSPEND_7_DAYS", // hoặc "PERMANENT_BAN", "REDUCE_REPUTATION"
    "reason": "Bùng kèo đấu giá không thanh toán trong 48h",
    "reputationDeduction": 30
  }
  ```

#### 3. Truy vết kiểm toán hệ thống (Audit Logs)
- **Method:** `GET`
- **Endpoint:** `/api/v1/admin/audit-logs?page=1&limit=50&action=USER_PENALIZED`
- **Auth:** Bearer Token (Admin)

---

## 7. SỰ KIỆN REALTIME SOCKET.IO (AUCTION & NOTIFICATION)
> Dành cho Frontend kết nối WebSocket Gateway: `ws://localhost:3000`

### 7.1. Namespace: `/auction`
- **Event Client -> Server (Tham gia phòng):**
  ```javascript
  socket.emit('joinRoom', { sessionId: 'session-uuid' });
  ```
- **Event Server -> Client (Thông báo có giá thầu mới):**
  ```javascript
  socket.on('bidPlaced', (data) => {
    // data: { sessionId, newPrice, bidderMaskedName, bidTime }
  });
  ```
- **Event Server -> Client (Đếm ngược thời gian kết thúc):**
  ```javascript
  socket.on('auctionTick', (data) => {
    // data: { remainingSeconds }
  });
  ```
- **Event Server -> Client (Kết thúc phiên):**
  ```javascript
  socket.on('auctionEnded', (data) => {
    // data: { winnerId, finalPrice }
  });
  ```

### 7.2. Namespace: `/notification`
- **Event Server -> Client (Có thông báo cá nhân mới):**
  ```javascript
  socket.on('newNotification', (data) => {
    // data: { id, title, content, type, targetUrl }
  });
  ```

---

## 8. BƯỚC TIẾP THEO CHO TEAM FRONTEND & BACKEND

1. **Frontend:**
   - Dựa vào DTO ở mục **§3 (Sprint 1)** để xây dựng form Register, Login, Profile và Mock Store (Zustand/Redux).
   - Xây dựng sẵn Axios/Fetch Interceptor tự động bọc Envelope Response (`res.data.data`) và gắn `Authorization: Bearer {{token}}`.
2. **Backend:**
   - Khi triển khai Sprint 1, tuân thủ đúng 100% các endpoint URL, tên trường và mã lỗi trong tài liệu này.
   - Sử dụng `class-validator` với đúng tên trường để đảm bảo tương thích tuyệt đối.
