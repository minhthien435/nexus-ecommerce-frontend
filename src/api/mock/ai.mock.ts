// Trợ lý AI, bản mock (cùng dạng ai.api.ts): tìm theo từ khoá trong tên sản phẩm mẫu (gõ không dấu cũng được).
// "bán chạy / hot / trending" → sản phẩm bán nhiều nhất; "mở / dẫn / open" → NAVIGATE tới sản phẩm khớp nhất;
// có ảnh → coi như nhận ra loại hàng, trả vài sản phẩm cùng danh mục. Không bịa sản phẩm ngoài dữ liệu mẫu.
import type { AiChatBody, AiChatReply, AiProductCard, Product } from '@/types'
import { ApiError } from '../client/errors'
import { tokenStore } from '../client/tokenStore'
import seedProducts from './seed/products.json'
import { allShops } from './shopData'
import { mockDelay } from './store'

const products = (seedProducts as Product[]).filter((p) => p.status === 'ACTIVE')
const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
const STOP_WORDS = new Set([
  'tim',
  'giup',
  'minh',
  'cho',
  'toi',
  'tui',
  'san',
  'pham',
  'mua',
  'co',
  'khong',
  'the',
  'find',
  'show',
  'me',
  'a',
  'cai',
  'nao',
])

function toCard(p: Product): AiProductCard {
  const shop = allShops().find((s) => s.productSellerId === p.seller.id)
  return {
    slug: p.slug,
    name: p.name,
    imageUrl: p.imageUrl,
    minPrice: p.price,
    originalPrice: p.originalPrice,
    unitsSold: p.soldCount,
    shop: shop ? { name: shop.name, slug: shop.slug } : null,
  }
}

const money = (value: number) => `${value.toLocaleString('vi-VN')}₫`

export async function sendAiMessage(body: AiChatBody): Promise<AiChatReply> {
  await mockDelay(900)
  const text = plain(body.message)
  if (body.image && !tokenStore.get()) {
    throw new ApiError({
      statusCode: 401,
      errorCode: 'AI_IMAGE_LOGIN_REQUIRED',
      message: 'Please log in to search by image',
    })
  }

  if (body.image) {
    const category = products.at(Math.floor(Math.random() * products.length))?.categoryId
    const found = products.filter((p) => p.categoryId === category).slice(0, 3)
    return {
      reply: `Mình thấy ảnh giống **${found[0]?.name ?? 'một sản phẩm'}**. Đây là ${found.length} mẫu tương tự đang bán trên Nexus.`,
      products: found.map(toCard),
      action: found.length ? { type: 'SHOW_PRODUCTS' } : null,
      suggestions: ['Có màu khác không?', 'Mẫu nào rẻ nhất?'],
    }
  }

  if (/ban chay|best ?sell|trending|popular|\bhot\b|pho bien/.test(text)) {
    const top = [...products].sort((a, b) => b.soldCount - a.soldCount).slice(0, 3)
    return {
      reply: `Đây là **${top.length} sản phẩm bán chạy nhất** trên Nexus 30 ngày qua:\n\n${top.map((p) => `- ${p.name}: ${money(p.price)}`).join('\n')}`,
      products: top.map(toCard),
      action: { type: 'SHOW_PRODUCTS' },
      suggestions: ['Mẫu nào dưới 500k?', 'Xem đồ gốm bán chạy'],
    }
  }

  // "dưới 500k" / "under 1,000k": giá tối đa (nghìn đồng)
  const priceMatch = /(?:duoi|under)\s*([\d,.]+)\s*k/.exec(text)
  const maxPrice = priceMatch ? Number(priceMatch[1].replace(/[,.]/g, '')) * 1000 : null
  const words = text
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !/\d/.test(w) && !STOP_WORDS.has(w) && w !== 'under' && w !== 'duoi')
  const scored = products
    .map((p) => ({ p, score: words.filter((w) => plain(p.name).includes(w)).length }))
    .filter(({ p, score }) => score > 0 && (maxPrice === null || p.price <= maxPrice))
    .sort((a, b) => b.score - a.score || b.p.soldCount - a.p.soldCount)
    .slice(0, 3)
    .map(({ p }) => p)

  if (scored.length === 0) {
    return {
      reply:
        'Mình chưa tìm thấy sản phẩm khớp trên Nexus. Bạn thử từ khoá khác, ví dụ **gốm**, **cà phê** hoặc **lụa** nhé.',
      products: [],
      action: null,
      suggestions: ['Sản phẩm bán chạy', 'Đồ gốm Bát Tràng'],
    }
  }

  const wantsOpen = /\b(mo|dan|open|xem chi tiet)\b/.test(text)
  return {
    reply: wantsOpen
      ? `Mình mở **${scored[0].name}** cho bạn nhé.`
      : `Mình tìm thấy **${scored.length} sản phẩm** phù hợp, rẻ nhất từ ${money(Math.min(...scored.map((p) => p.price)))}.`,
    products: scored.map(toCard),
    action: wantsOpen ? { type: 'NAVIGATE', url: `/products/${scored[0].slug}` } : { type: 'SHOW_PRODUCTS' },
    suggestions: ['Có màu khác không?', 'So sánh 2 mẫu đầu', 'Sản phẩm bán chạy'],
  }
}
