import { useTranslation } from 'react-i18next'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'

export interface SearchableOption {
  code: string
  name: string
}

interface SearchableSelectProps {
  id: string
  options: SearchableOption[]
  /** code đang chọn ('' = chưa chọn) */
  value: string
  onChange: (code: string) => void
  onBlur?: () => void
  placeholder: string
  disabled?: boolean
  invalid?: boolean
  /** Câu khi gõ mà không có kết quả */
  emptyText?: string
}

/** Bỏ dấu tiếng Việt để gõ "sai gon" vẫn ra "Sài Gòn" */
const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()

// Ô chọn có tìm kiếm cho danh sách dài (vd 168 phường của TP.HCM): gõ để lọc (không cần dấu), ↑ ↓ chọn, Enter xác nhận,
// Esc đóng. Giá trị là code; ô hiện tên. Theo mẫu combobox của WAI-ARIA (input + listbox)
export default function SearchableSelect({
  id,
  options,
  value,
  onChange,
  onBlur,
  placeholder,
  disabled,
  invalid,
  emptyText,
}: SearchableSelectProps) {
  const { t } = useTranslation()
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const selected = options.find((o) => o.code === value)

  // Hộp thoại (Radix Dialog) bắt Esc ở pha capture trên document và đóng cả hộp: khi danh sách đang mở, chặn Esc từ window
  // (chạy trước document) để Esc chỉ đóng danh sách
  useEffect(() => {
    if (!open) return
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
      setQuery('')
    }
    window.addEventListener('keydown', onEscape, true)
    return () => window.removeEventListener('keydown', onEscape, true)
  }, [open])

  const filtered = useMemo(() => {
    const q = plain(query.trim())
    return q ? options.filter((o) => plain(o.name).includes(q)) : options
  }, [options, query])

  const show = (index: number) => {
    setActive(index)
    listRef.current?.children.item(index)?.scrollIntoView({ block: 'nearest' })
  }

  const pick = (option: SearchableOption) => {
    onChange(option.code)
    setOpen(false)
    setQuery('')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) return setOpen(true)
      const next = event.key === 'ArrowDown' ? Math.min(active + 1, filtered.length - 1) : Math.max(active - 1, 0)
      show(next)
    } else if (event.key === 'Enter' && open) {
      event.preventDefault()
      const option = filtered.at(active)
      if (option) pick(option)
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && filtered.at(active) ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        autoComplete="off"
        disabled={disabled}
        placeholder={selected ? selected.name : placeholder}
        value={open ? query : (selected?.name ?? '')}
        onFocus={() => {
          setOpen(true)
          setActive(
            Math.max(
              0,
              filtered.findIndex((o) => o.code === value),
            ),
          )
        }}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
          setActive(0)
        }}
        // Đợi trình duyệt chuyển focus xong mới đóng danh sách / báo touched: đổi DOM ngay trong lúc blur làm Radix Dialog tưởng
        // focus bị mất (activeElement = body) và kéo focus về khung hộp thoại, ô kế tiếp không nhận được click / Tab
        onBlur={() => {
          window.setTimeout(() => {
            setOpen(false)
            setQuery('')
            onBlur?.()
          }, 0)
        }}
        onKeyDown={onKeyDown}
        className={cn(
          'h-10 w-full rounded border bg-surface pr-9 pl-3 text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50',
          invalid ? 'border-danger' : 'border-input',
          open && selected && 'placeholder:text-ink',
        )}
      />
      <Icon
        name={open ? 'search' : 'expand_more'}
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[18px] text-muted"
      />
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-60 w-full list-none overflow-y-auto rounded border border-line bg-surface p-1 shadow-md"
        >
          {filtered.length === 0 ? (
            <li className="px-2.5 py-2 text-sm text-muted">{emptyText ?? t('state.noMatch')}</li>
          ) : (
            filtered.map((option, index) => (
              <li
                key={option.code}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={option.code === value}
                // mousedown thay vì click: chọn trước khi ô mất focus (onBlur đóng danh sách)
                onMouseDown={(event) => {
                  event.preventDefault()
                  pick(option)
                }}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded px-2.5 py-2 text-sm text-ink',
                  index === active && 'bg-canvas',
                  option.code === value && 'font-semibold text-action',
                )}
              >
                {option.name}
                {option.code === value && <Icon name="check" className="text-[16px]" />}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
