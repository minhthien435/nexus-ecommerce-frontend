// Ghép class Tailwind, bỏ qua giá trị rỗng / false: cn('btn', isActive && 'bg-action')
export const cn = (...classes) => classes.filter(Boolean).join(' ')
