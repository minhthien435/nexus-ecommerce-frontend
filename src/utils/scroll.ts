// Cuộn mượt, trừ khi người dùng bật giảm chuyển động
const scrollBehavior = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

/** Cuộn tới phần tử có id theo #hash, ví dụ "#addresses" */
export function scrollToSection(hash: string) {
  document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
}

export const scrollToTop = () => window.scrollTo({ top: 0, behavior: scrollBehavior() })
