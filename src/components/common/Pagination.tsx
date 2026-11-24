import { useTranslation } from 'react-i18next'
import type { PaginationMeta } from '@/types'
import {
  Pagination as PaginationRoot,
  PaginationButton,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import { getPageItems } from '@/utils/pagination'

interface PaginationProps {
  /** meta phân trang trả về cùng danh sách (API doc §1.3.B) */
  meta: Pick<PaginationMeta, 'page' | 'totalPages' | 'hasNextPage'> & Partial<Pick<PaginationMeta, 'hasPrevPage'>>
  onPageChange: (page: number) => void
  className?: string
}

// Thanh phân trang: <Pagination meta={data.meta} onPageChange={setPage} />. Chỉ có 1 trang thì không hiện.
export default function Pagination({ meta, onPageChange, className }: PaginationProps) {
  const { t } = useTranslation()
  const { page, totalPages, hasNextPage } = meta
  const hasPrevPage = meta.hasPrevPage ?? page > 1
  if (totalPages <= 1) return null

  return (
    <PaginationRoot className={className}>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious disabled={!hasPrevPage} onClick={() => onPageChange(page - 1)} />
        </PaginationItem>
        {getPageItems(page, totalPages).map((item, index) => (
          <PaginationItem key={item === 'ellipsis' ? `gap-${index}` : item}>
            {item === 'ellipsis' ? (
              <PaginationEllipsis />
            ) : (
              <PaginationButton isActive={item === page} aria-label={t('pagination.page', { page: item })} onClick={() => onPageChange(item)}>
                {item}
              </PaginationButton>
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext disabled={!hasNextPage} onClick={() => onPageChange(page + 1)} />
        </PaginationItem>
      </PaginationContent>
    </PaginationRoot>
  )
}
