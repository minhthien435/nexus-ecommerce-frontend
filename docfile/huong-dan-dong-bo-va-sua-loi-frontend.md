# BÁO CÁO RÀ SOÁT & HƯỚNG DẪN ĐỒNG BỘ SỬA LỖI CHO TEAM FRONTEND
## DỰ ÁN: NEXUS E-COMMERCE & REALTIME AUCTION PLATFORM (SPRINT 2)

* **Người lập:** Tech Lead / Backend Team
* **Ngày lập:** 19/10/2026
* **Mục tiêu:** Đồng bộ hợp đồng API (API Contracts), sửa các lỗi gọi sai mã biến thể giỏ hàng, tối ưu trùng lặp request trên Network và làm rõ ranh giới các tính năng giữa Sprint 2 & Sprint 3.

---

## 1. FILE ĐÃ SỬA TRỰC TIẾP: `frontend/src/hooks/useShopActions.ts`

### 1.1. Hiện tượng & Bằng chứng lỗi
* Khi người dùng click nút **"Thêm vào giỏ hàng"** từ thẻ sản phẩm (`ProductCard`) ngoài Trang chủ hoặc Trang tìm kiếm, hệ thống báo lỗi đỏ trên tab Network:
  ```json
  {
    "statusCode": 404,
    "errorCode": "SKU_NOT_FOUND",
    "message": "SKU was not found",
    "path": "/api/v1/commerce/cart/items"
  }
  ```

### 1.2. Nguyên nhân kỹ thuật
* Thẻ sản phẩm [ProductCard.tsx](file:///d:/Dev/Learning/NESTJS-SERiES/Nexus-e-commerce/frontend/src/components/product/ProductCard.tsx) chỉ nhận đối tượng `product: Product` (được lấy từ API danh sách `GET /api/v1/catalog/products`), **hoàn toàn không chứa thông tin biến thể SKU**.
* Trong code cũ của [useShopActions.ts](file:///d:/Dev/Learning/NESTJS-SERiES/Nexus-e-commerce/frontend/src/hooks/useShopActions.ts), dòng 30 viết:
  ```typescript
  skuId: sku?.id ?? product.id
  ```
* Vì `sku` bị `undefined`, Frontend đã lấy nhầm `product.id` (ID của bảng `catalog.products`) gửi lên API `/api/v1/commerce/cart/items`.
* Backend bắt buộc `skuId` phải tồn tại trong bảng `catalog.product_skus` (nơi quản lý giá bán và tồn kho biến thể). Khi không tìm thấy, Backend trả về lỗi `404 SKU_NOT_FOUND`.

### 1.3. Giải pháp đã thực hiện
1. Import `catalogApi` vào hook `useShopActions`.
2. Trong hàm `addToCart`, nếu người dùng không truyền `sku` (bấm từ thẻ ngoài trang chủ), hook tự động gọi `catalogApi.getProductBySlug(product.slug)` để lấy SKU mặc định đầu tiên còn hàng (`detail.skus?.[0]`).
3. Truyền đúng `targetSku.id` vào `addItem`.

#### Chi tiết Code Diff:
```diff
--- a/src/hooks/useShopActions.ts
+++ b/src/hooks/useShopActions.ts
@@ -1,6 +1,6 @@
 import { useCallback } from 'react'
 import { useLocation, useNavigate } from 'react-router'
-import { toApiError } from '@/api'
+import { catalogApi, toApiError } from '@/api'
 import { checkBidEligibility, ROLES } from '@/constants/business'
 import type { Auction, Product, ProductSku } from '@/types'
 import { variantLabel } from '@/utils/sku'
@@ -24,16 +24,31 @@ export function useShopActions() {
   // Returns true when the item was added, so the caller can e.g. go to the cart afterwards.
   const addToCart = useCallback(
     async (product: Product, options: { sku?: ProductSku; quantity?: number } = {}) => {
-      const { sku, quantity = 1 } = options
+      const { quantity = 1 } = options
+      let targetSku = options.sku
+      if (!targetSku) {
+        try {
+          const detail = await catalogApi.getProductBySlug(product.slug)
+          targetSku = detail.skus?.[0]
+        } catch {
+          targetSku = undefined
+        }
+      }
+
+      if (!targetSku) {
+        showToast({ type: 'error', title: 'Could not add to cart', message: 'Product has no available SKU' })
+        return false
+      }
+
       try {
         await addItem({
-          skuId: sku?.id ?? product.id,
+          skuId: targetSku.id,
           quantity,
           snapshot: {
             productName: product.name,
-            sku: sku ? variantLabel(sku) : product.slug,
-            unitPrice: sku?.price ?? product.price,
-            imageUrl: sku?.imageUrl ?? product.imageUrl,
+            sku: variantLabel(targetSku),
+            unitPrice: targetSku.price ?? product.price,
+            imageUrl: targetSku.imageUrl ?? product.imageUrl,
           },
         })
         showToast({ type: 'success', title: 'Added to your cart', message: product.name })
```

---

## 2. KHUYẾN NGHỊ TỐI ƯU GỌI TRÙNG REQUEST: `frontend/src/api/catalog.api.ts`

### 2.1. Hiện tượng
* Mở tab **Network (F12)** tại Trang chủ, request `GET /api/v1/catalog/categories` xuất hiện tới 4 lần:
  * 2 lần do 2 component con khác nhau gọi đồng thời.
  * Nhân đôi thành 4 lần do chế độ `React.StrictMode` ở môi trường Development.

### 2.2. Nguyên nhân
* Trên cùng Trang chủ (HomePage), có 2 component con độc lập cùng gọi API lấy danh mục:
  1. `CategoriesSection.tsx` (Khối hiển thị icon danh mục).
  2. `FeaturedProductsSection.tsx` (Khối sản phẩm nổi bật có tab phân loại danh mục).
* Cả 2 component đều render song song và tự gọi `landingApi.getCategories()`, gây lãng phí tài nguyên mạng.

### 2.3. Hướng dẫn sửa (Request Deduplication Cache)
Thêm biến `categoriesInFlight` vào [frontend/src/api/catalog.api.ts](file:///d:/Dev/Learning/NESTJS-SERiES/Nexus-e-commerce/frontend/src/api/catalog.api.ts) để gom các request đang bay, chia sẻ kết quả cho mọi component:

```typescript
// frontend/src/api/catalog.api.ts (tại hàm getCategories dòng 43)

let categoriesInFlight: Promise<Category[]> | null = null;

export async function getCategories() {
  if (!categoriesInFlight) {
    categoriesInFlight = http
      .get<CategoryNode[]>(ENDPOINTS.catalog.categories, { auth: false })
      .then((res) => toCategories(res.data))
      .finally(() => {
        // Sau 5 giây cho phép làm mới cache nếu có component mới gọi lại
        setTimeout(() => {
          categoriesInFlight = null;
        }, 5000);
      });
  }
  return categoriesInFlight;
}
```

---

## 3. LÀM RÕ RANH GIỚI TÍNH NĂNG ĐẤU GIÁ (AUCTION): `frontend/src/api/landing.api.ts`

### 3.1. Hiện tượng
* Tab Network báo đỏ:
  ```text
  GET /api/v1/auction/sessions 404 Not Found
  ```

### 3.2. Nguyên nhân & Hướng dẫn
* **Nguyên nhân:** Theo kế hoạch dự án ([ke-hoach-phan-cong-sprint-2.md](file:///d:/Dev/Learning/NESTJS-SERiES/Nexus-e-commerce/docs/ke-hoach-phan-cong-sprint-2.md)), Sprint 2 chỉ triển khai **Catalog (Hàng hóa)** và **Cart (Giỏ hàng)**. Phân hệ **Auction (Đấu giá thời gian thực)** thuộc phạm vi **Sprint 3**, Backend hiện tại chưa mở Controller này.
* **Hướng xử lý:** Trong file [frontend/src/api/landing.api.ts](file:///d:/Dev/Learning/NESTJS-SERiES/Nexus-e-commerce/frontend/src/api/landing.api.ts), hàm `getAuctions()` khi chạy ở chế độ `real` nên tạm thời fallback về dữ liệu Mock hoặc trả về danh sách rỗng `{ items: [], meta: { ... } }` để tránh báo lỗi đỏ 404 trên màn hình.

---

## 4. TỐI ƯU KẾT NỐI PROXY: `frontend/vite.config.ts`

### 4.1. Hiện tượng
* Đôi khi terminal Frontend báo lỗi:
  ```text
  [vite] http proxy error: ... AggregateError [ECONNREFUSED]
  ```

### 4.2. Hướng dẫn sửa
* Trên Node.js v18+, `localhost` có thể ưu tiên phân giải sang IPv6 (`::1`) trong khi server NestJS bind trên IPv4 (`127.0.0.1`).
* Khuyến nghị team FE đổi cấu hình proxy trong [frontend/vite.config.ts](file:///d:/Dev/Learning/NESTJS-SERiES/Nexus-e-commerce/frontend/vite.config.ts) thành `127.0.0.1`:

```typescript
// frontend/vite.config.ts (dòng 14 - 17)
server: {
  proxy: {
    '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true },
    '/socket.io': { target: 'ws://127.0.0.1:3000', ws: true },
  },
},
```

---

## 5. BẢNG TỔNG KẾT HÀNH ĐỘNG DÀNH CHO TEAM FRONTEND

| STT | File cần tác động | Trạng thái | Hành động cần làm |
| :---: | :--- | :---: | :--- |
| **1** | `frontend/src/hooks/useShopActions.ts` | **Đã sửa xong** | Review code diff mục 1 để hiểu cơ chế lấy đúng `sku.id`. |
| **2** | `frontend/src/api/catalog.api.ts` | **Khuyến nghị** | Thêm cơ chế Deduplication cache ở mục 2 để tránh spam 4 request `categories`. |
| **3** | `frontend/src/api/landing.api.ts` | **Khuyến nghị** | Tạm fallback Mock cho `getAuctions()` chờ Backend Sprint 3. |
| **4** | `frontend/vite.config.ts` | **Tùy chọn** | Đổi target proxy sang `127.0.0.1` để kết nối luôn tức thì. |
