import { LOW_STOCK_THRESHOLD } from '@/constants/seller'
import i18n from '@/i18n'
import type { InventoryHistoryEntry, InventoryItem, InventoryLedgerType, InventorySummary } from '@/types'
import { currentIntlLocale } from './format'

/** Cộng 4 thẻ số liệu từ danh sách SKU (bản mock; BE thật có API summary riêng) */
export function summarizeStock(items: InventoryItem[]): InventorySummary {
  return {
    totalSkus: items.length,
    onHand: items.reduce((sum, item) => sum + item.onHand, 0),
    reserved: items.reduce((sum, item) => sum + item.reserved, 0),
    lowStock: items.filter((item) => item.available <= LOW_STOCK_THRESHOLD).length,
  }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * Ô ngày (YYYY-MM-DD, giờ máy người dùng) → mốc ISO gửi BE. BE lọc created_at <= to, nên "đến ngày" phải là
 * cuối ngày đó (23:59:59.999), không thì mất hết biến động trong ngày. Ngày sai dạng thì bỏ qua.
 */
export function historyDateRange(fromDay?: string | null, toDay?: string | null): { from?: string; to?: string } {
  const at = (day: string | null | undefined, time: string) => {
    if (!day || !DAY.test(day)) return undefined
    const date = new Date(`${day}T${time}`)
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
  }
  return { from: at(fromDay, '00:00:00.000'), to: at(toDay, '23:59:59.999') }
}

/** Nhãn loại biến động theo ngôn ngữ giao diện; loại BE mới thêm mà FE chưa có nhãn thì hiện mã gốc */
export function ledgerTypeLabel(type: InventoryLedgerType | string): string {
  const key = `inventory.history.types.${type}`
  return i18n.exists(key, { ns: 'seller' }) ? i18n.t(key as 'inventory.history.types.RESTOCK', { ns: 'seller' }) : type
}

/** Người thực hiện: actorId null là hệ thống (BE ghi sẵn 'System', FE dịch) */
export const historyActorLabel = (entry: Pick<InventoryHistoryEntry, 'actorId' | 'actorName'>) =>
  entry.actorId ? entry.actorName : i18n.t('inventory.history.system', { ns: 'seller' })

/** Biến động có dấu: +20 / −2 (dấu trừ Unicode cho dễ đọc) */
export const formatStockDelta = (delta: number) =>
  `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta).toLocaleString(currentIntlLocale())}`
