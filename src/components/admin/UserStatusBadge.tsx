import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { UserStatus } from '@/types'

const STYLE: Record<UserStatus, string> = {
  ACTIVE: 'bg-green-100 text-green-700',
  LOCKED: 'bg-orange-100 text-orange-700',
  SUSPENDED: 'bg-red-100 text-red-700',
}

export default function UserStatusBadge({ status }: { status: UserStatus }) {
  const { t } = useTranslation('admin')
  const known = status in STYLE ? status : 'ACTIVE'
  return <span className={cn('inline-flex rounded px-2 py-0.5 text-[11px] font-bold', STYLE[known])}>{t(`userStatus.${known}`)}</span>
}
