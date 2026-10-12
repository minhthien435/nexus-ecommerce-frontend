type RuleKey = 'hasMinLength' | 'hasUpperCase' | 'hasLowerCase' | 'hasNumber' | 'hasSpecialChar'

const checkRules: Record<RuleKey, (pw: string) => boolean> = {
  hasMinLength: (pw) => (pw ? pw.length >= 8 : false),
  hasUpperCase: (pw) => /[A-Z]/.test(pw || ''),
  hasLowerCase: (pw) => /[a-z]/.test(pw || ''),
  hasNumber: (pw) => /\d/.test(pw || ''),
  hasSpecialChar: (pw) => /[!@#$%^&*]/.test(pw || ''),
}

const RULES: { key: RuleKey; label: string }[] = [
  { key: 'hasMinLength', label: 'Tối thiểu 8 ký tự' },
  { key: 'hasUpperCase', label: 'Ít nhất 1 chữ hoa (A-Z)' },
  { key: 'hasLowerCase', label: 'Ít nhất 1 chữ thường (a-z)' },
  { key: 'hasNumber', label: 'Ít nhất 1 chữ số (0-9)' },
  { key: 'hasSpecialChar', label: 'Ít nhất 1 ký tự đặc biệt (!@#$%^&*)' },
]

export default function PasswordStrength({ value = '' }: { value?: string }) {
  const passedCount = RULES.reduce((acc, rule) => (checkRules[rule.key](value) ? acc + 1 : acc), 0)

  let level = 0
  let label = ''
  let textClass = ''
  let barClass = ''

  if (!value) {
    level = 0
    label = ''
  } else if (passedCount <= 2) {
    level = 1
    label = 'Yếu'
    textClass = 'text-danger'
    barClass = 'bg-danger'
  } else if (passedCount <= 4) {
    level = 2
    label = 'Trung bình'
    textClass = 'text-amber-on-white'
    barClass = 'bg-amber-on-white'
  } else {
    level = 3
    label = 'Mạnh'
    textClass = 'text-success'
    barClass = 'bg-success'
  }

  return (
    <div className="mt-2">
      {Boolean(value) && (
        <div className="mb-2">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-muted">Độ mạnh mật khẩu:</span>
            <span className={`font-semibold ${textClass}`}>{label}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 h-1" aria-hidden="true">
            <div className={`rounded-xs transition-colors duration-200 ${level >= 1 ? barClass : 'bg-line'}`} />
            <div className={`rounded-xs transition-colors duration-200 ${level >= 2 ? barClass : 'bg-line'}`} />
            <div className={`rounded-xs transition-colors duration-200 ${level >= 3 ? barClass : 'bg-line'}`} />
          </div>
        </div>
      )}

      <ul className="list-none p-2.5 m-0 flex flex-col gap-1 bg-surface border border-line rounded text-xs leading-tight" aria-label="Yêu cầu mật khẩu">
        {RULES.map((rule) => {
          const isMet = checkRules[rule.key](value)
          return (
            <li
              key={rule.key}
              className={`flex items-center gap-1.5 transition-colors duration-200 ${
                isMet ? 'text-success font-medium' : 'text-muted'
              }`}
            >
              <span className="w-3 inline-flex justify-center font-bold" aria-hidden="true">
                {isMet ? '✓' : '•'}
              </span>
              <span>{rule.label}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
