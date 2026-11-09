// Kho dữ liệu mock: seed JSON trong repo, thay đổi ghi vào localStorage của trình duyệt.
// Lọc / sắp xếp / phân trang làm ở phía FE (xem query.ts) vì dữ liệu mock nhỏ.
import type { Address, Auction, Category, Product, Seller, User } from '@/types'
import users from './seed/users.json'
import products from './seed/products.json'
import auctions from './seed/auctions.json'
import categories from './seed/categories.json'
import sellers from './seed/sellers.json'
import trendingKeywords from './seed/trendingKeywords.json'
import addresses from './seed/addresses.json'

// ---- Kiểu bản ghi lưu trong mock (có thêm field nội bộ BE không trả ra) ----

/** User kèm mật khẩu và trạng thái khóa đăng nhập. Mật khẩu plain text, CHỈ dùng cho demo. */
export interface UserRecord extends User {
  password: string
  failedLoginAttempts: number
  lockedUntil: string | null
}

/** Seed lưu thời gian phiên dạng "còn X phút" để đồng hồ luôn chạy khi demo */
export interface AuctionRecord extends Omit<Auction, 'startTime' | 'endTime'> {
  startsInMinutes: number | null
  endsInMinutes: number
}

export interface TrendingKeywordRecord {
  id: string
  keyword: string
}

export interface PasswordResetRecord {
  id: string
  email: string
  userId: string
  otp: string
  resetToken: string | null
  expiresAt: string
  used: boolean
}

/** Địa chỉ kèm chủ sở hữu (BE lưu user_id, không trả ra) */
export interface AddressRecord extends Address {
  userId: string
}

interface ResourceMap {
  users: UserRecord
  addresses: AddressRecord
  products: Product
  auctions: AuctionRecord
  categories: Category
  sellers: Seller
  trendingKeywords: TrendingKeywordRecord
  passwordResets: PasswordResetRecord
}
export type ResourceName = keyof ResourceMap

/** Bản ghi nào cũng có id; create() tự sinh id */
export interface Resource<T extends { id: string }> {
  all(): Promise<T[]>
  get(id: string): Promise<T | null>
  create(data: Omit<T, 'id'>): Promise<T>
  update(id: string, data: Partial<T>): Promise<T | null>
  remove(id: string): Promise<void>
}

// JSON được TypeScript suy kiểu lỏng (status là string), ép về kiểu bản ghi tương ứng
const SEEDS: { [K in ResourceName]: ResourceMap[K][] } = {
  users: users as UserRecord[],
  addresses: addresses as AddressRecord[],
  products: products as Product[],
  auctions: auctions as AuctionRecord[],
  categories: categories as Category[],
  sellers: sellers as Seller[],
  trendingKeywords,
  passwordResets: [],
}

const DELAY_MS = Number(import.meta.env.VITE_MOCK_DELAY_MS ?? 400)
const STORAGE_PREFIX = 'nexus-mock:'

export const mockDelay = (ms = DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const newId = (name: string) => `${name.slice(0, 3)}-${crypto.randomUUID().slice(0, 8)}`

export function resource<K extends ResourceName>(name: K): Resource<ResourceMap[K]> {
  type T = ResourceMap[K]
  const key = STORAGE_PREFIX + name
  const read = (): T[] => {
    try {
      const saved = localStorage.getItem(key)
      if (saved) return JSON.parse(saved) as T[]
    } catch {
      // localStorage bị chặn hoặc hỏng thì quay về seed
    }
    return structuredClone(SEEDS[name] ?? [])
  }
  const write = (items: T[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(items))
    } catch {
      // bỏ qua: chế độ ẩn danh có thể chặn localStorage
    }
  }

  return {
    async all() {
      return read()
    },
    async get(id) {
      return read().find((item) => item.id === id) ?? null
    },
    async create(data) {
      const item = { id: newId(name), ...data } as T
      write([...read(), item])
      return item
    },
    async update(id, data) {
      const items = read()
      const index = items.findIndex((item) => item.id === id)
      if (index === -1) return null
      items[index] = { ...items[index], ...data, id }
      write(items)
      return items[index]
    },
    async remove(id) {
      write(read().filter((item) => item.id !== id))
    },
  }
}

// Xóa dữ liệu local đã ghi, quay về seed ban đầu. Gọi trong console: window.__resetMock()
export function resetLocalMock() {
  Object.keys(SEEDS).forEach((name) => localStorage.removeItem(STORAGE_PREFIX + name))
  localStorage.removeItem(`${STORAGE_PREFIX}session`)
}

declare global {
  interface Window {
    __resetMock?: () => void
  }
}
if (import.meta.env.DEV) window.__resetMock = resetLocalMock
