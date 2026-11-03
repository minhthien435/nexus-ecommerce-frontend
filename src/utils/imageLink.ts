import * as Yup from 'yup'

// Link ảnh hợp lệ để gửi BE: có http(s) và tên miền đầy đủ (giống IsUrl của BE, không nhận localhost).
// Chế độ mock nhận thêm data:image (ảnh "tải lên" bản mock trả về), BE thật thì không.
const IS_MOCK = import.meta.env.VITE_API_MODE !== 'real'
const httpLink = Yup.string().url().matches(/^https?:\/\//i)

export const isImageLink = (value: string) => httpLink.isValidSync(value) || (IS_MOCK && /^data:image\//i.test(value))

export const IMAGE_LINK_MESSAGE = 'Enter a full link starting with https://'
