import type { Paginated, PageParams } from '@/types'

// Phân trang và sắp xếp trả về đúng dạng meta của API doc (§1.3.B)
export function paginate<T>(items: T[], { page = 1, limit = 10 }: PageParams = {}): Paginated<T> {
  const totalItems = items.length
  const totalPages = Math.max(1, Math.ceil(totalItems / limit))
  const start = (page - 1) * limit
  return {
    items: items.slice(start, start + limit),
    meta: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  }
}

/** Các field có thể dùng để sắp xếp. Mỗi kiểu sort chỉ đọc field nó cần. */
interface Sortable {
  price?: number
  createdAt?: string
  soldCount?: number
  discountPercent?: number
  endTime?: string
}

const time = (iso?: string) => (iso ? new Date(iso).getTime() : 0)

const SORTERS = {
  price_asc: (a: Sortable, b: Sortable) => (a.price ?? 0) - (b.price ?? 0),
  price_desc: (a: Sortable, b: Sortable) => (b.price ?? 0) - (a.price ?? 0),
  newest: (a: Sortable, b: Sortable) => time(b.createdAt) - time(a.createdAt),
  popular: (a: Sortable, b: Sortable) => (b.soldCount ?? 0) - (a.soldCount ?? 0),
  discount: (a: Sortable, b: Sortable) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0),
  ending_soon: (a: Sortable, b: Sortable) => time(a.endTime) - time(b.endTime),
}

export type SortKey = keyof typeof SORTERS

export function sortItems<T extends Sortable>(items: T[], sort?: string): T[] {
  const compare = sort && sort in SORTERS ? SORTERS[sort as SortKey] : null
  return compare ? [...items].sort(compare) : items
}
