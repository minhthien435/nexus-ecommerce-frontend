import { cn } from '@/lib/utils'
import type { ShopStatus } from '@/types'

const STYLE: Record<ShopStatus, { label: string; className: string }> = {
  ACTIVE: { label: 'Active', className: 'bg-green-100 text-green-700' },
  SUSPENDED: { label: 'Suspended', className: 'bg-amber-100 text-amber-800' },
  CLOSED: { label: 'Closed', className: 'bg-red-100 text-red-700' },
  PENDING: { label: 'Pending', className: 'bg-slate-200 text-slate-700' },
}

export default function ShopStatusBadge({ status }: { status: ShopStatus }) {
  const style = STYLE[status] ?? STYLE.ACTIVE
  return <span className={cn('inline-flex rounded px-2 py-0.5 text-[11px] font-bold', style.className)}>{style.label}</span>
}

