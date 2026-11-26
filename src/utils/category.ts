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

// ---- Sửa cây tại chỗ bằng dữ liệu BE trả về sau khi thêm / sửa / xoá (không GET lại cả cây) ----

const bySortOrder = (a: Category, b: Category) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name)

/** Bỏ danh mục có id này (kèm các con) khỏi cây */
export function removeCategoryNode(tree: Category[], id: string): Category[] {
  return tree
    .filter((node) => node.id !== id)
    .map((node) => (node.children?.length ? { ...node, children: removeCategoryNode(node.children, id) } : node))
}

/**
 * Đặt danh mục BE vừa trả về (thêm mới, hoặc sửa / đổi cha) vào đúng chỗ trong cây.
 * Sửa thì giữ nguyên các danh mục con; các danh mục cùng cha được sắp lại theo sortOrder, rồi tên.
 */
export function upsertCategoryNode(tree: Category[], saved: Category & { parentId?: string | null }): Category[] {
  const existing = flattenCategories(tree).find((row) => row.node.id === saved.id)?.node
  const node: Category = {
    ...existing,
    id: saved.id,
    name: saved.name,
    nameVi: saved.nameVi ?? null,
    slug: saved.slug,
    isActive: saved.isActive !== false,
    sortOrder: saved.sortOrder,
  }
  const parentId = saved.parentId ?? null
  const insert = (nodes: Category[], parent: string | null): Category[] =>
    parent === null
      ? [...nodes, node].sort(bySortOrder)
      : nodes.map((n) =>
          n.id === parent ? { ...n, children: [...(n.children ?? []), node].sort(bySortOrder) } : n.children?.length ? { ...n, children: insert(n.children, parent) } : n,
        )
  return insert(removeCategoryNode(tree, saved.id), parentId)
}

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

/**
 * Tên danh mục theo ngôn ngữ giao diện: giao diện tiếng Việt và danh mục có nameVi thì dùng nameVi,
 * ngược lại dùng name (tiếng Anh, đã chỉnh chữ dính).
 */
export function localizedCategoryName(category: Pick<Category, 'name' | 'nameVi'>, language: string): string {
  const nameVi = category.nameVi?.trim()
  if (nameVi && language.toLowerCase().startsWith('vi')) return nameVi
  return formatCategoryName(category.name)
}

/**
 * Tên danh mục theo id: tra trong cây danh mục (GET /catalog/categories) để lấy nameVi, vì category của sản phẩm
 * và facets của tìm kiếm chỉ có id, name, slug. Không thấy id trong cây thì dùng fallbackName (tên tiếng Anh BE trả kèm).
 */
export function categoryNameById(
  tree: Category[],
  id: string | undefined,
  language: string,
  fallbackName?: string,
): string {
  const node = findCategoryPath(tree, id).at(-1)
  if (node) return localizedCategoryName(node, language)
  return formatCategoryName(fallbackName)
}
