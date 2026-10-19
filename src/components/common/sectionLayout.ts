import { createContext } from 'react'

/**
 * 'page': section tự bọc khung page-container (mặc định, chiếm hết bề ngang trang).
 * 'column': section nằm trong một cột đã có khung (cột phải của Home, cạnh thanh bên):
 * không bọc page-container và lưới thẻ tối đa 4 cột.
 */
export const SectionLayoutContext = createContext<'page' | 'column'>('page')
