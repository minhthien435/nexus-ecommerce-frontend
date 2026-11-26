// Dữ liệu và luật kiểm tra của form Thêm / Sửa sản phẩm (FE-302). Luật bám theo DTO của BE (NEX-203):
// tên <= 255, 1–5 ảnh có đúng 1 ảnh chính, mỗi SKU có ít nhất 1 cặp thuộc tính, giá gốc >= giá bán,
// cân nặng là số nguyên > 0, kích thước > 0. Ô số chỉ nhận chữ số và có trần (constants/seller).
import type { TFunction } from 'i18next'
import * as Yup from 'yup'
import { MIN_SKU_PRICE } from '@/constants/business'
import { MAX_PRODUCT_IMAGES, MAX_SKU_DIMENSION_CM, MAX_SKU_PRICE, MAX_SKU_WEIGHT_GRAMS } from '@/constants/seller'
import type { Category, SellerProduct, SellerProductBody, SellerSku, SellerSkuBody } from '@/types'
import { localizedCategoryName } from '@/utils/category'
import { formatVND } from '@/utils/format'
import { IMAGE_LINK_MESSAGE, isImageLink } from '@/utils/imageLink'
import { numberField } from '@/utils/numberField'

export interface AttributeRow {
  key: string
  value: string
}

/** Ô số để dạng chuỗi: ô trống là '' chứ không phải 0 */
export interface SkuRow {
  /** Có id = SKU đã có trên BE (sửa qua PATCH /catalog/skus/:id), không có = SKU mới */
  id?: string
  skuCode?: string
  attributes: AttributeRow[]
  price: string
  originalPrice: string
  weightGrams: string
  lengthCm: string
  widthCm: string
  heightCm: string
  isActive: boolean
}

export interface ProductFormValues {
  name: string
  categoryId: string
  brand: string
  description: string
  isAuctionEligible: boolean
  images: { url: string }[]
  primaryImage: number
  skus: SkuRow[]
}

export const emptySku = (): SkuRow => ({
  attributes: [{ key: 'Variant', value: 'Default' }],
  price: '',
  originalPrice: '',
  weightGrams: '',
  lengthCm: '',
  widthCm: '',
  heightCm: '',
  isActive: true,
})

export const EMPTY_PRODUCT: ProductFormValues = {
  name: '',
  categoryId: '',
  brand: '',
  description: '',
  isAuctionEligible: false,
  images: [],
  primaryImage: 0,
  skus: [emptySku()],
}

export function fromProduct(product: SellerProduct): ProductFormValues {
  const primary = product.images.findIndex((image) => image.isPrimary)
  return {
    name: product.name,
    categoryId: product.categoryId,
    brand: product.brand ?? '',
    description: product.description ?? '',
    isAuctionEligible: product.isAuctionEligible,
    images: product.images.map(({ url }) => ({ url })),
    primaryImage: Math.max(0, primary),
    skus: product.skus.map(toSkuRow),
  }
}

export const toSkuRow = (sku: SellerSku): SkuRow => ({
  id: sku.id,
  skuCode: sku.skuCode,
  attributes: Object.entries(sku.attributes).map(([key, value]) => ({ key, value })),
  price: String(sku.price),
  originalPrice: sku.originalPrice == null ? '' : String(sku.originalPrice),
  weightGrams: String(sku.weightGrams),
  lengthCm: String(sku.lengthCm),
  widthCm: String(sku.widthCm),
  heightCm: String(sku.heightCm),
  isActive: sku.isActive,
})

export function toSkuBody(row: SkuRow): SellerSkuBody {
  return {
    attributes: Object.fromEntries(row.attributes.map((a) => [a.key.trim(), a.value.trim()])),
    price: Number(row.price),
    ...(row.originalPrice !== '' && { originalPrice: Number(row.originalPrice) }),
    weightGrams: Number(row.weightGrams),
    lengthCm: Number(row.lengthCm),
    widthCm: Number(row.widthCm),
    heightCm: Number(row.heightCm),
    isActive: row.isActive,
  }
}

export function toProductBody(values: ProductFormValues): SellerProductBody {
  return {
    categoryId: values.categoryId,
    name: values.name.trim(),
    description: values.description.trim() || null,
    brand: values.brand.trim() || null,
    isAuctionEligible: values.isAuctionEligible,
    images: values.images.map((image, i) => ({ url: image.url.trim(), sortOrder: i, isPrimary: i === values.primaryImage })),
    skus: values.skus.map(toSkuBody),
  }
}

/** Danh mục chọn được: chỉ danh mục lá (BE chặn danh mục còn con), kèm đường dẫn "Cha › Con" */
export function leafCategories(tree: Category[], language = 'en', path: string[] = []): { id: string; label: string }[] {
  return tree.flatMap((c) => {
    const name = localizedCategoryName(c, language)
    return c.children?.length ? leafCategories(c.children, language, [...path, name]) : [{ id: c.id, label: [...path, name].join(' › ') }]
  })
}

const money = (label: string) => numberField(label, MAX_SKU_PRICE, { decimals: true, unit: '₫' })

const positive = (label: string, max: number, unit: string, decimals = true) =>
  numberField(label, max, { decimals, unit })
    .required(`Enter the ${label.toLowerCase()}`)
    .moreThan(0, `${label} must be greater than 0`)

export const productSchema = Yup.object({
  name: Yup.string().trim().required('Enter the product name').max(255, 'Name can be at most 255 characters'),
  categoryId: Yup.string().required('Choose a category'),
  brand: Yup.string().trim().max(255, 'Brand can be at most 255 characters'),
  images: Yup.array()
    .of(Yup.object({ url: Yup.string().trim().required('Enter an image link').test('image-link', IMAGE_LINK_MESSAGE, (value) => !value || isImageLink(value)) }))
    .min(1, 'Add at least 1 image')
    .max(MAX_PRODUCT_IMAGES, `Up to ${MAX_PRODUCT_IMAGES} images`),
  skus: Yup.array()
    .of(
      Yup.object({
        attributes: Yup.array()
          .of(
            Yup.object({
              key: Yup.string().trim().required('Option name'),
              value: Yup.string().trim().required('Value'),
            }),
          )
          .min(1, 'Add at least one option, for example Color: Black')
          .test('unique', 'Option names must be different', (rows) => {
            const keys = (rows ?? []).map((r) => r.key?.trim().toLowerCase())
            return new Set(keys).size === keys.length
          }),
        // Giá sàn 1.000₫ như BE (CreateSkuDto / UpdateSkuDto, DB CHECK price >= 1000)
        price: money('Price').required('Enter the price').min(MIN_SKU_PRICE, `Price must be at least ${formatVND(MIN_SKU_PRICE)}`),
        originalPrice: money('Original price')
          .min(MIN_SKU_PRICE, `Original price must be at least ${formatVND(MIN_SKU_PRICE)}`)
          .when('price', ([price], s) => (typeof price === 'number' ? s.min(price, 'Original price must be at least the selling price') : s)),
        weightGrams: positive('Weight', MAX_SKU_WEIGHT_GRAMS, ' g', false),
        lengthCm: positive('Length', MAX_SKU_DIMENSION_CM, ' cm'),
        widthCm: positive('Width', MAX_SKU_DIMENSION_CM, ' cm'),
        heightCm: positive('Height', MAX_SKU_DIMENSION_CM, ' cm'),
      }),
    )
    .min(1, 'Add at least one variant')
    .test('unique-variants', 'Two variants have the same options', (rows) => {
      const keys = (rows ?? []).map((r) =>
        JSON.stringify(
          (r.attributes ?? [])
            .map((a) => [a.key?.trim().toLowerCase(), a.value?.trim().toLowerCase()])
            .sort(),
        ),
      )
      return new Set(keys).size === keys.length
    }),
})

export function productSchemaFor(t: TFunction<'seller'>) {
  const priceField = numberField('Price', MAX_SKU_PRICE, {
    decimals: true,
    unit: '₫',
    messages: {
      number: t('products.validation.priceNumber'),
      digits: t('products.validation.priceDigits'),
      max: t('products.validation.priceMax', { max: MAX_SKU_PRICE.toLocaleString('en-US') }),
    },
  })
  const originalPriceField = numberField('Original price', MAX_SKU_PRICE, {
    decimals: true,
    unit: '₫',
    messages: {
      number: t('products.validation.originalPriceNumber'),
      digits: t('products.validation.originalPriceDigits'),
      max: t('products.validation.originalPriceMax', { max: MAX_SKU_PRICE.toLocaleString('en-US') }),
    },
  })
  const positiveField = (
    prefix: 'weight' | 'length' | 'width' | 'height',
    label: string,
    max: number,
    unit: string,
    decimals = true,
  ) =>
    numberField(label, max, {
      decimals,
      unit,
      messages: {
        number: t(`products.validation.${prefix}Number`),
        digits: t(`products.validation.${prefix}Digits`),
        max: t(`products.validation.${prefix}Max`, { max: max.toLocaleString('en-US') }),
      },
    })
      .required(t(`products.validation.${prefix}Required`))
      .moreThan(0, t(`products.validation.${prefix}MoreThanZero`))

  return Yup.object({
    name: Yup.string().trim().required(t('products.validation.nameRequired')).max(255, t('products.validation.nameMax')),
    categoryId: Yup.string().required(t('products.validation.categoryRequired')),
    brand: Yup.string().trim().max(255, t('products.validation.brandMax')),
    images: Yup.array()
      .of(
        Yup.object({
          url: Yup.string()
            .trim()
            .required(t('products.validation.imageLinkRequired'))
            .test('image-link', t('products.validation.imageLinkInvalid'), (value) => !value || isImageLink(value)),
        }),
      )
      .min(1, t('products.validation.imagesMin'))
      .max(MAX_PRODUCT_IMAGES, t('products.validation.imagesMax', { max: MAX_PRODUCT_IMAGES })),
    skus: Yup.array()
      .of(
        Yup.object({
          attributes: Yup.array()
            .of(
              Yup.object({
                key: Yup.string().trim().required(t('products.validation.optionNameRequired')),
                value: Yup.string().trim().required(t('products.validation.optionValueRequired')),
              }),
            )
            .min(1, t('products.validation.optionsMin'))
            .test('unique', t('products.validation.optionsUnique'), (rows) => {
              const keys = (rows ?? []).map((r) => r.key?.trim().toLowerCase())
              return new Set(keys).size === keys.length
            }),
          price: priceField
            .required(t('products.validation.priceRequired'))
            .min(MIN_SKU_PRICE, t('products.validation.priceMin', { min: formatVND(MIN_SKU_PRICE) })),
          originalPrice: originalPriceField
            .min(MIN_SKU_PRICE, t('products.validation.originalPriceMin', { min: formatVND(MIN_SKU_PRICE) }))
            .when('price', ([price], s) =>
              typeof price === 'number' ? s.min(price, t('products.validation.originalPriceAtLeastSelling')) : s,
            ),
          weightGrams: positiveField('weight', 'Weight', MAX_SKU_WEIGHT_GRAMS, ' g', false),
          lengthCm: positiveField('length', 'Length', MAX_SKU_DIMENSION_CM, ' cm'),
          widthCm: positiveField('width', 'Width', MAX_SKU_DIMENSION_CM, ' cm'),
          heightCm: positiveField('height', 'Height', MAX_SKU_DIMENSION_CM, ' cm'),
        }),
      )
      .min(1, t('products.validation.skusMin'))
      .test('unique-variants', t('products.validation.skusUnique'), (rows) => {
        const keys = (rows ?? []).map((r) =>
          JSON.stringify(
            (r.attributes ?? [])
              .map((a) => [a.key?.trim().toLowerCase(), a.value?.trim().toLowerCase()])
              .sort(),
          ),
        )
        return new Set(keys).size === keys.length
      }),
  })
}
