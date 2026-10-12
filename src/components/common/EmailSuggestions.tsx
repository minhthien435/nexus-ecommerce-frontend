import { COMMON_EMAIL_DOMAINS, getEmailSuggestion } from '@/utils/validators'

interface EmailSuggestionsProps {
  value?: string
  onChange?: (email: string) => void
  datalistId?: string
  lang?: 'en' | 'vi'
}

export default function EmailSuggestions({
  value = '',
  onChange,
  datalistId = 'email-datalist-suggestions',
  lang = 'en',
}: EmailSuggestionsProps) {
  const trimmed = (value || '').trim()

  // 1. Gợi ý sửa lỗi khi phát hiện typo tên miền
  const typoCorrection = getEmailSuggestion(trimmed)

  // 2. Tách username để gợi ý chips và datalist
  let userPrefix = trimmed
  const atIndex = trimmed.indexOf('@')
  if (atIndex !== -1) {
    userPrefix = trimmed.slice(0, atIndex)
  }

  // Chỉ hiện chips khi người dùng đã gõ ít nhất 1 ký tự và chưa gõ xong hẳn tên miền hoặc chỉ vừa gõ '@'
  const isTypingPrefix = trimmed.length > 0 && (!trimmed.includes('@') || trimmed.endsWith('@'))

  const handleSelectDomain = (domain: string) => {
    if (!onChange) return
    const prefix = userPrefix || 'user'
    onChange(`${prefix}${domain}`)
  }

  const handleAcceptCorrection = () => {
    if (!onChange || !typoCorrection) return
    onChange(typoCorrection)
  }

  return (
    <>
      {/* HTML5 datalist hỗ trợ gợi ý autocomplete tự nhiên của trình duyệt */}
      {userPrefix.length > 0 && (
        <datalist id={datalistId}>
          {COMMON_EMAIL_DOMAINS.map((domain) => (
            <option key={domain} value={`${userPrefix}${domain}`} />
          ))}
        </datalist>
      )}

      {(typoCorrection || isTypingPrefix) && (
        <div className="mt-1.5 flex flex-col gap-1.5 text-xs">
          {typoCorrection && (
            <div className="flex items-center flex-wrap gap-1.5 p-2 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs animate-fade-in">
              <span>{lang === 'en' ? '💡 Did you mean:' : '💡 Có phải bạn muốn nhập:'}</span>
              <button
                type="button"
                className="bg-amber-400 text-amber-950 rounded px-2 py-0.5 font-semibold underline hover:opacity-90 cursor-pointer"
                onClick={handleAcceptCorrection}
              >
                {typoCorrection}
              </button>
            </div>
          )}

          {isTypingPrefix && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-text-secondary text-[11px] font-medium">
                {lang === 'en' ? 'Quick domain:' : 'Chọn nhanh đuôi:'}
              </span>
              {COMMON_EMAIL_DOMAINS.map((domain) => (
                <button
                  key={domain}
                  type="button"
                  className="inline-flex items-center px-2 py-0.5 rounded-full border border-border bg-surface text-text text-[11px] font-medium cursor-pointer transition-all hover:bg-orange-50 hover:border-action hover:text-action hover:-translate-y-0.5"
                  onClick={() => handleSelectDomain(domain)}
                >
                  {domain}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}
