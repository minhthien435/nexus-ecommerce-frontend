// Kho dữ liệu mock. Mỗi resource lấy từ 1 trong 2 nguồn:
//  - mockapi.io: nếu có VITE_MOCKAPI_URL và tên resource nằm trong VITE_MOCKAPI_RESOURCES
//  - local: seed JSON trong repo, ghi đè thay đổi vào localStorage của trình duyệt
// Lọc / sắp xếp / phân trang làm ở phía FE (xem query.js) vì dữ liệu mock nhỏ,
// tránh phụ thuộc vào cú pháp query riêng của mockapi.io.
import { ApiError } from '../client/errors'
import users from './seed/users.json'
import products from './seed/products.json'
import auctions from './seed/auctions.json'
import categories from './seed/categories.json'
import sellers from './seed/sellers.json'
import trendingKeywords from './seed/trendingKeywords.json'

const SEEDS = { users, products, auctions, categories, sellers, trendingKeywords, passwordResets: [] }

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

export const mockDelay = (ms = DELAY_MS) => new Promise((resolve) => setTimeout(resolve, ms))

const newId = (name) => `${name.slice(0, 3)}-${crypto.randomUUID().slice(0, 8)}`

function localResource(name) {
  const key = STORAGE_PREFIX + name
  const read = () => {
    try {
      const saved = localStorage.getItem(key)
      if (saved) return JSON.parse(saved)
    } catch {
      // localStorage bị chặn hoặc hỏng thì quay về seed
    }
    return structuredClone(SEEDS[name] ?? [])
  }
  const write = (items) => {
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
      const item = { id: newId(name), ...data }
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

function remoteResource(name) {
  const url = `${MOCKAPI_URL}/${name}`
  const call = async (path, init) => {
    let res
    try {
      res = await fetch(url + path, {
        ...init,
        headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
      })
    } catch {
      throw new ApiError({ statusCode: 503, errorCode: 'MOCK_UNAVAILABLE', message: 'Không gọi được mockapi.io' })
    }
    // mockapi.io trả 404 cho cả "không có bản ghi" lẫn danh sách rỗng
    if (res.status === 404) return null
    if (!res.ok) throw new ApiError({ statusCode: res.status, message: `mockapi.io lỗi ${res.status}` })
    return res.json()
  }

  return {
    all: async () => (await call('')) ?? [],
    get: (id) => call(`/${id}`),
    create: (data) => call('', { method: 'POST', body: JSON.stringify(data) }),
    // mockapi.io dùng PUT để cập nhật, gửi kèm bản ghi đầy đủ cho chắc
    update: async (id, data) => {
      const current = await call(`/${id}`)
      if (!current) return null
      return call(`/${id}`, { method: 'PUT', body: JSON.stringify({ ...current, ...data, id }) })
    },
    remove: (id) => call(`/${id}`, { method: 'DELETE' }),
  }
}

export function resource(name) {
  return MOCKAPI_URL && REMOTE_RESOURCES.has(name) ? remoteResource(REMOTE_RESOURCES.get(name)) : localResource(name)
}

// Xóa dữ liệu local đã ghi, quay về seed ban đầu. Gọi trong console: window.__resetMock()
export function resetLocalMock() {
  Object.keys(SEEDS).forEach((name) => localStorage.removeItem(STORAGE_PREFIX + name))
  localStorage.removeItem(`${STORAGE_PREFIX}session`)
}
if (import.meta.env.DEV) window.__resetMock = resetLocalMock
