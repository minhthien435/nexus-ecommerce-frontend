// Kho dữ liệu mock. Mỗi resource lấy từ 1 trong 2 nguồn:
//  - mockapi.io: nếu có VITE_MOCKAPI_URL và tên resource nằm trong VITE_MOCKAPI_RESOURCES
//  - local: seed JSON trong repo, ghi đè thay đổi vào localStorage của trình duyệt
// Lọc / sắp xếp / phân trang làm ở phía FE (xem query.ts) vì dữ liệu mock nhỏ,
// tránh phụ thuộc vào cú pháp query riêng của mockapi.io.
import type { Auction, Category, Product, Seller, User } from '@/types'
import { ApiError } from '../client/errors'
import users from './seed/users.json'
import products from './seed/products.json'
import auctions from './seed/auctions.json'
import categories from './seed/categories.json'
import sellers from './seed/sellers.json'
import trendingKeywords from './seed/trendingKeywords.json'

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

interface ResourceMap {
  users: UserRecord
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
  products: products as Product[],
  auctions: auctions as AuctionRecord[],
  categories: categories as Category[],
  sellers: sellers as Seller[],
  trendingKeywords,
  passwordResets: [],
}

const MOCKAPI_URL = (import.meta.env.VITE_MOCKAPI_URL || '').replace(/\/+$/, '')
// "users,products" hoặc "users:user,products" (tên trong code : tên resource trên mockapi.io)
const REMOTE_RESOURCES = new Map(
  (import.meta.env.VITE_MOCKAPI_RESOURCES || '')
    .split(',')
    .map((entry) => entry.split(':').map((s) => s.trim()))
    .filter(([name]) => name)
    .map(([name, remoteName]) => [name, remoteName || name]),
)
const DELAY_MS = Number(import.meta.env.VITE_MOCK_DELAY_MS ?? 400)
const STORAGE_PREFIX = 'nexus-mock:'

export const mockDelay = (ms = DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const newId = (name: string) => `${name.slice(0, 3)}-${crypto.randomUUID().slice(0, 8)}`

function localResource<K extends ResourceName>(name: K): Resource<ResourceMap[K]> {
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

function remoteResource<T extends { id: string }>(name: string): Resource<T> {
  const url = `${MOCKAPI_URL}/${name}`
  const call = async <R>(path: string, init?: RequestInit): Promise<R | null> => {
    let res: Response
    try {
      res = await fetch(url + path, {
        ...init,
        headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
      })
    } catch {
      throw new ApiError({ statusCode: 503, errorCode: 'MOCK_UNAVAILABLE', message: 'Could not connect to the server. Please try again.' })
    }
    // mockapi.io trả 404 cho cả "không có bản ghi" lẫn danh sách rỗng
    if (res.status === 404) return null
    if (!res.ok) throw new ApiError({ statusCode: res.status, message: 'Could not load data. Please try again.' })
    return res.json() as Promise<R>
  }

  return {
    all: async () => (await call<T[]>('')) ?? [],
    get: (id) => call<T>(`/${id}`),
    create: async (data) => (await call<T>('', { method: 'POST', body: JSON.stringify(data) })) as T,
    // mockapi.io dùng PUT để cập nhật, gửi kèm bản ghi đầy đủ cho chắc
    update: async (id, data) => {
      const current = await call<T>(`/${id}`)
      if (!current) return null
      return call<T>(`/${id}`, { method: 'PUT', body: JSON.stringify({ ...current, ...data, id }) })
    },
    remove: async (id) => {
      await call(`/${id}`, { method: 'DELETE' })
    },
  }
}

export function resource<K extends ResourceName>(name: K): Resource<ResourceMap[K]> {
  const remoteName = REMOTE_RESOURCES.get(name)
  return MOCKAPI_URL && remoteName ? remoteResource<ResourceMap[K]>(remoteName) : localResource(name)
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
