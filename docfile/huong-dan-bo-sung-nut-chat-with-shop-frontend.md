# Hướng Dẫn Bổ Sung Nút "Chat Với Người Bán" & "Chat Với Shop" (Frontend)

> **Mục đích:** Tài liệu kỹ thuật chi tiết dành cho team Frontend để gắn nút kích hoạt cuộc trò chuyện với Shop từ **Trang chi tiết sản phẩm** và **Trang thông tin cửa hàng**, kết nối trực tiếp với tính năng Chat 1-1 qua WebSocket (Socket.IO) đã hoàn thiện sẵn trong hệ thống.

---

## 1. Hiện trạng kỹ thuật

### Những gì đã có sẵn 100%:
1. **Phía Seller (Người bán):**
   - Đã có trang quản trị hộp thư khách hàng hoàn chỉnh tại `frontend/src/pages/seller/SellerMessagesPage.tsx` (truy cập qua route `/seller/messages`).
   - Đầy đủ tính năng: danh sách khách, khung chat, ô nhập tin, gửi ảnh, gõ phím realtime (`typing`), đánh dấu đã đọc (`message:read`).
2. **Phía Buyer (Người mua):**
   - Đã có tab **Shop messages** trong Chat Widget tròn màu cam (`frontend/src/components/chat/ShopChatTab.tsx`).
   - Đã có hàm mở chat `openShopChat({ shopId, productSlug })` trong `frontend/src/contexts/ChatProvider.tsx`. Khi gọi hàm này, hệ thống sẽ tự động mở Chat Widget, chuyển sang tab **Shop messages** và tạo hội thoại 1-1 đính kèm sản phẩm đang xem.

### Điểm còn thiếu trên giao diện:
- Trên **Trang chi tiết sản phẩm** (`/product/:slug`) và **Trang Shop** (`/shop/:slug`), người mua hiện chỉ thấy nút *"Visit shop"* và nút *"Share"*, **chưa có bất kỳ nút bấm nào để click bắt đầu Chat với Shop**.

---

## 2. Hướng dẫn sửa cụ thể từng file

### BƯỚC 1: Thêm nút "Chat với người bán" vào thẻ người bán (`SellerCard.tsx`)

- **Vị trí file:** `frontend/src/components/catalog/SellerCard.tsx`
- **Mô tả:** Thêm prop `productSlug`, lấy hàm `openShopChat` từ `useChat()`, và đặt nút bấm cạnh nút *"Visit shop"*.

```tsx
import { Link } from 'react-router'
import { shopsApi } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { TRUST_LEVELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { SHOP_TRUST_LEVELS } from '@/constants/shop'
import { useAsync } from '@/hooks/useAsync'
import { useChat } from '@/hooks/useChat' // <-- THÊM MỚI
import { cn } from '@/lib/utils'
import type { SellerSummary, TrustLevelKey } from '@/types'

interface SellerCardProps {
  seller: SellerSummary
  shopSlug?: string | null
  productSlug?: string // <-- THÊM MỚI
}

export default function SellerCard({ seller, shopSlug, productSlug }: SellerCardProps) {
  const { openShopChat } = useChat() // <-- THÊM MỚI
  const slug = shopSlug ?? seller.shopSlug
  const shouldFetch = Boolean(slug)
  const shop = useAsync(() => (shouldFetch && slug ? shopsApi.getShop(slug) : Promise.resolve(null)), [shouldFetch, slug])

  const slugTitle = slug
    ? slug
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    : 'Shop'

  const shopName = seller.shopName?.trim() || shop.data?.name?.trim() || slugTitle
  const logoUrl = shop.data?.logoUrl || null
  const reputationScore = seller.shopName ? seller.reputationScore : (shop.data?.reputationScore ?? seller.reputationScore)
  const shopLevel = shop.data?.trustLevel
  const trustBadge = shopLevel
    ? SHOP_TRUST_LEVELS.find((l) => l.key === shopLevel) ?? SHOP_TRUST_LEVELS[3]
    : (TRUST_LEVELS[seller.trustLevel as TrustLevelKey] ?? { label: 'Standard', badgeClass: 'bg-canvas text-muted' })

  const initials = shopName
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  // Xử lý mở khung chat với shop kèm sản phẩm đang xem
  const handleChatWithSeller = () => {
    if (shop.data?.id) {
      void openShopChat({ shopId: shop.data.id, productSlug })
    }
  }

  return (
    <section aria-label="Seller" className="flex flex-wrap items-center gap-4 rounded border border-line bg-surface p-4">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={shopName}
          className="size-12 shrink-0 rounded-full border border-line object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
      ) : (
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-bold text-action" aria-hidden="true">
          {initials || <Icon name="storefront" />}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="m-0 flex flex-wrap items-center gap-2 font-semibold">
          <span className="truncate">{shopName}</span>
          <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-bold', trustBadge.badgeClass)}>{trustBadge.label}</span>
        </p>
        <p className="m-0 mt-0.5 flex items-center gap-1 text-[13px] text-muted">
          <Icon name="verified_user" className="text-[16px] text-success" />
          Reputation score{' '}
          <span className="font-semibold text-ink tabular-nums">{reputationScore}/100</span>
        </p>
      </div>

      {/* Cụm nút hành động: Chat với người bán + Ghé thăm shop */}
      <div className="flex items-center gap-2">
        {shop.data?.id && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleChatWithSeller}
            className="border-action text-action gap-1.5"
          >
            <Icon name="chat" className="text-[16px]" />
            Chat với người bán
          </Button>
        )}
        {slug && (
          <Button asChild variant="secondary" size="sm">
            <Link to={ROUTES.shop(slug)}>
              <Icon name="storefront" className="text-[16px]" />
              Visit shop
            </Link>
          </Button>
        )}
      </div>
    </section>
  )
}
```

---

### BƯỚC 2: Truyền `productSlug` từ trang chi tiết sản phẩm (`ProductDetailPage.tsx`)

- **Vị trí file:** `frontend/src/pages/catalog/ProductDetailPage.tsx`
- **Mô tả:** Tại dòng ~185, truyền thêm prop `productSlug={product.slug}` vào component `<SellerCard />`.

```tsx
// Trước:
{(product.seller.shopName || product.shopSlug) && (
  <SellerCard seller={product.seller} shopSlug={product.shopSlug} />
)}

// Sau:
{(product.seller.shopName || product.shopSlug) && (
  <SellerCard
    seller={product.seller}
    shopSlug={product.shopSlug}
    productSlug={product.slug}
  />
)}
```

---

### BƯỚC 3: Thêm nút "Chat với shop" trên Banner trang Shop (`ShopHeaderBanner.tsx`)

- **Vị trí file:** `frontend/src/components/shop/ShopHeaderBanner.tsx`
- **Mô tả:** Đặt nút **"Chat với shop"** cạnh nút *"Share"* ở góc phải banner.

```tsx
// 1. Thêm import
import { useChat } from '@/hooks/useChat'

// 2. Bên trong component ShopHeaderBanner:
export default function ShopHeaderBanner({ shop }: ShopHeaderBannerProps) {
  const { openShopChat } = useChat() // <-- Lấy hàm openShopChat
  const { showToast } = useToast()
  // ... code hiện tại ...

  return (
    // ...
    {/* Right: Action Buttons */}
    <div className="flex items-center gap-2 shrink-0 pt-1 sm:pt-3 self-end sm:self-auto">
      <Button
        type="button"
        variant="default"
        size="sm"
        onClick={() => void openShopChat({ shopId: shop.id })}
        className="h-8 sm:h-9 text-xs font-semibold bg-action text-white hover:bg-action/90 cursor-pointer gap-1.5"
      >
        <Icon name="chat" className="size-3.5" />
        Chat với shop
      </Button>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={handleShare}
        className="h-8 sm:h-9 text-xs font-semibold gap-1.5"
        title="Share shop link"
      >
        <Share2 className="size-3.5" />
        Share
      </Button>
    </div>
    // ...
  )
}
```

---

## 3. Luồng hoạt động sau khi hoàn tất (User Flow)

```mermaid
sequenceDiagram
    autonumber
    actor Buyer as Người mua (Buyer)
    participant UI as Trang Sản phẩm / Shop
    participant Widget as Chat Widget (ShopChatTab)
    participant WS as WebSocket (/chat)
    actor Seller as Người bán (/seller/messages)

    Buyer->>UI: Bấm nút "Chat với người bán"
    UI->>Widget: openShopChat({ shopId, productSlug })
    Widget->>Widget: Mở popup ChatWidget, kích hoạt tab "Shop messages"
    Widget->>WS: Mở hội thoại 1-1 và gửi tin kèm thẻ sản phẩm
    WS-->>Seller: Đẩy sự kiện message:new realtime
    Seller-->>WS: Gõ tin phản hồi (typing:start -> message:send)
    WS-->>Widget: Nhận tin nhắn ngay lập tức (không cần F5)
```

---

## 4. Checklist kiểm thử sau khi sửa

- [ ] Vào bất kỳ trang sản phẩm nào (ví dụ `/product/tata-sky-universal-remote`) $\rightarrow$ Thấy nút **"Chat với người bán"** màu viền cam/trắng cạnh nút *"Visit shop"*.
- [ ] Bấm nút **"Chat với người bán"**:
  - Nếu **chưa đăng nhập**: Tự động mở Modal đăng nhập.
  - Nếu **đã đăng nhập**: Widget chat góc phải tự bung lên, chuyển vào tab **Shop messages** với đúng cửa hàng đó và đính kèm thẻ sản phẩm đang xem.
- [ ] Vào trang Shop bất kỳ (ví dụ `/shop/nexus-official`) $\rightarrow$ Thấy nút **"Chat với shop"** trên banner header $\rightarrow$ Bấm vào mở ngay khung chat với shop.
- [ ] Mở thêm tab ẩn danh đăng nhập tài khoản Seller tại **`/seller/messages`** $\rightarrow$ Hai bên nhắn tin qua lại mượt mà, gõ phím hiện *"Đang soạn tin..."* và nhận tin nhắn ngay lập tức.

