NEXUS E-COMMERCE & REALTIME AUCTION PLATFORM  |  SPRINT 2 

# **KẾ HOẠCH TRIỂN KHAI & PHÂN CÔNG NHIỆM VỤ SPRINT 2** 

### **DỰ ÁN: NEXUS E-COMMERCE & REALTIME AUCTION PLATFORM** 

|**Phương pháp luận**|BMAD Method (Agile / Scrum kết hợp Vertical Slicing Engineering)|
|---|---|
|**Phân hệ mục tiêu**|Catalog & Shopping Cart Context (Hàng hóa, Danh mục & Giỏ<br>hàng)|
|**Thời gian thực hiện**|2 tuần (Tuần 3 – Tuần 4) | 16/10/2026 – 29/10/2026|
|**Tổng điểm Story Points (SP)**|23 Story Points|
|**Người lập kế hoạch & Ngày**|Dev 1 (Tech Lead) — minhthien435  |  Ngày cập nhật: 16/10/2026|



## **1. TỔNG QUAN & MỤC TIÊU SPRINT 2 (SPRINT GOAL)** 

#### **1.1. Bối cảnh** 

- **Sprint 1 (Foundation & IAM):** Đã hoàn thành 100% mục tiêu. Toàn bộ hệ thống xác thực bảo mật cao (First-party JWT + Refresh Token Family Rotation, Argon2id, Chống brute-force lockout, Phân quyền RBAC 65 Privileges, Sổ địa chỉ và Hồ sơ cá nhân) đã vận hành ổn định trên Supabase PostgreSQL 17. 

- **Sprint 2:** Là bước đệm then chốt tiếp theo nhằm xây dựng toàn bộ mô hình dữ liệu sản phẩm, tìm kiếm, lọc hàng hóa đa tiêu chí và giỏ hàng, chuẩn bị sẵn sàng cho quy trình Đặt hàng (Checkout) và Đấu giá thời gian thực (Auction) ở Sprint 3. 

#### **1.2. Mục tiêu Sprint (Sprint Goal)** 

_“Đưa vào hoạt động hoàn chỉnh Bounded Context_ **_Catalog_** _(Cây danh mục 3 cấp, Tìm kiếm/Lọc sản phẩm đa tiêu chí với Redis Cache, Quản lý biến thể SKU và kiểm soát tồn kho chống oversell) cùng Bounded Context_ **_Commerce - Cart_** _(Giỏ hàng khách vãng lai, hợp nhất giỏ khi đăng nhập và tính toán giá trị đơn hàng tạm tính) với độ bao phủ kiểm thử tự động đạt chuẩn chất lượng.”_ 

## **2. BẢNG TỔNG HỢP PHÂN CÔNG NHIỆM VỤ (TASK ALLOCATION MATRIX)** 

|**Mã Task**|**Tên Nhiệm Vụ & Câu Chuyện Người**|**Thành Viên Phụ**|**Điểm SP**|**Mức Độ Ưu**|
|---|---|---|---|---|
||**Dùng**|**Trách**||**Tiên**|
|**[NEX-201]**|**Quản lý Danh mục sản phẩm phân**|**Dev 1**|**5 SP**|**Cao (High)**|
||**cấp (Hierarchical Categories)**|**[minhthien435]**|||
|**[NEX-202]**|**Tìm kiếm & Bộ lọc Sản phẩm**|Dev 2 ( Đăng Khoa)|**8 SP**|**Cao nhất**|



Kế hoạch triển khai & Phân công nhiệm vụ Sprint 2 — Bảo mật nội bộ 

NEXUS E-COMMERCE & REALTIME AUCTION PLATFORM  |  SPRINT 2 

||**(Faceted Search & Pagination)**|||**(Highest)**|
|---|---|---|---|---|
|**[NEX-203]**|**Quản lý Biến thể Sản phẩm & Tồn**<br>**kho (Product Variants & Stock)**|Dev 3 (Hoàng)|**5 SP**|**Cao (High)**|
|**[NEX-204]**|**Xây dựng Giỏ hàng Shopping Cart**<br>**Module**|Dev 4 (Duy)|**5 SP**|**Trung bình**<br>**(Medium)**|



## **3. CHI TIẾT ĐẶC TẢ TỪNG NHIỆM VỤ (TASK SPECIFICATION)** 

### 🟢 **TASK 1: [NEX-201] Quản lý Danh mục sản phẩm phân cấp (Hierarchical Categories)** 

**Người phụ trách: Dev 1 (Tech Lead — minhthien435)** | **Story Points:** 5 SP  | **Bounded Context:** modules/catalog 

**Mục tiêu kỹ thuật:** Xây dựng cây danh mục hàng hóa đa cấp (tối đa 3 cấp) với cấu trúc phân cấp cha - con (parent_id), cung cấp API xem cây danh mục công khai và API quản trị cho Admin. 

#### **A. Các file mã nguồn cần hiện thực:** 

1. **src/modules/catalog/domain/entities/category.entity.ts** : Thực thể bảng catalog.categories (id, parent_id, name, slug, level, sort_order, is_active). 

2. **src/modules/catalog/dtos/create-category.dto.ts & update-category.dto.ts** : DTO tạo và cập nhật danh mục. 

3. **src/modules/catalog/services/category.service.ts** : Xây dựng cấu trúc cây (Category Tree), kiểm tra độ sâu và kiểm tra ràng buộc trước khi xóa. 

4. **src/modules/catalog/controllers/category.controller.ts** : Endpoints cho Client và Admin. 

#### **B. Tiêu chí nghiệm thu (Acceptance Criteria - AC):** 

- **☐ AC-1 (Giới hạn độ sâu 3 cấp):** Cấp 1 (Root): level = 1, parent_id = null (Ví dụ: Thiết bị điện tử); Cấp 2: level = 2 (Ví dụ: Điện thoại thông minh); Cấp 3: level = 3 (Ví dụ: Phụ kiện điện thoại). Chặn tạo danh mục có cấp độ sâu hơn 3 (trả về lỗi 400 Bad Request). 

- **☐ AC-2 (Toàn vẹn dữ liệu khi xóa):** Tuyệt đối không cho phép xóa danh mục nếu đang có sản phẩm liên kết tới danh mục đó (báo lỗi 409 Conflict). 

- **☐ AC-3 (Cây danh mục tối ưu):** API GET /api/v1/catalog/categories trả về cây JSON lồng nhau (children: [...]) được cache Redis dài hạn (TTL 30 phút). 

- **☐ AC-4 (Phân quyền Admin):** Các thao tác Thêm/Sửa/Xóa danh mục bắt buộc kiểm tra @Roles('ADMIN') và quyền CATALOG.MANAGE. 

### 🟢 **TASK 2: [NEX-202] Tìm kiếm & Bộ lọc Sản phẩm (Faceted Search & Pagination)** 

**Người phụ trách:** Dev 2  | **Story Points:** 8 SP  | **Bounded Context:** modules/catalog 

**Mục tiêu kỹ thuật:** Xây dựng module CatalogModule nền tảng, thiết kế kiến trúc truy vấn tìm kiếm toàn văn và bộ lọc đa tiêu chí (Faceted Search) chịu tải cao, hỗ trợ phân trang chuẩn theo Envelope Pattern và cache Redis. 

Kế hoạch triển khai & Phân công nhiệm vụ Sprint 2 — Bảo mật nội bộ 

NEXUS E-COMMERCE & REALTIME AUCTION PLATFORM  |  SPRINT 2 

#### **A. Các file mã nguồn cần hiện thực:** 

5. **src/modules/catalog/catalog.module.ts** : Đăng ký DI, cấu hình TypeORM schema catalog. 

6. **src/modules/catalog/domain/entities/product.entity.ts** : Thực thể bảng catalog.products (hỗ trợ cột search_vector, status, brand, is_auction_eligible). 

7. **src/modules/catalog/domain/entities/product-image.entity.ts** : Thực thể bảng catalog.product_images (ảnh chính, gallery tối đa 5 ảnh). 

8. **src/modules/catalog/dtos/search-products-query.dto.ts** : DTO validate tham số query (keyword, categoryId, minPrice, maxPrice, brand, rating, sort, page, limit). 

9. **src/modules/catalog/services/product-search.service.ts** : Logic tìm kiếm full-text, query builder lọc đa diện và caching kết quả với Redis. 

10. **src/modules/catalog/controllers/product.controller.ts** : Tiếp nhận HTTP Request công khai (Public API). 

#### **B. Tiêu chí nghiệm thu (Acceptance Criteria - AC):** 

- **☐ AC-1 (Tìm kiếm toàn văn):** Tìm kiếm không dấu / có dấu dựa trên keyword quét qua tên và mô tả sản phẩm (sử dụng PostgreSQL tsvector hoặc ILIKE %keyword%). 

- **☐ AC-2 (Bộ lọc Faceted đa diện):** Lọc theo categoryId (tự động tìm kiếm cả sản phẩm thuộc danh mục cha và tất cả danh mục con trực thuộc); Lọc theo khoảng giá (minPrice ≤ giá SKU thấp nhất ≤ maxPrice); Lọc theo thương hiệu (brand), trạng thái mở bán (status = ACTIVE). 

- **☐ AC-3 (Sắp xếp đa dạng):** Hỗ trợ sort = newest (mới nhất), price_asc (giá tăng dần), price_desc (giá giảm dần). 

- **☐ AC-4 (Phân trang chuẩn Envelope):** Trả về kết quả bọc trong cấu trúc chuẩn theo Envelope Pattern (success, statusCode, message, data, meta: page, limit, totalItems, totalPages). 

- **☐ AC-5 (Chi tiết sản phẩm):** API GET /api/v1/catalog/products/:slug trả về thông tin đầy đủ gồm thông tin mô tả, danh sách ảnh, và các biến thể SKU còn khả dụng. 

- **☐ AC-6 (Redis Cache):** Cache các trang tìm kiếm phổ biến trên Redis với thời hạn TTL 5 phút, tự động làm mới khi có cập nhật sản phẩm. 

{ "success": true, "statusCode": 200, "message": "Lấy danh sách sản phẩm thành công", "data": [ ... ], "meta": { "page": 1, "limit": 10, "totalItems": 45, "totalPages": 5 } } 

🟢 **TASK 3: [NEX-203] Quản lý Biến thể Sản phẩm & Tồn kho (Product Variants & Stock)** 

**Người phụ trách:** Dev 3  | **Story Points:** 5 SP  | **Bounded Context:** modules/catalog (phối hợp kiểm tra tồn kho) 

Kế hoạch triển khai & Phân công nhiệm vụ Sprint 2 — Bảo mật nội bộ 

NEXUS E-COMMERCE & REALTIME AUCTION PLATFORM  |  SPRINT 2 

**Mục tiêu kỹ thuật:** Quản lý các thuộc tính biến thể (SKU: Kích cỡ, màu sắc, cấu hình), giá bán riêng theo SKU, thông số kiện hàng phục vụ tính phí ship và kiểm tra số lượng tồn kho khả dụng. 

#### **A. Các file mã nguồn cần hiện thực:** 

11. **src/modules/catalog/domain/entities/product-sku.entity.ts** : Thực thể bảng catalog.product_skus (sku_code, variant_attributes JSONB, price, weight_grams, length_cm, width_cm, height_cm, is_active). 

12. **src/modules/catalog/dtos/create-sku.dto.ts & update-sku.dto.ts** : DTO tạo và cập nhật SKU. 

13. **src/modules/catalog/services/product-sku.service.ts** : Nghiệp vụ sinh mã SKU, gán thuộc tính biến thể và kiểm tra tính hợp lệ. 

14. **src/modules/catalog/controllers/product-sku.controller.ts** : API quản trị SKU. 

#### **B. Tiêu chí nghiệm thu (Acceptance Criteria - AC):** 

- **☐ AC-1 (Độc nhất mã SKU):** Mỗi biến thể SKU phải có sku_code duy nhất trên toàn hệ thống (Ví dụ: IP15PM-256-TI). 

- **☐ AC-2 (Linh hoạt thuộc tính JSONB):** Lưu trữ thuộc tính biến thể dưới dạng JSONB chuẩn: { "color": "Titan Tự Nhiên", "storage": "256GB" } 

- **☐ AC-3 (Thông số đóng gói logistics):** Bắt buộc có khối lượng (weight_grams) và kích thước kiện hàng (length, width, height) để module vận chuyển tính cước ở Sprint 4. 

- **☐ AC-4 (Chống bán âm kho):** Cung cấp method nội bộ checkAvailableStock(skuId, quantity) kiểm tra tồn kho, nghiêm cấm đặt hàng khi tồn khả dụng không đủ (ALLOW_OVERSELL = false). 

{ "color": "Titan Tự Nhiên", "storage": "256GB" } 

### 🟢 **TASK 4: [NEX-204] Xây dựng Giỏ hàng Shopping Cart Module** 

**Người phụ trách:** Dev 4  | **Story Points:** 5 SP  | **Bounded Context:** modules/commerce 

**Mục tiêu kỹ thuật:** Xây dựng trọn bộ chức năng quản lý giỏ hàng của người dùng, hỗ trợ lưu trữ giỏ hàng, đồng bộ giá mới nhất và tự động gộp (merge) giỏ hàng khi người dùng chuyển từ khách vãng lai sang đăng nhập. 

#### **A. Các file mã nguồn cần hiện thực:** 

15. **src/modules/commerce/commerce.module.ts** : Đăng ký module và kết nối schema commerce. 

16. **src/modules/commerce/domain/entities/cart.entity.ts** : Thực thể bảng commerce.carts (user_id, status). 

17. **src/modules/commerce/domain/entities/cart-item.entity.ts** : Thực thể bảng commerce.cart_items (cart_id, sku_id, quantity, price_at_addition). 

18. **src/modules/commerce/dtos/add-to-cart.dto.ts & update-cart-item.dto.ts** : DTO thêm và cập nhật sản phẩm trong giỏ. 

19. **src/modules/commerce/services/cart.service.ts** : Logic thêm/sửa/xóa item, tính tổng tiền và merge giỏ hàng. 

20. **src/modules/commerce/controllers/cart.controller.ts** : Các API giỏ hàng. 

Kế hoạch triển khai & Phân công nhiệm vụ Sprint 2 — Bảo mật nội bộ 

NEXUS E-COMMERCE & REALTIME AUCTION PLATFORM  |  SPRINT 2 

#### **B. Tiêu chí nghiệm thu (Acceptance Criteria - AC):** 

- **☐ AC-1 (Thao tác cơ bản):** GET /api/v1/commerce/cart (xem giỏ hàng, chi tiết món, giá, subtotal); POST /api/v1/commerce/cart/items (thêm vào giỏ, cộng dồn nếu có); PATCH /api/v1/commerce/cart/items/:skuId (điều chỉnh số lượng, về 0 tự xóa); DELETE /api/v1/commerce/cart/items/:skuId (xóa khỏi giỏ). 

- **☐ AC-2 (Kiểm tra giá & tồn kho):** Khi mở giỏ hàng, hệ thống đối chiếu đơn giá hiện tại từ bảng catalog.product_skus, hiển thị thông báo nếu có biến động giá hoặc hết hàng. 

- **☐ AC-3 (Cơ chế Merge Cart):** Khi người dùng đăng nhập thành công, nếu phía Client gửi kèm guestCartItems, tự động gộp các món này vào giỏ hàng chính của User mà không bị trùng lặp. 

## **4. BẢN ĐỒ CƠ SỞ DỮ LIỆU SỬ DỤNG TRONG SPRINT 2** 

**LƯU Ý QUAN TRỌNG:** Toàn bộ các bảng này đã có sẵn 100% trong Supabase Database của dự án. Nhóm phát triển không cần tạo migration tạo bảng mới, chỉ cần ánh xạ Entity TypeORM chính xác. 

#### **4.1. Schema catalog (Dành cho Dev 1, Dev 2, Dev 3)** 

21. **catalog.categories** : Cây danh mục phân cấp đa cấp (tối đa 3 cấp). 

22. **catalog.products** : Bảng thông tin sản phẩm chính (search_vector, brand, status, v.v.). 

23. **catalog.product_skus** : Biến thể SKU, giá bán, khối lượng và kích thước bao gói. 

24. **catalog.product_images** : Thư viện ảnh sản phẩm (ảnh chính & gallery tối đa 5 ảnh). 

25. **catalog.product_sales_flags** : Cờ trạng thái đã từng phát sinh giao dịch bán hay chưa. 

#### **4.2. Schema commerce (Dành cho Dev 4)** 

26. **commerce.carts** : Giỏ hàng theo người dùng (user_id, status). 

27. **commerce.cart_items** : Các mặt hàng nằm trong giỏ (sku_id, quantity, price_at_addition). 

## **5. ĐIỀU KIỆN HOÀN THÀNH (DEFINITION OF DONE - DoD)** 

_Một User Story / Task trong Sprint 2 chỉ được coi là hoàn tất khi thỏa mãn đầy đủ các điều kiện sau:_ 

28. **Mã nguồn:** Tuân thủ kiến trúc Bounded Context, bọc response theo chuẩn TransformInterceptor và xử lý lỗi tập trung bằng HttpExceptionFilter. 

29. **Kiểm thử đơn vị:** Đạt độ bao phủ kiểm thử tối thiểu 80% cho các hàm Service cốt lõi (chạy npm run test vượt qua 100%). 

30. **Kiểm thử tích hợp:** Đã kiểm thử qua Postman / E2E với đầy đủ các mã trạng thái HTTP (200, 201, 400, 403, 404, 409). 

31. **Hiệu năng:** Các API đọc dữ liệu tần suất cao (Categories, Top Search) phản hồi dưới 100ms nhờ cơ chế Redis Cache. 

32. **Code Review:** Đã được Tech Lead (minhthien435) rà soát chất lượng code, phê duyệt Pull Request và merge vào nhánh main. 

_Tài liệu được lưu trữ trực tiếp trong repository tại:_ docs/ke-hoach-phan-cong-sprint-2.md 

Kế hoạch triển khai & Phân công nhiệm vụ Sprint 2 — Bảo mật nội bộ 

NEXUS E-COMMERCE & REALTIME AUCTION PLATFORM  |  SPRINT 2 

Kế hoạch triển khai & Phân công nhiệm vụ Sprint 2 — Bảo mật nội bộ 

