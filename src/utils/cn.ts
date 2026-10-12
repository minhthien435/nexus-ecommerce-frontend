// Ghép class Tailwind, bỏ qua giá trị rỗng / false: cn('btn', isActive && 'bg-action')
export const cn = (...classes: Array<string | false | null | undefined | 0>) => classes.filter(Boolean).join(' ')
