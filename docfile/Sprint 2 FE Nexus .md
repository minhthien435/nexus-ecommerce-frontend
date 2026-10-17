Nexus · Frontend · Sprint 2 · 16/10 → 29/10/2026

# Sprint 2: ai làm gì, làm lúc nào

Sprint 2 của FE chạy cùng lịch với Backend: 16/10 đến 29/10. Ba người bắt đầu cùng lúc và làm song song, mỗi người làm danh sách việc của mình từ trên xuống. Việc có nhãn vàng "Làm trước" là việc người khác đang chờ dùng.

**Làm song song, không chờ nhau**Không phải "người này xong rồi người kia mới làm".

**Mỗi người một luồng, một khu thư mục**Ít sửa chung file nên ít conflict.

**Bám lịch Backend**Backend có API phần nào ở sprint nào thì FE làm phần đó ở sprint đó.

Bước 1

## Ba luồng, ba người

Một luồng là con đường người dùng đi trên web. Ai giữ luồng nào thì làm mọi trang, component, API và mock của luồng đó.

Bước 2

## Lịch theo ngày

Đọc theo hàng ngang để biết một người làm gì qua từng giai đoạn. Đọc theo cột dọc để biết lúc đó cả nhóm đang làm gì. Dòng "Chờ BE" là API Backend mà việc đó cần. Bấm vào một việc để xem chi tiết.

Công Thành (A) Nguyên (B) Thảo (C) Làm trước: người khác đang chờ dùng Kéo ngang bảng để xem tới 29/10

Bước 3

## Ba lần đưa đồ cho nhau

Ngoài 3 lần này, ai làm phần người nấy. Người đưa làm xong thì merge sớm bằng Merge Request riêng và nhắn nhóm.

Bước 4

## Danh sách việc của từng người

Chọn một người để xem đúng thứ tự cần làm, đánh số từ 1.

Bước 5

## Chờ Backend làm gì

Backend làm 4 việc trong Sprint 2. Trong lúc chờ, FE làm giao diện bằng mock theo đúng định dạng dưới đây.

| Mã | Việc của Backend | API | Người BE | FE dùng ở |
| --- | --- | --- | --- | --- |
| NEX-201 | Cây danh mục 3 cấp | `GET /catalog/categories` | Dev 1 · minhthien435 | FE-207 (Công Thành) |
| NEX-202 | Tìm kiếm, lọc, phân trang, chi tiết sản phẩm | `GET /catalog/products`, `GET /catalog/products/:slug` | Dev 2 · Đăng Khoa | FE-205, FE-206, FE-207 (Công Thành) |
| NEX-203 | Biến thể SKU và tồn kho | SKU trong chi tiết sản phẩm | Dev 3 · Hoàng | FE-206 (Công Thành) |
| NEX-204 | Giỏ hàng, gộp giỏ khi đăng nhập | `/commerce/cart`, `/commerce/cart/items/:skuId` | Dev 4 · Duy | FE-204, FE-208 (Nguyên) |

### 8 câu cần hỏi Backend trước 19/10

| # | Câu hỏi | Hỏi ai | Ảnh hưởng tới |
| --- | --- | --- | --- |
| 1 | Danh sách sản phẩm có thêm `sort=popular` không? | Đăng Khoa | Featured Products trên Home |
| 2 | Có lọc theo người bán `sellerId` không? | Đăng Khoa | FE-213 trang shop |
| 3 | Sản phẩm trong danh sách trả những trường nào (giá thấp nhất, giá gốc / % giảm, ảnh chính, đánh giá, đã bán, tên shop)? | Đăng Khoa, Hoàng | Thẻ sản phẩm |
| 4 | Có trường riêng cho Home không: nổi bật, flash deal, icon danh mục? | minhthien435 | Các mục trên Home |
| 5 | `guestCartItems` gửi ở đâu: trong body đăng nhập hay gọi riêng? (`LoginDto` đang chặn trường lạ) | Duy | FE-204, form đăng nhập |
| 6 | Giỏ của khách: Backend lưu hay FE tự giữ trên máy? | Duy | FE-204 |
| 7 | `GET /commerce/cart` trả những trường nào (tên, ảnh, thuộc tính SKU, giá mới, cờ đổi giá / hết hàng)? | Duy | FE-208 |
| 8 | Cho refresh token cũ vài giây ân hạn (còn từ Sprint 1) | minhthien435 | Giữ phiên đăng nhập |

Hỏi nhanh

## Những câu hay hỏi

### Ai làm trước, ai làm sau?

Không ai chờ ai. Ngày 16/10 cả ba cùng bắt đầu. "Làm trước" chỉ là thứ tự trong danh sách của mỗi người.

### Backend chưa xong API thì làm sao?

Làm giao diện bằng mock theo đúng định dạng trong kế hoạch Backend. Backend merge API nào thì pull về, đổi VITE_API_MODE=real và kiểm tra ngay trong ngày.

### Cần sửa component của người khác thì sao?

Nhắn chủ của nó thêm giúp. Không tự sửa, không copy ra bản riêng.

### File dùng chung như routes.ts, router.tsx?

Chỉ thêm dòng của mình, không sửa dòng của người khác. Cần sửa thì tách MR riêng và báo nhóm.