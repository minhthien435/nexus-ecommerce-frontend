import { describe, expect, it } from 'vitest'
import { getPageItems } from './pagination'

describe('getPageItems', () => {
  it('không có trang nào thì trả mảng rỗng', () => {
    expect(getPageItems(1, 0)).toEqual([])
  })

  it('chỉ 1 trang', () => {
    expect(getPageItems(1, 1)).toEqual([1])
  })

  it('trang giữa: đầu, …, 3 trang quanh trang hiện tại, …, cuối', () => {
    expect(getPageItems(6, 20)).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 20])
  })

  it('trang đầu: chỉ có … ở phía sau', () => {
    expect(getPageItems(1, 5)).toEqual([1, 2, 'ellipsis', 5])
  })

  it('khoảng trống chỉ 1 trang thì hiện số thay cho …', () => {
    expect(getPageItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('ít trang thì hiện đủ, không có …', () => {
    expect(getPageItems(3, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('trang vượt quá tổng số trang thì coi như trang cuối', () => {
    expect(getPageItems(99, 20)).toEqual([1, 'ellipsis', 19, 20])
  })

  it('trang nhỏ hơn 1 thì coi như trang 1', () => {
    expect(getPageItems(-3, 5)).toEqual(getPageItems(1, 5))
  })

  it('siblings = 2 lấy 2 trang mỗi bên', () => {
    expect(getPageItems(10, 20, 2)).toEqual([1, 'ellipsis', 8, 9, 10, 11, 12, 'ellipsis', 20])
  })
})
