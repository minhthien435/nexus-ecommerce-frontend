# Kế Hoạch Triển Khai BMAD Method 2 Tháng (8 Tuần) — Project Nexus Backend

> **Phương pháp luận:** BMAD Method (Agile/Scrum + Vertical Slicing Engineering)  
> **Thời gian:** 2 tháng (8 tuần) chia thành **4 Sprints (2 tuần/Sprint)**  
> **Tài liệu tham chiếu:** `srs-nexus-ecommerce-auction-v1.md`, `cau-truc-backend-nestjs-nexus.md` v2.2

---

## 1. Tổng Quan Lộ Trình 4 Sprints (Timeline 8 Tuần)

```mermaid
gantt
    title Lộ trình 2 tháng Backend Nexus (8 tuần - 4 Sprints)
    dateFormat  YYYY-MM-DD
    section Sprint 1
    Sprint 1: Foundation & IAM (Identity)       :s1, 2026-10-08, 14d
    section Sprint 2
    Sprint 2: Catalog & Kho hàng (Fulfillment)  :s2, after s1, 14d
    section Sprint 3
    Sprint 3: Đấu giá thời gian thực (Auction)  :s3, after s2, 14d
    section Sprint 4
    Sprint 4: Commerce, Thanh toán & Go-Live    :s4, after s3, 14d
```

| Sprint | Thời gian | Trọng tâm Sprint (Sprint Goal) | Deliverables chính |
|---|---|---|---|
| **Sprint 1** | **Tuần 1 – Tuần 2** | **Foundation & Identity (IAM)**<br/>Thiết lập bộ khung kỹ thuật vững chắc và hệ thống định danh, phân quyền RBAC | TypeORM Port 5432, Baseline Migration, Redis Queue/Cache, Outbox/Inbox primitives, First-party Auth (Argon2id, JWT Rotation), 65 Privileges Guard, User Address, Reputation Core. |
| **Sprint 2** | **Tuần 3 – Tuần 4** | **Catalog & Kho hàng (Fulfillment)**<br/>Xây dựng dữ liệu hàng hóa và cơ chế khóa giữ kho nguyên tử chống oversell | Cây danh mục 3 cấp, Sản phẩm, Biến thể SKU, Upload ảnh Supabase Storage, Tìm kiếm full-text Postgres, Tồn kho theo kho (`WH_001`), Atomic Reservation (`available_qty >= q`), Sổ cái `inventory_ledger`. |
| **Sprint 3** | **Tuần 5 – Tuần 6** | **Đấu giá thời gian thực (Auction Engine)**<br/>Triển khai tính năng phức tạp nhất của Nexus: Đấu giá độ trễ thấp $\le 300\text{ms}$ | Tạo & lên lịch phiên đấu giá, Atomic Place Bid (Optimistic lock `WHERE version = :v`), Tự động gia hạn Anti-sniping 5 phút cuối, Socket.IO broadcast, Settlement quyết toán người thắng, Recovery scanner. |
| **Sprint 4** | **Tuần 7 – Tuần 8** | **Commerce, Vận chuyển & Hardening**<br/>Khép kín chu trình đặt hàng, thanh toán tiền và chuẩn bị Go-Live | Giỏ hàng, Checkout Process Manager (State Machine), Stripe Payment (Webhook rawBody HMAC), Khuyến mãi & Voucher, Adapter GHN/GHTK, Notification email/push, Centralized Event Logs, Test tải K6. |

---

## 2. Danh Mục 6 Epics Lớn (Ánh Xạ từ SRS)

Toàn bộ phạm vi của SRS được bóc tách thành 6 Epics chuẩn Bounded Context:

* **EPIC-01: Identity & Access Management (SRS §3.1.1, §3.1.2)**
  * Quản lý người dùng, tài khoản, xác thực First-party JWT, Token Family rotation, ma trận 65 quyền (Privileges), sổ địa chỉ chuẩn logistics, điểm uy tín và phạt điểm.
* **EPIC-02: Product Catalog & Search Discovery (SRS §3.3)**
  * Cây danh mục phân cấp tối đa 3 cấp, thông tin sản phẩm, SKU biến thể, thư viện ảnh (tối đa 5 ảnh qua Storage), công cụ tìm kiếm và lọc sản phẩm.
* **EPIC-03: Realtime Auction & Anti-Sniping Engine (SRS §3.5)**
  * Quản lý vòng đời đấu giá (`DRAFT` → `SCHEDULED` → `ACTIVE` → `ENDED` → `SETTLED`), đặt giá nguyên tử có retry, anti-sniping, Socket.IO broadcast, quyết toán phiên.
* **EPIC-04: Shopping Cart, Checkout & Stripe Payment (SRS §3.4)**
  * Quản lý giỏ hàng active, Checkout Process Manager đa bước phối hợp với kho hàng, tạo đơn hàng tách seller, cổng Stripe và xử lý webhook idempotent.
* **EPIC-05: Inventory Ledger & Multi-Carrier Logistics (SRS §3.6)**
  * Quản lý kho vật lý, khóa giữ tồn kho atomic chống oversell, ghi nhận sổ cái bất biến append-only, tính phí vận chuyển và tạo vận đơn GHN/GHTK.
* **EPIC-06: Notifications & Centralized Observability (SRS §3.2)**
  * Kênh thông báo Email/Push, tùy chọn nhận tin người dùng, sổ nhật ký sự kiện hệ thống `event_logs`, giám sát Message Broker health.

---

## 3. Chi Tiết Sprint 1: Kế Hoạch Thực Thi (Sprint 1 Backlog)

### Mục tiêu Sprint 1 (Sprint Goal)
> *"Hoàn thiện bộ khung kỹ thuật nền tảng (Database, Redis, Outbox/Inbox primitives) và đưa toàn bộ nghiệp vụ Identity & Access Management (IAM) vào hoạt động với kiểm thử tự động đạt 100% pass."*

```text
SPRINT 1 BACKLOG (8 User Stories)
├── STORY-S1-01: Foundation Database & Baseline Stamp
├── STORY-S1-02: Infrastructure Primitives (Outbox, Inbox, Audit, Idempotency)
├── STORY-S1-03: User Registration & Argon2id Password Hashing
├── STORY-S1-04: User Authentication & JWT Access/Refresh Token Family
├── STORY-S1-05: Token Refresh & Reuse Detection Mechanism
├── STORY-S1-06: RBAC Authorization & 65 Privileges Guard
├── STORY-S1-07: User Profile, Password Management & Address Book
└── STORY-S1-08: Reputation Summary & Trust Level Engine
```

---

## 4. Đặc Tả Chi Tiết Từng User Story Trong Sprint 1 (Chuẩn BMAD)

---

### 🟢 STORY-S1-01: Foundation Database & Baseline Stamp
* **User Story:**
  * **As a:** Backend Developer & System Operator
  * **I want to:** Thiết lập kết nối TypeORM tới Supabase PostgreSQL qua cổng 5432 và nạp Baseline database
  * **So that:** Ứng dụng có thể truy vấn và ghi dữ liệu ổn định mà không bị ngắt kết nối do connection pooler.
* **Bounded Context & Layers:**
  * Context: `infrastructure/database`
  * Impact: `TypeOrmModule`, `data-source.ts`, `BaselineMigration`.
* **Acceptance Criteria (AC):**
  - [ ] **AC-1 (Connection):** Ứng dụng kết nối thành công tới Supabase qua `DATABASE_URL` (Port 5432 Direct/Session). Cấm dùng cổng 6543 cho TypeORM runtime.
  - [ ] **AC-2 (Baseline Verification):** Migration đầu tiên tạo bảng `public.schema_versions` và kiểm tra thành phần `nexus_baseline`. Nếu chưa có, thực thi tuần tự 7 file SQL baseline (`0000_foundation.sql` → `0006_notification.sql`).
  - [ ] **AC-3 (Connection Budget):** Cấu hình `max: 10` cho pool size để không làm cạn kiệt connection pool của Supabase.
* **Definition of Done (DoD):**
  - [ ] Script `npm run migration:run` chạy thành công không có lỗi.
  - [ ] Health indicator `/health/ready` báo trạng thái database `UP`.

---

### 🟢 STORY-S1-02: Infrastructure Primitives (Outbox, Inbox, Audit, Idempotency)
* **User Story:**
  * **As a:** System Architect
  * **I want to:** Xây dựng sẵn các module dùng chung: Outbox Writer, Inbox Consumer Checker, Audit Logger và Redis Idempotency Interceptor
  * **So that:** Mọi nghiệp vụ từ Sprint 1 trở đi đều có sẵn công cụ để ghi nhận sự kiện và kiểm soát trùng lặp mà không cần code lại.
* **Bounded Context & Layers:**
  * Context: `infrastructure`
  * Impact: `outbox/`, `inbox/`, `audit/`, `idempotency/`, `redis/`.
* **Acceptance Criteria (AC):**
  - [ ] **AC-1 (Outbox Writer):** Cung cấp hàm `outboxWriter.save(events)` ghi nhận domain events vào `<schema>.outbox_events` trong cùng transaction DB.
  - [ ] **AC-2 (Inbox Checker):** Cung cấp hàm kiểm tra và ghi nhận `<schema>.processed_events(event_id, consumer_handler)`. Nếu `event_id` đã tồn tại, trả về `false` để bỏ qua xử lý.
  - [ ] **AC-3 (Audit Writer):** Cung cấp hàm ghi nhật ký bất biến vào `<schema>.audit_logs`.
  - [ ] **AC-4 (HTTP Idempotency):** Interceptor chặn header `Idempotency-Key`, cache response trên Redis với TTL định sẵn; nếu request cùng key đang chạy thì trả về `409 Conflict`.
* **Definition of Done (DoD):**
  - [ ] Unit test và Integration test cho Outbox, Inbox, Idempotency pass 100%.

---

### 🟢 STORY-S1-03: User Registration & Argon2id Password Hashing
* **User Story:**
  * **As a:** Khách ghé thăm (Guest User)
  * **I want to:** Đăng ký tài khoản mới bằng email, số điện thoại, họ tên, CCCD và mật khẩu
  * **So that:** Tôi có thể sở hữu tài khoản thành viên để mua sắm và tham gia đấu giá trên Nexus.
* **Bounded Context & Layers:**
  * Context: `modules/identity`
  * Impact: `domain/entities/user.entity.ts`, `application/use-cases/register-user.use-case.ts`, `infrastructure/persistence/`, `presentation/http/auth.controller.ts`.
* **Acceptance Criteria (AC):**
  - [ ] **AC-1 (Validation):** Kiểm tra email hợp lệ (citext), số điện thoại chuẩn Việt Nam, CCCD (identity_number) đủ 12 chữ số, mật khẩu tối thiểu 8 ký tự gồm chữ hoa, chữ thường, số.
  - [ ] **AC-2 (Uniqueness):** Báo lỗi `409 Conflict` nếu email, số điện thoại hoặc CCCD đã được đăng ký trước đó.
  - [ ] **AC-3 (Security):** Mật khẩu bắt buộc băm bằng thuật toán **Argon2id** trước khi lưu vào cột `password_hash`.
  - [ ] **AC-4 (Default Role):** Tài khoản mới tự động được gán role `BUYER` và cấp độ uy tín mặc định `STANDARD` (điểm 50).
  - [ ] **AC-5 (Outbox Event):** Ghi nhận sự kiện `UserRegistered` vào `identity.outbox_events` trong cùng transaction tạo user.
* **Definition of Done (DoD):**
  - [ ] API `POST /api/v1/auth/register` hoạt động.
  - [ ] Unit test kiểm tra validation và mã hóa password pass.

---

### 🟢 STORY-S1-04: User Authentication & JWT Access/Refresh Token Family
* **User Story:**
  * **As a:** Người dùng đã có tài khoản
  * **I want to:** Đăng nhập bằng email và mật khẩu
  * **So that:** Tôi nhận được Access Token và Refresh Token để truy cập các tính năng của hệ thống.
* **Bounded Context & Layers:**
  * Context: `modules/identity`
  * Impact: `application/use-cases/login.use-case.ts`, `infrastructure/security/jwt.service.ts`, `presentation/http/auth.controller.ts`.
* **Acceptance Criteria (AC):**
  - [ ] **AC-1 (Credentials Check):** Kiểm tra thông tin đăng nhập; nếu sai email hoặc mật khẩu, báo lỗi chung `401 Unauthorized`.
  - [ ] **AC-2 (Brute-force Limiter):** Tự động khóa tạm thời sau 5 lần đăng nhập sai liên tiếp (`MAX_LOGIN_ATTEMPTS`).
  - [ ] **AC-3 (Token Issuance):** Cấp Access Token (JWT thời hạn 60 phút) chứa `userId`, `roles`, và `familyId`.
  - [ ] **AC-4 (Refresh Token Hash):** Sinh chuỗi ngẫu nhiên Refresh Token bảo mật cao, **hash bằng SHA-256** và lưu vào bảng `identity.refresh_tokens` cùng thời hạn 7 ngày.
* **Definition of Done (DoD):**
  - [ ] API `POST /api/v1/auth/login` hoạt động.
  - [ ] Log hệ thống không làm lộ mật khẩu (đã mask/redact qua Pino).

---

### 🟢 STORY-S1-05: Token Refresh & Reuse Detection Mechanism
* **User Story:**
  * **As a:** Ứng dụng phía Client
  * **I want to:** Gửi Refresh Token để xin Access Token mới khi token cũ hết hạn
  * **So that:** Phiên làm việc của người dùng không bị gián đoạn mà vẫn đảm bảo tính an toàn.
* **Bounded Context & Layers:**
  * Context: `modules/identity`
  * Impact: `application/use-cases/refresh-token.use-case.ts`, `presentation/http/auth.controller.ts`.
* **Acceptance Criteria (AC):**
  - [ ] **AC-1 (Rotation):** Mỗi lần refresh thành công, thu hồi token cũ (`revoked = true`) và cấp phát một Refresh Token mới trong cùng một `token_family`.
  - [ ] **AC-2 (Reuse Detection):** Nếu một Refresh Token đã bị thu hồi (`revoked = true`) lại được gửi lên hệ thống → Đánh dấu nghi vấn rò rỉ token, lập tức **thu hồi toàn bộ Token Family của phiên đó** và bắt buộc đăng nhập lại.
* **Definition of Done (DoD):**
  - [ ] API `POST /api/v1/auth/refresh` hoạt động.
  - [ ] Unit test kiểm thử thành công ca phát hiện tái sử dụng token (Reuse Detection).

---

### 🟢 STORY-S1-06: RBAC Authorization & 65 Privileges Guard
* **User Story:**
  * **As a:** Hệ thống Backend
  * **I want to:** Kiểm soát quyền hạn truy cập của người dùng dựa trên 65 Privileges định sẵn (SRS §2.7)
  * **So that:** Người dùng chỉ có thể thực hiện những hành vi mà vai trò của họ được phép.
* **Bounded Context & Layers:**
  * Context: `common/guards`, `modules/identity`
  * Impact: `common/decorators/require-privileges.decorator.ts`, `common/guards/privileges.guard.ts`.
* **Acceptance Criteria (AC):**
  - [ ] **AC-1 (Decorator):** Cung cấp decorator `@RequirePrivileges('AUCTION.BID')` gắn trên Controller/Endpoint.
  - [ ] **AC-2 (Guard):** `PrivilegesGuard` đọc danh sách quyền của User từ Redis cache (`perm:role:{roleId}`). Nếu cache rỗng, truy vấn DB `identity.role_privileges` và cache lại trong 10 phút.
  - [ ] **AC-3 (Denial):** Trả về `403 Forbidden` nếu người dùng không đủ quyền theo ma trận SRS §2.7.
* **Definition of Done (DoD):**
  - [ ] Bộ Guard hoạt động xuyên suốt hệ thống và có unit test kiểm thử phân quyền các role `ADMIN`, `SELLER`, `BUYER`.

---

### 🟢 STORY-S1-07: User Profile, Password Management & Address Book
* **User Story:**
  * **As a:** Người dùng đã đăng nhập
  * **I want to:** Xem và cập nhật thông tin cá nhân, đổi mật khẩu và quản lý danh sách địa chỉ giao hàng
  * **So that:** Tôi có thể lưu sẵn địa chỉ phục vụ cho việc tính phí ship và nhận hàng sau này.
* **Bounded Context & Layers:**
  * Context: `modules/identity`
  * Impact: `presentation/http/me.controller.ts`, `user-addresses.controller.ts`.
* **Acceptance Criteria (AC):**
  - [ ] **AC-1 (Profile):** Xem và cập nhật họ tên, ngày sinh, giới tính, địa chỉ thường trú.
  - [ ] **AC-2 (Password Change):** Đổi mật khẩu yêu cầu nhập đúng mật khẩu hiện tại; mật khẩu mới không được trùng mật khẩu cũ.
  - [ ] **AC-3 (Address Book):** Thêm, sửa, xóa sổ địa chỉ người dùng (`identity.user_addresses`), hỗ trợ cờ `is_default`, lưu mã tỉnh/thành, quận/huyện, phường/xã phục vụ tích hợp đơn vị vận chuyển GHN/GHTK.
* **Definition of Done (DoD):**
  - [ ] Bộ API `/api/v1/me/*` và `/api/v1/me/addresses` hoạt động chuẩn REST.

---

### 🟢 STORY-S1-08: Reputation Summary & Trust Level Engine
* **User Story:**
  * **As a:** Người dùng và Quản trị viên
  * **I want to:** Xem điểm uy tín, cấp độ tin cậy và lịch sử đánh giá
  * **So that:** Tôi biết được mức độ đáng tin cậy của đối tác trước khi giao dịch hoặc tham gia đấu giá.
* **Bounded Context & Layers:**
  * Context: `modules/identity`
  * Impact: `domain/services/reputation-calculator.ts`, `presentation/http/reputation.controller.ts`.
* **Acceptance Criteria (AC):**
  - [ ] **AC-1 (Reputation Summary):** Hiển thị điểm số uy tín (`reputation_score`), cấp độ tin cậy (`trust_level`: `UNTRUSTED`, `STANDARD`, `TRUSTED`, `VERIFIED_ELITE`).
  - [ ] **AC-2 (Eligibility Rules):** Cung cấp hàm kiểm tra điều kiện tham gia đấu giá (điểm $\ge 40$ để Bid, điểm $\ge 50$ để mở phiên đấu giá).
  - [ ] **AC-3 (Penalties):** Lưu vết lịch sử phạt điểm (`identity.penalties`) và tự động hạ cấp độ tin cậy nếu vi phạm.
* **Definition of Done (DoD):**
  - [ ] API xem uy tín hoạt động và cung cấp Facade `IdentityPublicApi.getTrustLevel()` cho module Auction dùng sau này.

---

## 5. Hướng Dẫn Vận Hành BMAD Hàng Ngày

Khi bắt tay vào code, bạn chỉ cần phối hợp các kỹ năng của BMAD theo chu trình sau:

```text
1. Chọn 1 Story từ Sprint 1 Backlog (Ví dụ: STORY-S1-03)
   ↓
2. Chạy lệnh: bmad-build
   (Agent tiến hành viết code 4 tầng: Domain -> Application -> Infra -> Presentation)
   ↓
3. Chạy lệnh: bmad-code-review
   (Rà soát ranh giới module và kiểm tra lỗ hổng bảo mật)
   ↓
4. Chạy lệnh: bmad-qa-generate-e2e-tests
   (Sinh test tự động kiểm chứng đúng các Acceptance Criteria)
   ↓
5. Tick hoàn thành Definition of Done (DoD) -> Chuyển sang Story tiếp theo
```

---

## 6. Tổng Kết

Kế hoạch 2 tháng này giúp bạn:
1. **Không bị trễ hạn:** Chia nhỏ 2 tháng thành 4 cột mốc rõ ràng, kết thúc mỗi 2 tuần đều có sản phẩm chạy được thực tế.
2. **Tuân thủ đúng SRS:** Từng User Story đều trích xuất trực tiếp từ các điều khoản của SRS Nexus.
3. **Chắc chắn từng bước:** Làm xong Sprint 1 thì nền móng và Auth đã hoàn thiện 100%, sẵn sàng làm bàn đạp cho Sprint 2 (Catalog/Kho) và Sprint 3 (Đấu giá thời gian thực).
