import './PasswordStrength.css'

const checkRules = {
  hasMinLength: (pw) => (pw ? pw.length >= 8 : false),
  hasUpperCase: (pw) => /[A-Z]/.test(pw || ''),
  hasLowerCase: (pw) => /[a-z]/.test(pw || ''),
  hasNumber: (pw) => /\d/.test(pw || ''),
  hasSpecialChar: (pw) => /[!@#$%^&*]/.test(pw || ''),
}

const RULES = [
  { key: 'hasMinLength', label: 'Tối thiểu 8 ký tự' },
  { key: 'hasUpperCase', label: 'Ít nhất 1 chữ hoa (A-Z)' },
  { key: 'hasLowerCase', label: 'Ít nhất 1 chữ thường (a-z)' },
  { key: 'hasNumber', label: 'Ít nhất 1 chữ số (0-9)' },
  { key: 'hasSpecialChar', label: 'Ít nhất 1 ký tự đặc biệt (!@#$%^&*)' },
]

export default function PasswordStrength({ value = '' }) {
  const passedCount = RULES.reduce((acc, rule) => (checkRules[rule.key](value) ? acc + 1 : acc), 0)

  let level = 0
  let label = ''
  let statusClass = ''

  if (!value) {
    level = 0
    label = ''
  } else if (passedCount <= 2) {
    level = 1
    label = 'Yếu'
    statusClass = 'is-weak'
  } else if (passedCount <= 4) {
    level = 2
    label = 'Trung bình'
    statusClass = 'is-medium'
  } else {
    level = 3
    label = 'Mạnh'
    statusClass = 'is-strong'
  }

  return (
    <div className="password-strength">
      {Boolean(value) && (
        <div className="password-strength__meter-container">
          <div className="password-strength__header">
            <span className="password-strength__label">Độ mạnh mật khẩu:</span>
            <span className={`password-strength__value ${statusClass}`}>{label}</span>
          </div>
          <div className="password-strength__bars" aria-hidden="true">
            <div className={`password-strength__bar ${level >= 1 ? statusClass : ''}`} />
            <div className={`password-strength__bar ${level >= 2 ? statusClass : ''}`} />
            <div className={`password-strength__bar ${level >= 3 ? statusClass : ''}`} />
          </div>
        </div>
      )}

      <ul className="password-strength__rules" aria-label="Yêu cầu mật khẩu">
        {RULES.map((rule) => {
          const isMet = checkRules[rule.key](value)
          return (
            <li
              key={rule.key}
              className={`password-strength__rule ${isMet ? 'is-met' : 'is-unmet'}`}
            >
              <span className="password-strength__icon" aria-hidden="true">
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
