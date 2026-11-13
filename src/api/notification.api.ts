// Thông báo trong app (Hoàng, BE d1223fe / 3fdc32d, NotificationController). Cần đăng nhập.
// Giữ đúng field BE trả. Realtime (notification:new, notification:unread-count) đi qua notificationSocket (api/socket.ts).
import type {
  ApiEnvelope,
  NotificationItem,
  NotificationListMeta,
  NotificationPage,
  NotificationPreference,
  NotificationQuery,
} from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /notifications?page&limit&unreadOnly&type: mới nhất trước. BE trả { success, data: items, meta }
export async function listNotifications({ page = 1, limit = 20, unreadOnly, type }: NotificationQuery = {}): Promise<NotificationPage> {
  const envelope: ApiEnvelope<NotificationItem[]> = await http.get(ENDPOINTS.notifications.list, {
    params: { page, limit, unreadOnly: unreadOnly ? 'true' : undefined, type },
  })
  return { items: envelope.data, meta: envelope.meta as unknown as NotificationListMeta }
}

// GET /notifications/unread-count
export async function getUnreadNotificationCount(): Promise<number> {
  const { data } = await http.get<{ unreadCount: number }>(ENDPOINTS.notifications.unreadCount)
  return data.unreadCount
}

// PATCH /notifications/:id/read: BE cũng báo notification:unread-count cho mọi tab của mình
export async function markNotificationRead(id: string): Promise<{ notification: NotificationItem; unreadCount: number }> {
  const { data } = await http.patch<{ notification: NotificationItem; unreadCount: number }>(ENDPOINTS.notifications.read(id))
  return data
}

// PATCH /notifications/read-all
export async function markAllNotificationsRead(): Promise<number> {
  const { data } = await http.patch<{ unreadCount: number }>(ENDPOINTS.notifications.readAll)
  return data.unreadCount
}

// GET /notifications/preferences: mọi loại × PUSH / EMAIL. Chỉ BUYER / SELLER (Staff / Admin bị 403)
export async function getNotificationPreferences(): Promise<NotificationPreference[]> {
  const { data } = await http.get<NotificationPreference[]>(ENDPOINTS.notifications.preferences)
  return data
}

// PATCH /notifications/preferences { notificationType, channel, isEnabled }
export async function updateNotificationPreference(body: NotificationPreference): Promise<NotificationPreference> {
  const { data } = await http.patch<NotificationPreference>(ENDPOINTS.notifications.preferences, body)
  return data
}
