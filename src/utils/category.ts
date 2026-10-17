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
