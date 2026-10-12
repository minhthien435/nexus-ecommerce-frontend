import { cn } from '@/utils/cn'

// Icon Material Symbols: <Icon name="gavel" className="text-[18px]" />
// Thêm icon mới nhớ thêm tên vào tham số icon_names trong index.html (giữ thứ tự a-z).
export default function Icon({ name, className, label }) {
  return (
    <span className={cn('icon', className)} aria-hidden={label ? undefined : 'true'} aria-label={label} role={label ? 'img' : undefined}>
      {name}
    </span>
  )
}
