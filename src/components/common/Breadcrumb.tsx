import { Fragment } from 'react'
import { Link } from 'react-router'
import {
  Breadcrumb as BreadcrumbRoot,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'

export interface BreadcrumbEntry {
  label: string
  /** Bỏ trống ở mục cuối (trang hiện tại) */
  to?: string
}

interface BreadcrumbProps {
  items: BreadcrumbEntry[]
  className?: string
}

// Đường dẫn trang: <Breadcrumb items={[{ label: 'Home', to: ROUTES.home }, { label: 'Electronics' }]} />
// Mục cuối luôn là trang hiện tại (không bấm được).
export default function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <BreadcrumbRoot className={className}>
      <BreadcrumbList>
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <Fragment key={`${item.label}-${index}`}>
              <BreadcrumbItem>
                {isLast || !item.to ? (
                  <BreadcrumbPage className={isLast ? 'max-w-xs md:max-w-md' : undefined}>{item.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={item.to}>{item.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {!isLast && <BreadcrumbSeparator />}
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </BreadcrumbRoot>
  )
}
