import { describe, expect, it, vi } from 'vitest'
import type { Category } from '@/types'
import {
  categoryNameById,
  findCategoryPath,
  flattenCategories,
  formatCategoryName,
  localizedCategoryName,
  removeCategoryNode,
  upsertCategoryNode,
} from './category'
import { buildCategoryList, buildImportTemplate, downloadText, leafCategories, parseCsv } from './csv'

const cat = (id: string, name: string, children?: Category[], sortOrder = 0) =>
  ({ id, name, slug: id, isActive: true, sortOrder, children }) as Category

// Electronics › Audio › Headphones, Electronics › Phones, Books
const tree = (): Category[] => [
  cat('elec', 'Electronics', [cat('audio', 'Audio', [cat('head', 'Headphones')], 1), cat('phone', 'Phones', undefined, 2)], 1),
  cat('book', 'Books', undefined, 2),
]

describe('findCategoryPath', () => {
  it('trả đường đi từ gốc tới danh mục', () => {
    expect(findCategoryPath(tree(), 'head').map((c) => c.id)).toEqual(['elec', 'audio', 'head'])
  })

  it('không thấy hoặc không có id thì []', () => {
    expect(findCategoryPath(tree(), 'nope')).toEqual([])
    expect(findCategoryPath(tree(), undefined)).toEqual([])
  })
})

describe('flattenCategories', () => {
  it('làm phẳng cây, cha trước con sau, kèm cấp và id cha', () => {
    expect(flattenCategories(tree()).map((r) => [r.node.id, r.depth, r.parentId])).toEqual([
      ['elec', 1, null],
      ['audio', 2, 'elec'],
      ['head', 3, 'audio'],
      ['phone', 2, 'elec'],
      ['book', 1, null],
    ])
  })
})

describe('sửa cây tại chỗ', () => {
  it('xoá danh mục kèm các con', () => {
    const ids = flattenCategories(removeCategoryNode(tree(), 'audio')).map((r) => r.node.id)
    expect(ids).toEqual(['elec', 'phone', 'book'])
  })

  it('thêm danh mục gốc mới, sắp theo sortOrder', () => {
    const result = upsertCategoryNode(tree(), { ...cat('toys', 'Toys', undefined, 0), parentId: null })
    expect(result.map((c) => c.id)).toEqual(['toys', 'elec', 'book'])
  })

  it('đổi cha thì chuyển cả nhánh con theo', () => {
    const result = upsertCategoryNode(tree(), { ...cat('audio', 'Audio', undefined, 1), parentId: 'book' })
    expect(findCategoryPath(result, 'head').map((c) => c.id)).toEqual(['book', 'audio', 'head'])
  })

  it('isActive không gửi thì coi như đang bật', () => {
    const saved = { id: 'new', name: 'New', slug: 'new', parentId: 'elec' } as Category & { parentId: string }
    const node = flattenCategories(upsertCategoryNode(tree(), saved)).find((r) => r.node.id === 'new')
    expect(node?.node.isActive).toBe(true)
    expect(node?.parentId).toBe('elec')
  })
})

describe('formatCategoryName', () => {
  it('tên quen thuộc bị dính chữ', () => {
    expect(formatCategoryName('Home&Kitchen')).toBe('Home & Kitchen')
    expect(formatCategoryName('ElectronicsComputers&Accessories')).toBe('Electronics, Computers & Accessories')
  })

  it('tách chữ hoa và chuẩn hoá dấu cách', () => {
    expect(formatCategoryName('SportsOutdoors&Fitness')).toBe('Sports Outdoors & Fitness')
    expect(formatCategoryName('  Books ,Music  ')).toBe('Books, Music')
  })

  it('trống thì chuỗi rỗng', () => {
    expect(formatCategoryName(undefined)).toBe('')
  })
})

describe('localizedCategoryName', () => {
  const withVi = { name: 'Home&Kitchen', nameVi: 'Nhà bếp' }

  it('giao diện tiếng Việt và có nameVi thì dùng nameVi', () => {
    expect(localizedCategoryName(withVi, 'vi')).toBe('Nhà bếp')
    expect(localizedCategoryName(withVi, 'vi-VN')).toBe('Nhà bếp')
  })

  it('giao diện tiếng Anh thì dùng name (đã chỉnh chữ dính)', () => {
    expect(localizedCategoryName(withVi, 'en')).toBe('Home & Kitchen')
  })

  it('nameVi null, trống hoặc không có thì dùng name', () => {
    expect(localizedCategoryName({ name: 'Books', nameVi: null }, 'vi')).toBe('Books')
    expect(localizedCategoryName({ name: 'Books', nameVi: '   ' }, 'vi')).toBe('Books')
    expect(localizedCategoryName({ name: 'Books' }, 'vi')).toBe('Books')
  })
})

describe('categoryNameById', () => {
  const viTree = (): Category[] => [
    { ...cat('elec', 'Electronics', [{ ...cat('audio', 'Audio'), nameVi: 'Âm thanh' }]), nameVi: 'Điện tử' },
    cat('book', 'Books'),
  ]

  it('tra theo id ở mọi cấp, lấy nameVi khi giao diện tiếng Việt', () => {
    expect(categoryNameById(viTree(), 'elec', 'vi')).toBe('Điện tử')
    expect(categoryNameById(viTree(), 'audio', 'vi')).toBe('Âm thanh')
    expect(categoryNameById(viTree(), 'audio', 'en')).toBe('Audio')
  })

  it('danh mục chưa có nameVi thì dùng tên tiếng Anh', () => {
    expect(categoryNameById(viTree(), 'book', 'vi')).toBe('Books')
  })

  it('không thấy id trong cây thì dùng tên BE trả kèm, không có nữa thì rỗng', () => {
    expect(categoryNameById([], 'x', 'vi', 'Home&Kitchen')).toBe('Home & Kitchen')
    expect(categoryNameById(viTree(), undefined, 'vi')).toBe('')
  })
})

describe('upsertCategoryNode giữ nameVi', () => {
  it('lưu nameVi BE trả về, không có thì null', () => {
    const withVi = upsertCategoryNode(tree(), { ...cat('toys', 'Toys'), nameVi: 'Đồ chơi', parentId: null })
    expect(flattenCategories(withVi).find((r) => r.node.id === 'toys')?.node.nameVi).toBe('Đồ chơi')
    const without = upsertCategoryNode(tree(), { ...cat('toys', 'Toys'), parentId: null })
    expect(flattenCategories(without).find((r) => r.node.id === 'toys')?.node.nameVi).toBeNull()
  })
})

describe('CSV nhập hàng loạt', () => {
  it('đọc ô trong ngoặc kép, "" là 1 dấu ngoặc kép, bỏ BOM và dòng trống', () => {
    const text = '﻿name,description\r\n"Bình, gốm","Cao 30""" \r\n\r\nChén,Men lam\n'
    expect(parseCsv(text)).toEqual({
      header: ['name', 'description'],
      rows: [
        ['Bình, gốm', 'Cao 30" '],
        ['Chén', 'Men lam'],
      ],
    })
  })

  it('maxRows chỉ lấy bấy nhiêu dòng dữ liệu', () => {
    expect(parseCsv('a,b\n1,2\n3,4\n5,6', 2).rows).toEqual([
      ['1', '2'],
      ['3', '4'],
    ])
  })

  it('dòng cuối không có xuống dòng vẫn được đọc', () => {
    expect(parseCsv('a\nlast').rows).toEqual([['last']])
  })

  it('file mẫu: BOM, dòng tiêu đề 14 cột, 2 dòng ví dụ dùng mã danh mục thật', () => {
    const { header, rows } = parseCsv(buildImportTemplate('cat-123'))
    expect(buildImportTemplate().startsWith('﻿')).toBe(true)
    expect(header).toHaveLength(14)
    expect(rows).toHaveLength(2)
    expect(rows.every((row) => row[2] === 'cat-123')).toBe(true)
  })

  it('danh sách danh mục lá kèm đường dẫn, ô có dấu phẩy được đặt trong ngoặc kép', () => {
    const nodes = [cat('a', 'Home, Garden', [cat('b', 'Tools')]), cat('c', 'Books')]
    expect(leafCategories(nodes)).toEqual([
      { id: 'b', path: 'Home, Garden › Tools' },
      { id: 'c', path: 'Books' },
    ])
    expect(buildCategoryList(nodes)).toBe('﻿category_id,category\r\nb,"Home, Garden › Tools"\r\nc,Books\r\n')
  })

  it('danh sách danh mục lá dùng nameVi khi chọn tiếng Việt', () => {
    const nodes = [
      { ...cat('a', 'Electronics', [{ ...cat('b', 'Audio'), nameVi: 'Âm thanh' }]), nameVi: 'Điện tử' },
      cat('c', 'Books'),
    ]
    expect(leafCategories(nodes, 'vi')).toEqual([
      { id: 'b', path: 'Điện tử › Âm thanh' },
      { id: 'c', path: 'Books' },
    ])
    expect(buildCategoryList(nodes, 'vi')).toBe('﻿category_id,category\r\nb,Điện tử › Âm thanh\r\nc,Books\r\n')
  })

  it('tải file: tạo link tạm rồi bấm', () => {
    const createObjectURL = vi.fn(() => 'blob:fake')
    const revokeObjectURL = vi.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    downloadText('a,b', 'mau.csv')
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake')
  })
})
