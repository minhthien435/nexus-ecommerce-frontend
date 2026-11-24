import { useTranslation } from 'react-i18next'
import { SELLER_PRODUCT_STATUS_LABEL } from '@/constants/seller'
import { cn } from '@/lib/utils'
import type { SellerProductStatus } from '@/types'

const STYLE: Record<SellerProductStatus, string> = {
  ACTIVE: 'bg-green-100 text-green-700',
  DRAFT: 'bg-slate-100 text-slate-600',
  HIDDEN: 'bg-orange-100 text-orange-700',
}

export default function ProductStatusBadge({ status }: { status: SellerProductStatus }) {
  const { t } = useTranslation('seller')
  const label = status in SELLER_PRODUCT_STATUS_LABEL ? t(`statusBadge.${status}`) : status
  return (
    <span className={cn('inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold', STYLE[status] ?? STYLE.DRAFT)}>
      {status === 'ACTIVE' && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {label}
    </span>
  )
}
