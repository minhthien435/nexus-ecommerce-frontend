// BR-03: sản phẩm OUT_OF_STOCK (hoặc tồn kho khả dụng = 0) vẫn hiển thị nhưng không mua được
export const isOutOfStock = (product) => product.status === 'OUT_OF_STOCK' || product.availableQuantity <= 0

// BR-03: DRAFT (đang soạn) và ARCHIVED (ngừng kinh doanh) không hiển thị cho người mua
export const isVisibleToBuyers = (product) => product.status === 'ACTIVE' || product.status === 'OUT_OF_STOCK'
