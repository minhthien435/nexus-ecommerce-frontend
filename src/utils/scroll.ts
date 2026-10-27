// Cuộn mượt, trừ khi người dùng bật giảm chuyển động
const scrollBehavior = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

/** Cuộn tới phần tử có id theo #hash, ví dụ "#addresses" */
export function scrollToSection(hash: string) {
  document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
}

export const scrollToTop = () => window.scrollTo({ top: 0, behavior: scrollBehavior() })

/** Cuộn tới lỗi đầu tiên trong form (ô aria-invalid hoặc dòng báo lỗi) và đặt con trỏ vào ô đó */
export function scrollToFirstError(form: HTMLElement | null) {
  // p.text-danger là dòng báo lỗi; không lấy span.text-danger (dấu * bắt buộc ở nhãn)
  const target = form?.querySelector<HTMLElement>('[aria-invalid="true"], p.text-danger')
  target?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
  if (target?.matches('input, select, textarea')) target.focus({ preventScroll: true })
}
