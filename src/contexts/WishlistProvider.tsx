import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { engagementApi, toApiError } from '@/api'
import i18n from '@/i18n'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useToast } from '@/hooks/useToast'
import { toggleWishlistSet } from '@/utils/engagement'
import { WishlistContext, type WishlistTarget } from './WishlistContext'

const PAGE_LIMIT = 100
const MAX_PREFETCH_PAGES = 5

async function fetchAllWishlistedIds(): Promise<Set<string>> {
  const first = await engagementApi.getWishlist({ page: 1, limit: PAGE_LIMIT })
  const ids = new Set(first.items.map((item) => item.id))
  const extraPages = Math.min(first.meta.totalPages, MAX_PREFETCH_PAGES)
  if (extraPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: extraPages - 1 }, (_, i) =>
        engagementApi.getWishlist({ page: i + 2, limit: PAGE_LIMIT }),
      ),
    )
    for (const page of rest) {
      for (const item of page.items) ids.add(item.id)
    }
  }
  return ids
}

export default function WishlistProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const { openModal } = useAuthModal()
  const { showToast } = useToast()
  const userId = status === 'authenticated' ? (user?.id ?? null) : null

  const [store, setStore] = useState<{ ownerId: string | null; ids: Set<string> }>({
    ownerId: null,
    ids: new Set(),
  })
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set())
  const pendingRef = useRef<Set<string>>(new Set())

  const activeIds = useMemo(
    () => (userId && store.ownerId === userId ? store.ids : new Set<string>()),
    [userId, store],
  )

  const loadForUser = useCallback(async (targetUserId: string, isCancelled?: () => boolean) => {
    try {
      const fetched = await fetchAllWishlistedIds()
      if (isCancelled?.()) return
      setStore((prev) => {
        if (prev.ownerId !== targetUserId) {
          return { ownerId: targetUserId, ids: fetched }
        }
        // Giữ nguyên các món đang chờ API toggle chưa xong để không nhảy nhấp nháy
        const merged = new Set(fetched)
        for (const inflightId of pendingRef.current) {
          if (prev.ids.has(inflightId)) merged.add(inflightId)
          else merged.delete(inflightId)
        }
        return { ownerId: targetUserId, ids: merged }
      })
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('[wishlist] Failed to preload wishlist IDs:', error)
      }
    }
  }, [])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void loadForUser(userId, () => cancelled)
    return () => {
      cancelled = true
    }
  }, [userId, loadForUser])

  const refreshWishlist = useCallback(async () => {
    if (!userId) return
    await loadForUser(userId)
  }, [userId, loadForUser])

  const isWishlisted = useCallback((productId: string) => activeIds.has(productId), [activeIds])
  const isPending = useCallback((productId: string) => pendingIds.has(productId), [pendingIds])

  const toggleWishlist = useCallback(
    async (product: WishlistTarget): Promise<boolean | null> => {
      if (!userId) {
        const redirectTo = `${window.location.pathname}${window.location.search}`
        openModal('login', { redirectTo })
        return null
      }
      const id = product.id.trim()
      if (!id || pendingRef.current.has(id)) return null

      const { nextIds, wishlisted } = toggleWishlistSet(activeIds, id)
      pendingRef.current.add(id)
      setPendingIds(new Set(pendingRef.current))
      setStore({ ownerId: userId, ids: nextIds })

      try {
        const res = wishlisted
          ? await engagementApi.addToWishlist(id)
          : await engagementApi.removeFromWishlist(id)
        setStore((prev) => {
          if (prev.ownerId !== userId) return prev
          const synced = toggleWishlistSet(prev.ids, id, res.wishlisted)
          return { ownerId: userId, ids: synced.nextIds }
        })
        // Góp ý test 25/11: bấm tim xong phải thấy phản hồi (thêm / bỏ đều báo, kèm tên sản phẩm nếu có)
        showToast({
          type: 'success',
          title: i18n.t(res.wishlisted ? 'wishlist.toastAdded' : 'wishlist.toastRemoved', { ns: 'engagement' }),
          message: product.name || undefined,
        })
        return res.wishlisted
      } catch (error) {
        setStore((prev) => {
          if (prev.ownerId !== userId) return prev
          const rolledBack = toggleWishlistSet(prev.ids, id, !wishlisted)
          return { ownerId: userId, ids: rolledBack.nextIds }
        })
        showToast({
          type: 'error',
          title: i18n.t('wishlist.toastUpdateFailed', { ns: 'engagement' }),
          message: toApiError(error).message,
        })
        return null
      } finally {
        pendingRef.current.delete(id)
        setPendingIds(new Set(pendingRef.current))
      }
    },
    [userId, activeIds, openModal, showToast],
  )

  const value = useMemo(
    () => ({
      isWishlisted,
      isPending,
      wishlistedCount: activeIds.size,
      toggleWishlist,
      refreshWishlist,
    }),
    [isWishlisted, isPending, activeIds.size, toggleWishlist, refreshWishlist],
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}
