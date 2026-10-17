import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { ProductSort, SearchProductsParams } from '@/types'

export type ProductFilters = Omit<SearchProductsParams, 'limit'>

const SORTS: ProductSort[] = ['newest', 'price_asc', 'price_desc']

const toNumber = (value: string | null) => {
  if (value === null || value.trim() === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

// Bộ lọc trang tìm kiếm lưu trên URL (/search?keyword=...&categoryId=...&page=2):
// F5 giữ nguyên kết quả, nút Back quay lại bộ lọc trước, copy link gửi người khác được.
export function useProductFilters() {
  const [searchParams, setSearchParams] = useSearchParams()

  const filters = useMemo<ProductFilters>(() => {
    const sort = searchParams.get('sort') as ProductSort | null
    return {
      keyword: searchParams.get('keyword')?.trim() || undefined,
      categoryId: searchParams.get('categoryId') || undefined,
      minPrice: toNumber(searchParams.get('minPrice')),
      maxPrice: toNumber(searchParams.get('maxPrice')),
      brand: searchParams.get('brand') || undefined,
      rating: toNumber(searchParams.get('rating')),
      sort: sort && SORTS.includes(sort) ? sort : undefined,
      page: Math.max(1, Math.floor(toNumber(searchParams.get('page')) ?? 1)),
    }
  }, [searchParams])

  // Đổi bộ lọc thì về trang 1; chỉ đổi trang thì giữ nguyên bộ lọc
  const setFilters = useCallback(
    (patch: Partial<ProductFilters>) => {
      setSearchParams((current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(patch)) {
          if (value === undefined || value === null || value === '') next.delete(key)
          else next.set(key, String(value))
        }
        if (!('page' in patch)) next.delete('page')
        if (next.get('page') === '1') next.delete('page')
        return next
      })
    },
    [setSearchParams],
  )

  // Xoá mọi bộ lọc, giữ từ khóa đang tìm
  const clearFilters = useCallback(() => {
    setSearchParams((current) => {
      const keyword = current.get('keyword')
      return keyword ? new URLSearchParams({ keyword }) : new URLSearchParams()
    })
  }, [setSearchParams])

  const hasFilters = Boolean(
    filters.categoryId || filters.minPrice != null || filters.maxPrice != null || filters.brand || filters.rating,
  )

  return { filters, setFilters, clearFilters, hasFilters }
}
