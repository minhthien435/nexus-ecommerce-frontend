import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { API_MODE, notificationApi, tokenStore } from '@/api'
import { mockNotificationEvents } from '@/api/mock/notificationEvents'
import { notificationSocket } from '@/api/socket'
import { useAuth } from '@/hooks/useAuth'
import { notificationInfo } from '@/constants/notifications'
import { useToast } from '@/hooks/useToast'
import type { NotificationItem } from '@/types'
import { NotificationContext, type NotificationContextValue } from './NotificationContext'

const RECENT_LIMIT = 10

// Thông báo trong app (N1, BE d1223fe): 10 tin mới nhất + số chưa đọc cho chuông trên Header, 1 kết nối socket
// /notification cho cả app. Mọi tài khoản đã đăng nhập đều có (kể cả Staff / Admin). Đặt trong App, ngoài router.
export default function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth()
  const { showToast } = useToast()
  const userId = user?.id ?? null
  const enabled = status === 'authenticated' && Boolean(userId)

  const [recent, setRecent] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const loading = enabled && loadedFor !== userId

  // Đăng xuất / đổi tài khoản: xoá thông báo của tài khoản trước (đổi state ngay lúc render, không đợi effect)
  const [owner, setOwner] = useState(userId)
  if (owner !== userId) {
    setOwner(userId)
    setRecent([])
    setUnreadCount(0)
    setLoadedFor(null)
    setLoadError(false)
  }

  // Trang danh sách đăng ký nghe tin mới để tự thêm vào đầu
  const listeners = useRef(new Set<(item: NotificationItem) => void>())
  const subscribeNew = useCallback<NotificationContextValue['subscribeNew']>((handler) => {
    listeners.current.add(handler)
    return () => {
      listeners.current.delete(handler)
    }
  }, [])

  // ---- Tải 10 tin mới nhất ----
  useEffect(() => {
    if (!enabled || !userId) return
    let active = true
    notificationApi
      .listNotifications({ page: 1, limit: RECENT_LIMIT })
      .then(({ items, meta }) => {
        if (!active) return
        setRecent(items)
        setUnreadCount(meta.unreadCount)
        setLoadError(false)
        setLoadedFor(userId)
      })
      .catch((error: unknown) => {
        if (!active) return
        console.warn('[notifications] Could not load notifications', error)
        setLoadError(true)
        setLoadedFor(userId)
      })
    return () => {
      active = false
    }
  }, [enabled, userId, reloadKey])

  const refresh = useCallback(() => setReloadKey((k) => k + 1), [])

  // ---- Realtime: notification:new, notification:unread-count ----
  useEffect(() => {
    if (!enabled || !userId) return

    const onNew = (item: NotificationItem) => {
      setRecent((list) => [item, ...list.filter((n) => n.id !== item.id)].slice(0, RECENT_LIMIT))
      listeners.current.forEach((fn) => fn(item))
      // Màu và icon theo loại thông báo: tin vui (hoàn tiền xong, thắng đấu giá...) hiện xanh, không dùng chung icon "info"
      const info = notificationInfo(item.type)
      showToast({ type: info.tone, icon: info.icon, title: item.title, message: item.content })
    }
    const onCount = (payload: { unreadCount: number }) => setUnreadCount(payload.unreadCount)

    if (API_MODE === 'mock') {
      return mockNotificationEvents.subscribe((to, event, payload) => {
        if (to !== userId) return
        if (event === 'notification:new') onNew(payload as NotificationItem)
        else if (event === 'notification:unread-count') onCount(payload as { unreadCount: number })
      })
    }

    // BE ngắt khi token hết hạn / sai: gọi 1 API (http tự làm mới token khi 401) rồi kết nối lại, tối đa 3 lần
    let serverKicks = 0
    const handleConnect = () => {
      serverKicks = 0
    }
    const handleDisconnect = (reason: string) => {
      if (reason !== 'io server disconnect' || serverKicks >= 3) return
      serverKicks += 1
      notificationApi
        .getUnreadNotificationCount()
        .then(setUnreadCount)
        .catch((error: unknown) => console.warn('[notifications] Could not refresh the unread count', error))
        .finally(() => {
          if (tokenStore.get()) notificationSocket.connect()
        })
    }

    notificationSocket.on('connect', handleConnect)
    notificationSocket.on('disconnect', handleDisconnect)
    notificationSocket.on('notification:new', onNew)
    notificationSocket.on('notification:unread-count', onCount)
    notificationSocket.connect()
    const offToken = tokenStore.subscribe((token) => {
      if (!token) notificationSocket.disconnect()
    })

    return () => {
      offToken()
      notificationSocket.off('connect', handleConnect)
      notificationSocket.off('disconnect', handleDisconnect)
      notificationSocket.off('notification:new', onNew)
      notificationSocket.off('notification:unread-count', onCount)
      notificationSocket.disconnect()
    }
  }, [enabled, userId, showToast])

  // Bản mới nhất để chụp lại trước khi đổi (hàm truyền vào setState không chạy ngay nên không đọc được ở đó)
  const snapshot = useRef({ recent, unreadCount })
  useEffect(() => {
    snapshot.current = { recent, unreadCount }
  }, [recent, unreadCount])

  // ---- Đánh dấu đã đọc: cập nhật ngay, lỗi thì trả lại ----
  const markAsRead = useCallback(async (item: NotificationItem) => {
    if (item.isRead) return true
    setRecent((list) => list.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)))
    setUnreadCount((n) => Math.max(0, n - 1))
    try {
      const result = await notificationApi.markNotificationRead(item.id)
      setUnreadCount(result.unreadCount)
      return true
    } catch (error) {
      console.warn('[notifications] Could not mark the notification as read', error)
      setRecent((list) => list.map((n) => (n.id === item.id ? { ...n, isRead: false } : n)))
      setUnreadCount((n) => n + 1)
      return false
    }
  }, [])

  const markAllAsRead = useCallback(async () => {
    const { recent: before, unreadCount: beforeCount } = snapshot.current
    setRecent((list) => list.map((n) => (n.isRead ? n : { ...n, isRead: true })))
    setUnreadCount(0)
    try {
      setUnreadCount(await notificationApi.markAllNotificationsRead())
      return true
    } catch (error) {
      console.warn('[notifications] Could not mark all notifications as read', error)
      setRecent(before)
      setUnreadCount(beforeCount)
      return false
    }
  }, [])

  const value = useMemo<NotificationContextValue>(
    () => ({
      enabled,
      recent: enabled ? recent : [],
      unreadCount: enabled ? unreadCount : 0,
      loading,
      loadError: enabled && loadError,
      refresh,
      markAsRead,
      markAllAsRead,
      subscribeNew,
    }),
    [enabled, recent, unreadCount, loading, loadError, refresh, markAsRead, markAllAsRead, subscribeNew],
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}
