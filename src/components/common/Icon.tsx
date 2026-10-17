import { cn } from '@/lib/utils'

// Icon Material Symbols: <Icon name="gavel" className="text-[18px]" />
// Thêm icon mới nhớ thêm tên vào tham số icon_names trong index.html (giữ thứ tự a-z).
interface IconProps {
  /** Tên icon Material Symbols, ví dụ "gavel" */
  name: string
  className?: string
  /** Có label thì icon được đọc bởi trình đọc màn hình, không có thì ẩn */
  label?: string
}

export default function Icon({ name, className, label }: IconProps) {
  return (
    <span className={cn('icon', className)} aria-hidden={label ? undefined : 'true'} aria-label={label} role={label ? 'img' : undefined}>
      {name}
    </span>
  )
}
