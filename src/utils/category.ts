import type { Category } from '@/types'

/** Đường đi từ danh mục gốc tới danh mục có id này: [Electronics, Headphones, Over-ear]. Không thấy thì [] */
export function findCategoryPath(tree: Category[], id: string | undefined): Category[] {
  if (!id) return []
  for (const node of tree) {
    if (node.id === id) return [node]
    const path = findCategoryPath(node.children ?? [], id)
    if (path.length) return [node, ...path]
  }
  return []
}

/** NEX-201: cây danh mục tối đa 3 cấp */
export const MAX_CATEGORY_DEPTH = 3

/** Danh mục kèm cấp (1–3) và id cha */
export interface CategoryRow {
  node: Category
  depth: number
  parentId: string | null
}

/** Làm phẳng cây theo thứ tự hiển thị (cha trước, con sau) */
export const flattenCategories = (nodes: Category[], depth = 1, parentId: string | null = null): CategoryRow[] =>
  nodes.flatMap((node) => [{ node, depth, parentId }, ...flattenCategories(node.children ?? [], depth + 1, node.id)])

const KNOWN_CATEGORY_NAMES: Record<string, string> = {
  'electronicscomputers&accessories': 'Electronics, Computers & Accessories',
  'electronicscomputers&accessor': 'Electronics & Computers',
  'home&kitchen': 'Home & Kitchen',
  'officeproducts': 'Office Products',
  'homeimprovement': 'Home Improvement',
  'homeimprovemen': 'Home Improvement',
  'musicalinstruments': 'Musical Instruments',
  'car&motorbike': 'Car & Motorbike',
  'health&personalcare': 'Health & Personal Care',
  'toys&games': 'Toys & Games',
}

/** Tự động định dạng tên danh mục bị dính chữ (từ dataset thô) thành chuỗi có khoảng trắng chuẩn */
export function formatCategoryName(name: string | undefined): string {
  if (!name) return ''
  const normalized = name.toLowerCase().replace(/\s+/g, '')
  if (KNOWN_CATEGORY_NAMES[normalized]) {
    return KNOWN_CATEGORY_NAMES[normalized]
  }

  return name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s*&\s*/g, ' & ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
}
