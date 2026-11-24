// Lỗi từ BE → câu thân thiện cho người dùng. Câu kỹ thuật chỉ nằm trong error.detail, không bao giờ hiện ra giao diện.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { ApiError, isApiError, isComingSoon, toApiError } from './errors'

describe('ApiError', () => {
  it('mã lỗi nghiệp vụ có câu cố định, đè câu BE gửi', () => {
    const error = new ApiError({ statusCode: 403, errorCode: 'CANNOT_BID_OWN_AUCTION', message: 'Không được đặt giá' })
    expect(error.message).toBe('You cannot bid on your own auction.')
    expect(error.detail).toBe('Không được đặt giá')
  })

  it('BID_TOO_LOW kèm giá tối thiểu thì ghi rõ số tiền', () => {
    const error = new ApiError({ statusCode: 400, errorCode: 'BID_TOO_LOW', minNextBid: 1500000 })
    expect(error.message).toBe('Your bid must be at least 1.500.000₫.')
  })

  it('mã lỗi Coin (FE-COIN-01b) trả câu tiếng Anh thân thiện', () => {
    expect(new ApiError({ statusCode: 400, errorCode: 'COIN_INSUFFICIENT_BALANCE', message: 'raw' }).message).toBe(
      'Your available Nexus Coin balance is not enough for this discount.',
    )
    expect(new ApiError({ statusCode: 400, errorCode: 'COIN_DISCOUNT_LIMIT_EXCEEDED', message: 'raw' }).message).toContain(
      'exceeds the maximum discount allowed',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'COIN_SELECTION_LOCKED', message: 'raw' }).message).toBe(
      'Coin selection is locked because a PayOS payment link has already been created for this order.',
    )
  })

  it('mã lỗi Flash Deal (FE-FD-02) trả câu tiếng Anh thân thiện', () => {
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_SOLD_OUT', message: 'raw' }).message).toBe(
      'This Flash Deal has sold out. Reload your cart to see the current regular price.',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_LIMIT_EXCEEDED', message: 'raw' }).message).toBe(
      'You have reached the per-buyer limit for this Flash Deal item.',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_ENDED', message: 'raw' }).message).toBe(
      'This Flash Deal has ended. Reload your cart to review updated prices.',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_PRICE_CHANGED', message: 'raw' }).message).toContain(
      'price has changed',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_PAUSED', message: 'raw' }).message).toContain(
      'temporarily paused',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_UPCOMING', message: 'raw' }).message).toContain(
      'not started yet',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_AMBIGUOUS', message: 'raw' }).message).toContain(
      'overlapping Flash Deals',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_IDENTITY_MISMATCH', message: 'raw' }).message).toContain(
      'no longer applies',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_EXPECTATION_DUPLICATE', message: 'raw' }).message).toContain(
      'Duplicate Flash Deal',
    )
  })

  it('mã lỗi Admin Flash Deal (BE-FD-03, FE-FD-03) trả câu tiếng Anh thân thiện', () => {
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_PRICE_LOCKED', message: 'raw' }).message).toBe(
      'Flash price cannot be changed after a campaign goes live.',
    )
    expect(new ApiError({ statusCode: 400, errorCode: 'INVALID_FLASH_DEAL_PRICE', message: 'raw' }).message).toContain(
      '5% or 1,000₫',
    )
    expect(new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_PRODUCT_DUPLICATE', message: 'raw' }).message).toContain(
      'Another SKU of this product',
    )
  })

  it('lỗi 5xx luôn là câu chung', () => {
    expect(new ApiError({ statusCode: 500, message: 'QueryFailedError: duplicate key' }).message).toBe(
      'Something went wrong on our side. Please try again in a moment.',
    )
  })

  it('câu kỹ thuật của class-validator thành câu chung về dữ liệu', () => {
    const error = new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'property phoneNumber should not exist' })
    expect(error.message).toBe('Some information is not valid. Please check the form and try again.')
  })

  it('câu mặc định của HTTP đổi theo mã', () => {
    expect(new ApiError({ statusCode: 401, errorCode: 'X', message: 'Unauthorized' }).message).toBe('Please sign in to continue.')
    expect(new ApiError({ statusCode: 403, errorCode: 'X', message: 'Forbidden' }).message).toBe('You do not have permission to do this.')
  })

  it('route BE chưa có thì là "Coming soon"', () => {
    const error = new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'Cannot GET /api/v1/reports' })
    expect(error.message).toContain('Coming soon')
    expect(error.errorCode).toBe('NOT_IMPLEMENTED')
    expect(isComingSoon(error)).toBe(true)
  })

  it('câu tiếng Việt có trong bảng dịch thì dịch sang tiếng Anh', () => {
    const error = new ApiError({ statusCode: 401, errorCode: 'AUTH', message: 'Email hoặc mật khẩu không chính xác' })
    expect(error.message).toBe('Invalid email or password.')
  })

  it('không truyền gì thì là lỗi chung', () => {
    const error = new ApiError()
    expect(error.statusCode).toBe(500)
    expect(error.errorCode).toBe('INTERNAL_SERVER_ERROR')
    expect(isApiError(error)).toBe(true)
  })
})

describe('ApiError.from (envelope lỗi của BE)', () => {
  it('NestJS trả mảng câu validate: hiện câu chung, detail gộp các câu gốc', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = ApiError.from({ statusCode: 400, message: ['email must be an email', 'name should not be empty'] }, 400)
    expect(error.message).toBe('Some information is not valid. Please check the form and try again.')
    expect(error.detail).toBe('email must be an email; name should not be empty')
  })

  it('đọc minNextBid nằm trong data', () => {
    const error = ApiError.from({ statusCode: 400, errorCode: 'BID_TOO_LOW', data: { minNextBid: '200000' } }, 400)
    expect(error.minNextBid).toBe(200000)
    expect(error.message).toBe('Your bid must be at least 200.000₫.')
  })

  it('thiếu statusCode thì dùng mã HTTP của response', () => {
    expect(ApiError.from(null, 503).statusCode).toBe(503)
  })

  it('lỗi theo từng ô: câu kỹ thuật bị thay bằng câu chung', () => {
    const error = ApiError.from(
      {
        statusCode: 400,
        errors: [
          { field: 'email', rule: 'isEmail', message: 'Email không đúng định dạng' },
          { field: 'age', rule: 'isInt', message: 'age must be an integer number' },
        ],
      },
      400,
    )
    expect(error.fieldErrors).toEqual({
      email: 'Please enter a valid email address.',
      age: 'This value is not valid.',
    })
  })
})

describe('toApiError', () => {
  it('đã là ApiError thì giữ nguyên', () => {
    const error = new ApiError({ statusCode: 404, errorCode: 'X', message: 'Not Found' })
    expect(toApiError(error)).toBe(error)
  })

  it('lỗi JavaScript thường: câu chung, câu gốc nằm trong detail', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = toApiError(new TypeError('Cannot read properties of undefined'))
    expect(error.statusCode).toBe(0)
    expect(error.errorCode).toBe('CLIENT_ERROR')
    expect(error.message).toBe('Something went wrong. Please try again.')
    expect(error.detail).toBe('Cannot read properties of undefined')
    expect(toApiError('boom').detail).toBe('boom')
  })
})

describe('giao diện tiếng Việt (FE-I18N-01)', () => {
  beforeAll(() => i18n.changeLanguage('vi'))
  afterAll(() => i18n.changeLanguage('en'))

  it('mã lỗi nghiệp vụ và câu chung theo tiếng Việt', () => {
    expect(new ApiError({ statusCode: 403, errorCode: 'CANNOT_BID_OWN_AUCTION', message: 'raw' }).message).toBe(
      'Bạn không thể đặt giá cho phiên đấu giá của chính mình.',
    )
    expect(new ApiError({ statusCode: 400, errorCode: 'BID_TOO_LOW', minNextBid: 1500000 }).message).toBe(
      'Giá đặt phải từ 1.500.000₫ trở lên.',
    )
    expect(ApiError.from({ statusCode: 500, message: 'QueryFailedError' }, 500).message).toBe(
      'Hệ thống đang gặp sự cố. Vui lòng thử lại sau ít phút.',
    )
    expect(ApiError.from({ statusCode: 400, message: ['email must be an email'] }, 400).message).toBe(
      'Một số thông tin chưa hợp lệ. Vui lòng kiểm tra lại và thử lại.',
    )
  })

  it('câu BE đã biết thì giữ nguyên, câu có chữ kỹ thuật thì viết lại, câu lạ thì dùng câu chung', () => {
    expect(ApiError.from({ statusCode: 400, message: 'Mã xác minh OTP không chính xác' }, 400).message).toBe(
      'Mã xác minh OTP không chính xác',
    )
    expect(ApiError.from({ statusCode: 401, message: 'Refresh Token đã hết hạn' }, 401).message).toBe(
      'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    )
    expect(ApiError.from({ statusCode: 400, message: 'Lỗi lạ chưa có trong bảng' }, 400).detail).toBe('Lỗi lạ chưa có trong bảng')
    expect(ApiError.from({ statusCode: 400, message: 'Lỗi lạ chưa có trong bảng' }, 400).message).toBe(
      'Một số thông tin chưa hợp lệ. Vui lòng kiểm tra lại và thử lại.',
    )
    expect(ApiError.from({ statusCode: 404, message: 'Cannot GET /api/v1/x' }, 404).errorCode).toBe('NOT_IMPLEMENTED')
  })

  it('lỗi theo field cũng theo tiếng Việt', () => {
    const error = ApiError.from(
      {
        statusCode: 400,
        errors: [
          { field: 'email', rule: 'isEmail', message: 'Email không đúng định dạng' },
          { field: 'age', rule: 'isInt', message: 'age must be an integer number' },
        ],
      },
      400,
    )
    expect(error.fieldErrors).toEqual({ email: 'Email không đúng định dạng', age: 'Giá trị này chưa hợp lệ.' })
  })
})
