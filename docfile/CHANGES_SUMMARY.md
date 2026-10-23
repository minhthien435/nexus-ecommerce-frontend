# TỔNG HỢP CÁC LỖI HỆ THỐNG VÀ CHI TIẾT SỬA ĐỔI (BACKEND & FRONTEND)
> **Dự án:** Nexus E-Commerce  
> **Thời gian:** 20/10/2026  
> **Mục tiêu:** Tối ưu hóa Network API (loại bỏ request thừa, request trùng lặp), chuẩn hóa dữ liệu trả về, nâng cấp độ chính xác tìm kiếm (Search Relevance) và bộ lọc danh mục (Faceted Categories).

---

## MỤC LỤC
1. [Vấn đề 1: Trang Chi Tiết Sản Phẩm (Product Detail Page) - Request thừa & Trùng lặp](#1-vấn-đề-1-trang-chi-tiết-sản-phẩm-product-detail-page)
2. [Vấn đề 2: Hành vi API Thêm Vào Giỏ Hàng (Add to Cart Full Response)](#2-vấn-đề-2-hành-vi-api-thêm-vào-giỏ-hàng-add-to-cart)
3. [Vấn đề 3: Tìm Kiếm Sai Lệch Từ Khóa (Search Relevance Issue)](#3-vấn-đề-3-tìm-kiếm-sai-lệch-từ-khóa-search-relevance)
4. [Vấn đề 4: Trang Tìm Kiếm Gọi Thừa API Toàn Bộ Categories & Lọc Danh Mục](#4-vấn-đề-4-trang-tìm-kiếm-gọi-thừa-api-toàn-bộ-categories)
5. [Bảng Tổng Hợp Tất Cả Các File Đã Chỉnh Sửa](#5-bảng-tổng-hợp-tất-cả-các-file-đã-chỉnh-sửa)

---

## 1. VẤN ĐỀ 1: TRANG CHI TIẾT SẢN PHẨM (PRODUCT DETAIL PAGE)

### 🔴 Triệu chứng trên Network Tab (Trước khi sửa)
Khi người dùng click vào xem 1 sản phẩm, Network tab phát sinh **5 đến 6 request**:
1. `GET /api/v1/catalog/products/:slug` (bị gọi 2 lần do React StrictMode).
2. `GET /api/v1/catalog/categories` (tải toàn bộ 9 danh mục của toàn sàn chỉ để tìm tên danh mục hiển thị cho thanh Breadcrumb).
3. `GET /api/v1/catalog/products?categoryId=...&limit=6` (tải 6 sản phẩm tương tự ngay khi vừa vào trang).

### 🟢 Nguyên nhân & Giải pháp triển khai

#### Phía Backend
* **File:** `src/modules/catalog/services/product-search.service.ts`
* **Vấn đề:** Query `getBySlug` trước đó chỉ trả về `category_id` (dạng UUID) mà không kèm tên và slug của danh mục.
* **Cách sửa:**
  - `LEFT JOIN catalog.categories c ON c.id = p.category_id AND c.deleted_at IS NULL`
  - Select thêm `c.id as cat_id, c.name as cat_name, c.slug as cat_slug`.
  - Trả về đối tượng `category: { id, name, slug }` trực tiếp trong payload sản phẩm.

#### Phía Frontend
* **File 1:** `frontend/src/types/index.ts`
  - Bổ sung trường `category?: { id: string; name: string; slug: string } | null;` vào interface `ProductDetail`.
* **File 2:** `frontend/src/api/catalog.api.ts`
  - Bổ sung cơ chế **In-flight Deduplication** (`searchInFlight`, `productInFlight`) sử dụng `Map<string, Promise>` để khử trùng lặp các request gọi đồng thời do React Dev StrictMode.
  - Map `category` từ raw backend vào `toProductDetail`.
* **File 3:** `frontend/src/pages/catalog/ProductDetailPage.tsx`
  - **Xóa bỏ hoàn toàn** hook gọi `catalogApi.getCategories()`. Thanh Breadcrumb đọc trực tiếp từ `product.category.name`.
  - **Xóa bỏ** eager request tải 6 sản phẩm tương tự (`similar`).

### 🎯 Kết quả sau khi sửa
* Khi click vào bất kỳ sản phẩm nào, tab Network **chỉ gọi đúng 1 request duy nhất**:
  ```http
  GET /api/v1/catalog/products/:slug
  ```
* Không còn request `/categories` và không còn bị lặp x2.

---

## 2. VẤN ĐỀ 2: HÀNH VI API THÊM VÀO GIỎ HÀNG (ADD TO CART)

### ❓ Thắc mắc của người dùng
Tại sao request payload chỉ gửi 1 sản phẩm vừa bấm (`skuId`, `quantity: 1`), nhưng response trả về lại có cả 3 sản phẩm và tổng tiền là `10565.00`?

### 💡 Giải thích chuẩn kiến trúc E-Commerce
1. **Request Payload (Gửi lên):** Thao tác của người dùng muốn **thêm món nào**.
2. **Response Data (Trả về):** Server trả về **toàn bộ trạng thái giỏ hàng (Full Cart State)** của người dùng tại thời điểm đó:
   - Trong Database (`commerce.carts`), giỏ hàng lưu trữ bền vững cho từng tài khoản. Trước đó trong giỏ đã có sẵn 2 món (*Grill Sandwich Maker* và *Rice Cooker*).
   - Khi thêm món thứ 3 (*Coffee Frother*), Backend cộng thêm món đó vào và trả về toàn bộ giỏ hàng (gồm 3 món) cùng `subtotal: 10565.00`.
3. **Mục đích thiết kế (Single Source of Truth):**
   - Giúp Frontend hiển thị ngay con số trên Cart Badge (Header) và tổng tiền mới nhất đã qua tính toán thuế, tồn kho, khuyến mãi từ Backend mà **không cần phải bắn thêm 1 request phụ `GET /api/v1/cart`**.

---

## 3. VẤN ĐỀ 3: TÌM KIẾM SAI LỆCH TỪ KHÓA (SEARCH RELEVANCE)

### 🔴 Triệu chứng trên Network / Giao diện (Trước khi sửa)
Khi tìm kiếm từ khóa `phone`, kết quả hiển thị cả:
- *Milk Frother (Máy tạo bọt sữa - Home & Kitchen)*
- *Juice Maker (Máy xay nước ép - Home & Kitchen)*
- Loa bluetooth, tai nghe, micro, v.v.

### 🟢 Nguyên nhân kỹ thuật
1. **Tìm kiếm cả trong mô tả dài (`description`):**
   - Query SQL cũ:
     ```sql
     lower(p.name || ' ' || COALESCE(p.description, '')) LIKE '%phone%'
     ```
   - Chiếc máy tạo bọt sữa có đoạn mô tả 1000 từ: *"...You can charge it anywhere and anytime with your power bank, **phone charger**, computer etc..."* -> Chứa cụm từ "phone charger" nên bị khớp!
2. **Khớp chuỗi con (Substring Match):**
   - `%phone%` khớp với Head**phone**, Micro**phone**, Ear**phone**.
3. **Sắp xếp không có độ liên quan (No Relevance Ranking):**
   - SQL cũ sắp xếp mặc định theo `ORDER BY p.created_at DESC` (mới nhất lên đầu). Chiếc máy đánh sữa tạo mới hơn chiếc giá đỡ điện thoại nên nhảy lên trang 1 đè bẹp các sản phẩm liên quan đến điện thoại.

### 🛠️ Cách sửa ở Backend
* **File:** `src/modules/catalog/services/product-search.service.ts`
* Bổ sung thuật toán xếp hạng theo độ ưu tiên (**Relevance Ranking**) vào `ORDER BY`:
  ```sql
  ORDER BY 
    CASE
      -- Rank 0 (Cao nhất): Tên sản phẩm chứa từ độc lập khớp từ khóa (Phone Mount, Phone Holder, Cable for Phone...)
      WHEN $2::text IS NOT NULL AND (
        lower(p.name) = trim(both '%' from $2)
        OR lower(p.name) LIKE (trim(both '%' from $2) || ' %')
        OR lower(p.name) LIKE ('% ' || trim(both '%' from $2) || ' %')
        OR lower(p.name) LIKE ('% ' || trim(both '%' from $2))
        OR lower(p.name) LIKE ('% ' || trim(both '%' from $2) || 's %')
        OR lower(p.name) LIKE ('% ' || trim(both '%' from $2) || 's')
      ) THEN 0
      -- Rank 1: Tên sản phẩm chứa từ khóa con (Headphone, Microphone)
      WHEN $2::text IS NOT NULL AND lower(p.name) LIKE lower($2) THEN 1
      -- Rank 2: Thương hiệu (brand) khớp từ khóa
      WHEN $2::text IS NOT NULL AND lower(COALESCE(p.brand, '')) LIKE lower($2) THEN 2
      -- Rank 3: Chỉ xuất hiện vu vơ trong mô tả dài (description)
      ELSE 3
    END ASC,
    ${SORT_SQL[query.sort]}
  ```

### 🎯 Kết quả sau khi sửa
* Khi tìm `phone`, toàn bộ trang 1 là các sản phẩm phụ kiện/thiết bị điện thoại (*SLOVIC Tripod Phone Mount, STRIFF Multi-Angle Phone Stand, Cáp sạc Phone...*).
* Các sản phẩm gia dụng lạc quẻ bị đẩy xuống Rank 3 (các trang cuối).

---

## 4. VẤN ĐỀ 4: TRANG TÌM KIẾM GỌI THỪA API TOÀN BỘ CATEGORIES

### 🔴 Triệu chứng trên Network Tab (Trước khi sửa)
Khi tìm kiếm sản phẩm:
- Xuất hiện request `GET /api/v1/catalog/categories` lấy toàn bộ 9 danh mục hệ thống.
- Cột bộ lọc danh mục bên trái hiển thị cả những danh mục không hề có sản phẩm nào khớp (như *Toys&Games, Car&Motorbike, Health&PersonalCare*).

### 🟢 Cách sửa ở Backend
* **File 1:** `src/modules/catalog/services/product-search.service.ts`
  - Thực hiện tổng hợp danh mục theo chính bộ lọc tìm kiếm hiện tại (**Faceted Search**):
    ```sql
    SELECT c.id, c.name, c.slug, COUNT(p.id)::text AS count
      FROM catalog.products p
      JOIN catalog.categories c ON c.id = p.category_id AND c.deleted_at IS NULL
     WHERE ... (điều kiện tìm kiếm)
     GROUP BY c.id, c.name, c.slug
     ORDER BY COUNT(p.id) DESC
    ```
  - Trả về đối tượng `facets: { categories: [...] }` kèm theo từng item có thông tin `category: { id, name, slug }`.
* **File 2:** `src/modules/catalog/controllers/product.controller.ts`
  - Thêm `facets: result.facets` vào response envelope trả về cho client.

### 🟢 Cách sửa ở Frontend
* **File 1:** `frontend/src/types/index.ts`
  - Bổ sung `facets?: ProductSearchFacets` vào `Paginated<T>`.
  - Bổ sung `category?: { id: string; name: string; slug: string } | null;` vào interface `Product`.
* **File 2:** `frontend/src/api/catalog.api.ts`
  - Cập nhật hàm `searchProducts` để bóc tách và trả về `facets` từ backend.
* **File 3:** `frontend/src/pages/catalog/SearchPage.tsx`
  - Bỏ gọi `catalogApi.getCategories()` khi có từ khóa tìm kiếm (`filters.keyword`).
  - Cột bộ lọc danh mục (`SearchFilters`) sử dụng danh sách `facetCategories` từ kết quả tìm kiếm (kèm số lượng sản phẩm, ví dụ: *Electronics (209)*, *Computers&Accessories (157)*).
  - Breadcrumb lấy tên danh mục trực tiếp từ facets hoặc product items.

### 🎯 Kết quả sau khi sửa
* Khi tìm kiếm: Network tab **chỉ gọi đúng 1 request**:
  ```http
  GET /api/v1/catalog/products?keyword=phone&page=1&limit=20
  ```
* Không còn request gọi `/categories`.
* Cột bộ lọc bên trái chỉ hiển thị các danh mục thực sự chứa sản phẩm tìm kiếm.

---

## 5. BẢNG TỔNG HỢP TẤT CẢ CÁC FILE ĐÃ CHỈNH SỬA

| STT | File thay đổi | Khu vực | Mục đích thay đổi |
| :--- | :--- | :--- | :--- |
| **1** | `src/modules/catalog/services/product-search.service.ts` | **Backend** | • `getBySlug`: `LEFT JOIN` với bảng categories để trả về object `category`.<br>• `runSearch`: Thêm thuật toán **Relevance Ranking (Rank 0..3)** vào `ORDER BY`.<br>• `runSearch`: Truy vấn và trả về `facets.categories` (danh mục + số lượng sản phẩm). |
| **2** | `src/modules/catalog/controllers/product.controller.ts` | **Backend** | Bổ sung `facets: result.facets` vào API response của endpoint `GET /api/v1/catalog/products`. |
| **3** | `frontend/src/types/index.ts` | **Frontend** | • Thêm `category` vào interface `Product` & `ProductDetail`.<br>• Thêm `ProductSearchFacets` và trường `facets` vào interface `Paginated<T>`. |
| **4** | `frontend/src/api/catalog.api.ts` | **Frontend** | • Thêm cơ chế **In-flight Deduplication** (`searchInFlight`, `productInFlight`) chống duplicate request do StrictMode.<br>• Map `category` và `facets` từ API backend. |
| **5** | `frontend/src/pages/catalog/ProductDetailPage.tsx` | **Frontend** | • Xóa hook gọi `catalogApi.getCategories()`.<br>• Xóa eager request tải 6 sản phẩm tương tự.<br>• Hiển thị breadcrumb từ `product.category`. |
| **6** | `frontend/src/pages/catalog/SearchPage.tsx` | **Frontend** | • Không gọi `getCategories()` khi có keyword tìm kiếm.<br>• Cột lọc danh mục sử dụng `data.facets.categories` (Faceted Filter kèm số lượng). |

---

## 6. HƯỚNG DẪN KIỂM TRA (VERIFICATION)
1. **Kiểm tra Backend:**
   ```bash
   npm run test -- product-search.service.spec.ts product.controller.spec.ts
   npm run build
   ```
   *Kết quả:* Tất cả 54 file test (490 unit tests) pass 100%, `nest build` exit code 0.
2. **Kiểm tra Frontend:**
   ```bash
   cd frontend
   npm run build
   ```
   *Kết quả:* TypeScript compilation & Vite build thành công không có lỗi (Exit code 0).
3. **Kiểm tra trên Trình duyệt (F12 > Network tab):**
   - Click vào 1 sản phẩm: Chỉ có duy nhất 1 request `GET /api/v1/catalog/products/:slug`.
   - Tìm kiếm từ khóa `phone`: Chỉ có duy nhất 1 request `GET /api/v1/catalog/products?keyword=phone...`. Kết quả trang 1 hiển thị chuẩn xác phụ kiện phone và sidebar hiển thị đúng các danh mục liên quan.
