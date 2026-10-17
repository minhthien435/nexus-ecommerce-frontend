import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Ghép class Tailwind, bỏ giá trị rỗng / false, class sau thắng class trước cùng loại: cn('h-10 px-5', 'h-11') → 'px-5 h-11'
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
