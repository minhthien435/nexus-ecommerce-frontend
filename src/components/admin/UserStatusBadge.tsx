import { cn } from '@/lib/utils'
import type { UserStatus } from '@/types'

const STYLE: Record<UserStatus, { label: string; className: string }> = {
  ACTIVE: { label: 'Active', className: 'bg-green-100 text-green-700' },
  LOCKED: { label: 'Locked', className: 'bg-orange-100 text-orange-700' },
  SUSPENDED: { label: 'Suspended', className: 'bg-red-100 text-red-700' },
}

export default function UserStatusBadge({ status }: { status: UserStatus }) {
  const style = STYLE[status] ?? STYLE.ACTIVE
  return <span className={cn('inline-flex rounded px-2 py-0.5 text-[11px] font-bold', style.className)}>{style.label}</span>
}
