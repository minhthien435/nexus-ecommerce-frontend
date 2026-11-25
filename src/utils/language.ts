// Ngôn ngữ giao diện (FE-I18N-01): danh sách ngôn ngữ, thứ tự chọn lúc mở app, lưu lựa chọn trên máy
export const LANGUAGES = ['en', 'vi'] as const
export type AppLanguage = (typeof LANGUAGES)[number]

/** Ngôn ngữ khi máy chưa chọn và tài khoản chưa lưu: tiếng Việt (đổi 25/11 khi cả nhóm đã dịch đủ). vi có đủ key như en */
export const DEFAULT_LANGUAGE: AppLanguage = 'vi'

/** Key nào thiếu thì lấy từ từ điển gốc tiếng Anh (en là khuôn của mọi ngôn ngữ) */
export const FALLBACK_LANGUAGE: AppLanguage = 'en'
export const LANGUAGE_STORAGE_KEY = 'nexus_lang'

/** Tên ngôn ngữ viết bằng chính ngôn ngữ đó, nên không cần dịch */
export const LANGUAGE_OPTIONS: readonly { value: AppLanguage; short: string; label: string }[] = [
  { value: 'en', short: 'EN', label: 'English' },
  { value: 'vi', short: 'VI', label: 'Tiếng Việt' },
]

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)
}

/** Thứ tự ưu tiên: ngôn ngữ lưu trong tài khoản (khi BE trả) → lựa chọn lưu trên máy → mặc định */
export function pickInitialLanguage({ account, stored }: { account?: unknown; stored?: unknown }): AppLanguage {
  if (isAppLanguage(account)) return account
  if (isAppLanguage(stored)) return stored
  return DEFAULT_LANGUAGE
}

/**
 * Vừa đăng nhập / mở lại phiên: tài khoản đã lưu ngôn ngữ (BE ca5d07b) thì giao diện theo tài khoản.
 * Trả null khi không cần đổi (tài khoản chưa chọn, hoặc đang dùng đúng ngôn ngữ đó).
 */
export function accountLanguageToApply(account: unknown, current: string | undefined): AppLanguage | null {
  return isAppLanguage(account) && account !== current ? account : null
}

/** Đổi ngôn ngữ lúc đã đăng nhập thì lưu cả vào tài khoản; khách hoặc tài khoản đã đúng ngôn ngữ thì thôi */
export function shouldSaveLanguageToAccount({
  signedIn,
  saved,
  next,
}: {
  signedIn: boolean
  saved: unknown
  next: AppLanguage
}): boolean {
  return signedIn && saved !== next
}

type LanguageStorage = Pick<Storage, 'getItem' | 'setItem'>

// localStorage có thể không dùng được (chế độ ẩn danh, bị chặn): khi đó coi như chưa lưu gì
function defaultStorage(): LanguageStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function readStoredLanguage(storage: LanguageStorage | null = defaultStorage()): AppLanguage | null {
  try {
    const value = storage?.getItem(LANGUAGE_STORAGE_KEY)
    return isAppLanguage(value) ? value : null
  } catch {
    return null
  }
}

export function storeLanguage(language: AppLanguage, storage: LanguageStorage | null = defaultStorage()): void {
  try {
    storage?.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Không lưu được thì lần sau mở app dùng ngôn ngữ mặc định
  }
}

/** Locale cho Intl / toLocaleString theo ngôn ngữ giao diện */
export function intlLocaleOf(language: AppLanguage): 'en-US' | 'vi-VN' {
  return language === 'vi' ? 'vi-VN' : 'en-US'
}
