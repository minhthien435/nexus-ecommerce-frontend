import { ROUTES } from '@/constants/routes'

const INTERNAL_ORIGIN = 'https://nexus.local'
// Chặn ký tự điều khiển ASCII (tab, newline, null...) và backslash (\) để tránh lách kiểm tra origin kiểu /\evil.com
// eslint-disable-next-line no-control-regex
const UNSAFE_URL_CHARS = /[\u0000-\u001F\u007F\\]/
const VALID_SLUG = /^\/products?\/([a-zA-Z0-9_-]+)\/?$/
const VALID_AUCTION_PATH = /^\/auctions\/([a-zA-Z0-9_-]{2,100})\/?$/
const VALID_AUCTION_CODE = /^[a-zA-Z0-9_-]{2,100}$/
const VALID_SEARCH_PATH = /^\/search\/?$/

function parseInternalUrl(raw: unknown): URL | null {
  if (typeof raw !== 'string' || UNSAFE_URL_CHARS.test(raw)) return null
  const trimmed = raw.trim()
  // Chỉ nhận đường dẫn tương đối bắt đầu bằng đúng 1 dấu '/' (chặn //evil.com, https://..., javascript:...)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null
  try {
    const parsed = new URL(trimmed, INTERNAL_ORIGIN)
    if (parsed.origin !== INTERNAL_ORIGIN || UNSAFE_URL_CHARS.test(parsed.pathname)) return null
    return parsed
  } catch {
    return null
  }
}

export function productSlugOf(url: string): string | null {
  const parsed = parseInternalUrl(url)
  if (!parsed) return null
  return VALID_SLUG.exec(parsed.pathname)?.[1] ?? null
}

export function auctionIdOf(url: string): string | null {
  const parsed = parseInternalUrl(url)
  if (!parsed) return null
  return VALID_AUCTION_PATH.exec(parsed.pathname)?.[1] ?? null
}

export function searchPathOf(url: string): string {
  const parsed = parseInternalUrl(url)
  if (!parsed || !VALID_SEARCH_PATH.test(parsed.pathname)) return ROUTES.search
  const query = parsed.searchParams.get('q')?.trim() ?? ''
  return query ? `${ROUTES.search}?keyword=${encodeURIComponent(query)}` : ROUTES.search
}

export interface AiNavigateTarget {
  kind: 'product' | 'auction'
  path: string
}

export function resolveAiNavigateTarget(action: { url?: string; auctionIdOrCode?: string }): AiNavigateTarget | null {
  if (action.url !== undefined && action.url !== '') {
    const slug = productSlugOf(action.url)
    if (slug) return { kind: 'product', path: ROUTES.product(slug) }
    const auctionId = auctionIdOf(action.url)
    if (auctionId) return { kind: 'auction', path: ROUTES.auction(auctionId) }
    return null
  }
  const code = action.auctionIdOrCode?.trim()
  if (code && VALID_AUCTION_CODE.test(code)) {
    return { kind: 'auction', path: ROUTES.auction(code) }
  }
  return null
}

export function isAuctionPagePath(pathname: string): boolean {
  return pathname === ROUTES.auctions || pathname.startsWith(`${ROUTES.auctions}/`)
}
