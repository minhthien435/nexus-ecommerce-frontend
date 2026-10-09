// Phân trang và sắp xếp trả về đúng dạng meta của API doc (§1.3.B)
export function paginate(items, { page = 1, limit = 10 } = {}) {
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

const SORTERS = {
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  popular: (a, b) => b.soldCount - a.soldCount,
  discount: (a, b) => b.discountPercent - a.discountPercent,
  ending_soon: (a, b) => new Date(a.endTime) - new Date(b.endTime),
}

export function sortItems(items, sort) {
  const compare = SORTERS[sort]
  return compare ? [...items].sort(compare) : items
}
