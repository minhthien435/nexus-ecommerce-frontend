// Chat 1-1, bản mock (cùng dạng chat.api.ts). Giữ trong bộ nhớ tới khi tải lại trang.
// Mỗi tài khoản có sẵn vài hội thoại mẫu: vai người mua (3 shop) và vai người bán nếu có shop (2 khách).
// Gửi tin thì vài giây sau người kia "trả lời" (kèm đang soạn tin) qua mockChatEvents, để thử realtime không cần BE.
// Lỗi theo mã CHAT_* của BE. Danh sách trả đúng dạng dòng của BE (shop / buyer / myUnreadCount), mở hội thoại trả bản ghi.
import type {
  ChatConversation,
  ChatConversationBuyer,
  ChatConversationShop,
  ChatHistoryPage,
  ChatMessage,
  ChatReadResult,
  ChatRole,
  OpenConversationBody,
  OpenedConversation,
  Product,
  SendChatMessageBody,
  SendChatMessageResult,
} from '@/types'
import { ApiError } from '../client/errors'
import seedProducts from './seed/products.json'
import seedUsers from './seed/users.json'
import { mockChatEvents } from './chatEvents'
import { currentUser } from './session'
import { allShops, findShop, productsOfShop, shopOfSeller, type ShopRecord } from './shopData'
import { mockDelay } from './store'

const products = seedProducts as Product[]
const users = seedUsers as { id: string; fullName: string; roles: string[] }[]
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

/** Bản ghi trong mock: dạng BE lưu + shop / người mua để dựng dòng danh sách */
type ConversationRecord = OpenedConversation & { shop: ChatConversationShop; buyer: ChatConversationBuyer }

const conversations: ConversationRecord[] = []
const messages = new Map<string, ChatMessage[]>()
const seeded = new Set<string>()

const REPLIES = [
  'Dạ shop còn hàng ạ, bạn đặt luôn nhé!',
  'Shop gửi bạn thêm ảnh thật sản phẩm nha.',
  'Đơn đặt trước 16h shop giao trong ngày ạ.',
  'Bạn cần tư vấn thêm size hay màu nào không ạ?',
]
const BUYER_REPLIES = ['Dạ em cảm ơn shop ạ.', 'Ok shop, em đặt liền nhé.', 'Shop gửi giúp em mã vận đơn với ạ.']

const notFound = () =>
  new ApiError({ statusCode: 404, errorCode: 'CHAT_CONVERSATION_NOT_FOUND', message: 'Conversation not found' })

const buyerOf = (id: string) => {
  const user = users.find((u) => u.id === id)
  return { fullName: user?.fullName ?? 'Nexus buyer', avatarUrl: null }
}
const shopInfo = (shop: ShopRecord) => ({ name: shop.name, slug: shop.slug, logoUrl: shop.logoUrl })

function productCard(shop: ShopRecord) {
  const product = productsOfShop(shop)[0] ?? products[0]
  return { productSlug: product.slug, name: product.name, imageUrl: product.imageUrl, minPrice: product.price }
}

function newConversation(buyerId: string, shop: ShopRecord, at: string): ConversationRecord {
  const conversation: ConversationRecord = {
    id: crypto.randomUUID(),
    buyerId,
    sellerId: shop.sellerId,
    shopId: shop.id,
    buyerUnreadCount: 0,
    sellerUnreadCount: 0,
    lastMessagePreview: null,
    lastMessageAt: null,
    createdAt: at,
    updatedAt: at,
    shop: shopInfo(shop),
    buyer: buyerOf(buyerId),
  }
  conversations.push(conversation)
  messages.set(conversation.id, [])
  return conversation
}

type NewMessage =
  | { type: 'TEXT'; text: string }
  | { type: 'IMAGE'; attachment: Extract<ChatMessage, { type: 'IMAGE' }>['attachment'] }
  | { type: 'PRODUCT'; context: Extract<ChatMessage, { type: 'PRODUCT' }>['context'] }
  | { type: 'ORDER'; context: Extract<ChatMessage, { type: 'ORDER' }>['context'] }

// Lưu 1 tin, cập nhật tin cuối + số chưa đọc của người nhận như ChatService.send của BE
function addMessage(
  conversation: ConversationRecord,
  role: ChatRole,
  body: NewMessage,
  at = new Date().toISOString(),
  clientMessageId: string = crypto.randomUUID(),
): ChatMessage {
  const base = {
    id: crypto.randomUUID(),
    conversationId: conversation.id,
    senderId: role === 'BUYER' ? conversation.buyerId : conversation.sellerId,
    senderRole: role,
    clientMessageId,
    readAt: null,
    createdAt: at,
  }
  const message = {
    ...base,
    text: body.type === 'TEXT' ? body.text : null,
    attachment: body.type === 'IMAGE' ? body.attachment : null,
    context: body.type === 'PRODUCT' || body.type === 'ORDER' ? body.context : null,
    type: body.type,
  } as ChatMessage
  messages.get(conversation.id)?.push(message)
  if (role === 'BUYER') conversation.sellerUnreadCount += 1
  else conversation.buyerUnreadCount += 1
  conversation.lastMessageAt = at
  conversation.updatedAt = at
  conversation.lastMessagePreview =
    body.type === 'TEXT'
      ? body.text.slice(0, 255)
      : body.type === 'IMAGE'
        ? 'Image'
        : body.type === 'PRODUCT'
          ? 'Product'
          : 'Order'
  return message
}

// Hội thoại mẫu của 1 tài khoản, tạo 1 lần
function seedFor(userId: string) {
  if (seeded.has(userId)) return
  seeded.add(userId)
  const own = shopOfSeller(userId)

  // Vai người mua: 3 shop khác
  allShops()
    .filter((shop) => shop.id !== own?.id && shop.status === 'ACTIVE')
    .slice(0, 3)
    .forEach((shop, i) => {
      const c = newConversation(userId, shop, minutesAgo(3000 - i * 900))
      const card = productCard(shop)
      addMessage(c, 'BUYER', { type: 'PRODUCT', context: card }, minutesAgo(2900 - i * 900))
      addMessage(
        c,
        'BUYER',
        { type: 'TEXT', text: 'Shop ơi sản phẩm này còn hàng không ạ?' },
        minutesAgo(2899 - i * 900),
      )
      addMessage(
        c,
        'SELLER',
        { type: 'TEXT', text: 'Dạ còn ạ, shop gửi bạn ảnh thật nhé.' },
        minutesAgo(2890 - i * 900),
      )
      if (card.imageUrl) {
        addMessage(
          c,
          'SELLER',
          {
            type: 'IMAGE',
            attachment: {
              url: card.imageUrl,
              key: `chat/${card.productSlug}.jpg`,
              size: 245_000,
              mimeType: 'image/jpeg',
            },
          },
          minutesAgo(2889 - i * 900),
        )
      }
      if (i === 1) {
        addMessage(
          c,
          'BUYER',
          {
            type: 'ORDER',
            context: { orderNumber: 'ORD-261108-K7QZ', status: 'SHIPPED', totalAmount: card.minPrice + 22_000 },
          },
          minutesAgo(60),
        )
        addMessage(c, 'BUYER', { type: 'TEXT', text: 'Đơn này khi nào tới vậy shop?' }, minutesAgo(59))
      }
      // Tin cũ coi như đã đọc hết, chỉ chừa tin mới nhất của shop đầu tiên là chưa đọc
      messages.get(c.id)?.forEach((m) => (m.readAt = m.createdAt))
      c.buyerUnreadCount = 0
      c.sellerUnreadCount = i === 1 ? 2 : 0
      if (i === 0) {
        const m = addMessage(c, 'SELLER', { type: 'TEXT', text: 'Hôm nay shop có mã giảm 10% đó ạ!' }, minutesAgo(30))
        m.readAt = null
      }
    })

  // Vai người bán: 2 khách nhắn tới shop của mình
  if (own) {
    users
      .filter((u) => u.id !== userId && u.roles.includes('BUYER'))
      .slice(0, 2)
      .forEach((buyer, i) => {
        const c = newConversation(buyer.id, own, minutesAgo(1500 - i * 400))
        addMessage(c, 'BUYER', { type: 'PRODUCT', context: productCard(own) }, minutesAgo(1400 - i * 400))
        addMessage(c, 'BUYER', { type: 'TEXT', text: 'Shop ơi có màu khác không ạ?' }, minutesAgo(1399 - i * 400))
        messages.get(c.id)?.forEach((m) => (m.readAt = i === 0 ? m.createdAt : null))
        c.sellerUnreadCount = i === 0 ? 0 : 2
      })
  }
}

async function me() {
  const user = await currentUser()
  seedFor(user.id)
  return user
}

function memberOf(conversationId: string, userId: string) {
  const conversation = conversations.find((c) => c.id === conversationId)
  if (!conversation) throw notFound()
  if (conversation.buyerId === userId) return { conversation, role: 'BUYER' as const }
  if (conversation.sellerId === userId) return { conversation, role: 'SELLER' as const }
  throw notFound()
}

// Người kia "đang soạn tin" rồi trả lời, để thử realtime khi chạy mock
function simulateReply(conversation: ConversationRecord, to: ChatRole) {
  const from: ChatRole = to === 'BUYER' ? 'SELLER' : 'BUYER'
  const recipientId = to === 'BUYER' ? conversation.buyerId : conversation.sellerId
  const senderId = from === 'BUYER' ? conversation.buyerId : conversation.sellerId
  const pool = from === 'SELLER' ? REPLIES : BUYER_REPLIES
  const typing = { conversationId: conversation.id, userId: senderId }
  setTimeout(() => mockChatEvents.emit(recipientId, 'typing:start', { ...typing, isTyping: true }), 700)
  setTimeout(() => {
    mockChatEvents.emit(recipientId, 'typing:stop', { ...typing, isTyping: false })
    const text = pool.at(Math.floor(Math.random() * pool.length)) ?? pool[0]
    mockChatEvents.emit(recipientId, 'message:new', addMessage(conversation, from, { type: 'TEXT', text }))
  }, 2200)
}

export async function openConversation(body: OpenConversationBody): Promise<OpenedConversation> {
  await mockDelay()
  const user = await me()
  if (body.productSlug && body.orderNumber) {
    throw new ApiError({ statusCode: 400, errorCode: 'CHAT_CONTEXT_CONFLICT', message: 'Choose one context' })
  }
  const shop = findShop(body.shopId)
  if (!shop || shop.status !== 'ACTIVE') {
    throw new ApiError({ statusCode: 404, errorCode: 'CHAT_SHOP_NOT_FOUND', message: 'Active shop not found' })
  }
  if (shop.sellerId === user.id) {
    throw new ApiError({ statusCode: 400, errorCode: 'CHAT_OWN_SHOP', message: 'Cannot chat with your own shop' })
  }
  const conversation =
    conversations.find((c) => c.buyerId === user.id && c.shopId === shop.id) ??
    newConversation(user.id, shop, new Date().toISOString())
  const recent = (type: string, key: string, value: string) =>
    messages
      .get(conversation.id)
      ?.some(
        (m) =>
          m.type === type &&
          Date.now() - Date.parse(m.createdAt) < 300_000 &&
          (m.context as Record<string, unknown> | null)?.[key] === value,
      )
  if (body.productSlug && !recent('PRODUCT', 'productSlug', body.productSlug)) {
    const product = products.find((p) => p.slug === body.productSlug)
    if (!product)
      throw new ApiError({ statusCode: 404, errorCode: 'CHAT_PRODUCT_NOT_FOUND', message: 'Product not found' })
    const message = addMessage(conversation, 'BUYER', {
      type: 'PRODUCT',
      context: { productSlug: product.slug, name: product.name, imageUrl: product.imageUrl, minPrice: product.price },
    })
    mockChatEvents.emit(conversation.sellerId, 'message:new', message)
    mockChatEvents.emit(user.id, 'message:new', message)
  }
  if (body.orderNumber && !recent('ORDER', 'orderNumber', body.orderNumber)) {
    const message = addMessage(conversation, 'BUYER', {
      type: 'ORDER',
      context: { orderNumber: body.orderNumber, status: 'PROCESSING', totalAmount: 0 },
    })
    mockChatEvents.emit(conversation.sellerId, 'message:new', message)
    mockChatEvents.emit(user.id, 'message:new', message)
  }
  // BE trả bản ghi hội thoại, không kèm shop / buyer
  const { shop: _shop, buyer: _buyer, ...record } = conversation
  return record
}

export async function listConversations(): Promise<ChatConversation[]> {
  await mockDelay()
  const user = await me()
  return conversations
    .filter((c) => c.buyerId === user.id || c.sellerId === user.id)
    .sort((a, b) => Date.parse(b.lastMessageAt ?? b.createdAt) - Date.parse(a.lastMessageAt ?? a.createdAt))
    .map((c): ChatConversation => {
      const isBuyer = c.buyerId === user.id
      return {
        id: c.id,
        shopId: c.shopId,
        myRole: isBuyer ? 'BUYER' : 'SELLER',
        shop: { ...c.shop },
        // Như BE: chỉ người bán mới thấy người mua
        buyer: isBuyer ? null : { ...c.buyer },
        lastMessagePreview: c.lastMessagePreview,
        lastMessageAt: c.lastMessageAt,
        myUnreadCount: isBuyer ? c.buyerUnreadCount : c.sellerUnreadCount,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }
    })
}

export async function getMessages(conversationId: string, cursor?: string, limit = 30): Promise<ChatHistoryPage> {
  await mockDelay()
  const user = await me()
  const { conversation } = memberOf(conversationId, user.id)
  const all = [...(messages.get(conversation.id) ?? [])].reverse()
  const start = cursor ? all.findIndex((m) => m.id === cursor) + 1 : 0
  if (cursor && start === 0)
    throw new ApiError({ statusCode: 400, errorCode: 'CHAT_INVALID_CURSOR', message: 'Invalid cursor' })
  const items = all.slice(start, start + limit)
  const more = start + limit < all.length
  return { items: items.map((m) => ({ ...m }) as ChatMessage), nextCursor: more ? (items.at(-1)?.id ?? null) : null }
}

export async function sendMessage(conversationId: string, body: SendChatMessageBody): Promise<SendChatMessageResult> {
  await mockDelay(250)
  const user = await me()
  const { conversation, role } = memberOf(conversationId, user.id)
  const existing = messages
    .get(conversation.id)
    ?.find((m) => m.senderId === user.id && m.clientMessageId === body.clientMessageId)
  if (existing) return { message: { ...existing } as ChatMessage, duplicate: true }
  if (body.type === 'TEXT' && !body.text.trim()) {
    throw new ApiError({ statusCode: 400, errorCode: 'CHAT_TEXT_REQUIRED', message: 'Message text is required' })
  }
  const message = addMessage(
    conversation,
    role,
    body.type === 'TEXT' ? { type: 'TEXT', text: body.text.trim() } : { type: 'IMAGE', attachment: body.image },
    undefined,
    body.clientMessageId,
  )
  // Như BE: báo tin mới cho người kia và các tab khác của chính mình
  mockChatEvents.emit(role === 'BUYER' ? conversation.sellerId : conversation.buyerId, 'message:new', message)
  mockChatEvents.emit(user.id, 'message:new', message)
  simulateReply(conversation, role)
  return { message: { ...message } as ChatMessage, duplicate: false }
}

export async function markRead(conversationId: string): Promise<ChatReadResult> {
  await mockDelay(150)
  const user = await me()
  const { conversation, role } = memberOf(conversationId, user.id)
  const readAt = new Date().toISOString()
  let updated = 0
  messages.get(conversation.id)?.forEach((m) => {
    if (m.senderId !== user.id && !m.readAt) {
      m.readAt = readAt
      updated += 1
    }
  })
  if (role === 'BUYER') conversation.buyerUnreadCount = 0
  else conversation.sellerUnreadCount = 0
  // Như BE: báo đã đọc cho người kia và cho chính mình (tab khác cập nhật badge)
  const event = { conversationId: conversation.id, userId: user.id, readAt }
  mockChatEvents.emit(role === 'BUYER' ? conversation.sellerId : conversation.buyerId, 'message:read', event)
  mockChatEvents.emit(user.id, 'message:read', event)
  return { readAt, updated }
}

export async function getUnreadSummary(): Promise<{ total: number }> {
  await mockDelay(150)
  const user = await me()
  const total = conversations.reduce(
    (sum, c) => sum + (c.buyerId === user.id ? c.buyerUnreadCount : c.sellerId === user.id ? c.sellerUnreadCount : 0),
    0,
  )
  return { total }
}
