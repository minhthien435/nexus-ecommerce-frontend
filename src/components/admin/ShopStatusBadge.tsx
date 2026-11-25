import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { ShopStatus } from '@/types'

const STYLE: Record<ShopStatus, string> = {
  ACTIVE: 'bg-green-100 text-green-700',
  SUSPENDED: 'bg-amber-100 text-amber-800',
  CLOSED: 'bg-red-100 text-red-700',
  PENDING: 'bg-slate-200 text-slate-700',
}

export default function ShopStatusBadge({ status }: { status: ShopStatus }) {
  const { t } = useTranslation('admin')
  const known = status in STYLE ? status : 'ACTIVE'
  return <span className={cn('inline-flex rounded px-2 py-0.5 text-[11px] font-bold', STYLE[known])}>{t(`shopStatus.${known}`)}</span>
}
