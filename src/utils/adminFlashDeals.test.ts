import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import {
  ADMIN_FLASH_DEAL_TABS,
  adminFlashDealTabCount,
  adminFlashDealTabLabel,
  canCancelCampaign,
  canEditCampaign,
  canEditFlashPrice,
  canManageCampaignItems,
  FLASH_DEAL_DEFAULT_MAX_PER_BUYER,
  FLASH_DEAL_MIN_DURATION_MIN,
  flashDealDiscountPercent,
  flashDealStatusMeta,
  formatCampaignDuration,
  isAdminFlashDealTab,
  validateCampaignSchedule,
  validateFlashDealItem,
} from './adminFlashDeals'

describe('adminFlashDeals tabs, status & permissions', () => {
  it('nhận diện tab hợp lệ và đọc đúng số đếm từ summary', () => {
    expect(ADMIN_FLASH_DEAL_TABS.map((t) => t.value)).toEqual(['ACTIVE', 'SCHEDULED', 'DRAFT', 'ENDED', 'CANCELLED', 'ALL'])
    expect(isAdminFlashDealTab('ACTIVE')).toBe(true)
    expect(isAdminFlashDealTab('DRAFT')).toBe(true)
    expect(isAdminFlashDealTab('UNKNOWN')).toBe(false)
    expect(isAdminFlashDealTab(null)).toBe(false)

    const summary = {
      activeCount: 1,
      scheduledCount: 2,
      draftCount: 5,
      endedCount: 3,
      cancelledCount: 4,
      totalItems: 10,
      totalSold: 25,
    }
    expect(adminFlashDealTabCount(undefined, 'ACTIVE')).toBeNull()
    expect(adminFlashDealTabCount(summary, 'ACTIVE')).toBe(1)
    expect(adminFlashDealTabCount(summary, 'SCHEDULED')).toBe(2)
    expect(adminFlashDealTabCount(summary, 'DRAFT')).toBe(5)
    expect(adminFlashDealTabCount(summary, 'ENDED')).toBe(3)
    expect(adminFlashDealTabCount(summary, 'CANCELLED')).toBe(4)
    expect(adminFlashDealTabCount({ activeCount: 1, scheduledCount: 2, endedCount: 3, totalItems: 10, totalSold: 25 }, 'CANCELLED')).toBeNull()
    expect(adminFlashDealTabCount(summary, 'ALL')).toBeNull()
  })

  it('nhãn trạng thái và quyền sửa / giá / quản lý SKU / hủy', () => {
    expect(flashDealStatusMeta('ACTIVE')).toEqual({ label: 'Active', tone: 'ok' })
    expect(flashDealStatusMeta('SCHEDULED')).toEqual({ label: 'Scheduled', tone: 'warn' })
    expect(flashDealStatusMeta('DRAFT')).toEqual({ label: 'Draft', tone: 'muted' })
    expect(flashDealStatusMeta('ENDED')).toEqual({ label: 'Ended', tone: 'muted' })
    expect(flashDealStatusMeta('CANCELLED')).toEqual({ label: 'Cancelled', tone: 'bad' })
    expect(flashDealStatusMeta('OTHER' as never)).toEqual({ label: 'OTHER', tone: 'muted' })

    expect(canEditCampaign('DRAFT')).toBe(true)
    expect(canEditCampaign('SCHEDULED')).toBe(true)
    expect(canEditCampaign('ACTIVE')).toBe(true)
    expect(canEditCampaign('ENDED')).toBe(false)
    expect(canEditCampaign('CANCELLED')).toBe(false)

    expect(canEditFlashPrice('DRAFT')).toBe(true)
    expect(canEditFlashPrice('SCHEDULED')).toBe(true)
    expect(canEditFlashPrice('ACTIVE')).toBe(false)

    expect(canManageCampaignItems('ACTIVE')).toBe(true)
    expect(canManageCampaignItems('ENDED')).toBe(false)
    expect(canCancelCampaign('SCHEDULED')).toBe(true)
    expect(canCancelCampaign('CANCELLED')).toBe(false)
  })

  it('định dạng thời lượng đợt Flash Deal', () => {
    expect(formatCampaignDuration('2026-11-20T10:00:00Z', '2026-11-20T12:30:00Z')).toBe('2h 30m')
    expect(formatCampaignDuration('2026-11-20T10:00:00Z', '2026-11-20T13:00:00Z')).toBe('3h')
    expect(formatCampaignDuration('2026-11-20T10:00:00Z', '2026-11-20T10:45:00Z')).toBe('45m')
    expect(formatCampaignDuration('2026-11-20T10:00:00Z', '2026-11-20T09:00:00Z')).toBe('—')
    expect(formatCampaignDuration('invalid', '2026-11-20T10:00:00Z')).toBe('—')
  })
})

describe('validateCampaignSchedule (góp ý mentor M2 + tối thiểu 15 phút)', () => {
  const nowMs = new Date(2026, 10, 20, 10, 0, 0).getTime()

  it('hợp lệ khi tiêu đề đủ dài, giờ bắt đầu tương lai và thời lượng >= 15 phút', () => {
    expect(
      validateCampaignSchedule({
        title: 'Noon Flash Sale',
        startsAt: '2026-11-20T10:30',
        endsAt: '2026-11-20T10:45',
        nowMs,
      }),
    ).toEqual({})
    expect(FLASH_DEAL_MIN_DURATION_MIN).toBe(15)
    expect(FLASH_DEAL_DEFAULT_MAX_PER_BUYER).toBe(2)
  })

  it('báo lỗi tiêu đề trống / quá 150 ký tự', () => {
    expect(validateCampaignSchedule({ title: 'A', startsAt: '2026-11-20T10:30', endsAt: '2026-11-20T11:00', nowMs }).title).toContain(
      'at least 2',
    )
    expect(
      validateCampaignSchedule({ title: 'x'.repeat(151), startsAt: '2026-11-20T10:30', endsAt: '2026-11-20T11:00', nowMs }).title,
    ).toContain('150 characters')
  })

  it('chặn giờ bắt đầu ở quá khứ và cho phép bỏ qua khi sửa đợt đang chạy', () => {
    expect(
      validateCampaignSchedule({ title: 'Past Sale', startsAt: '2026-11-20T09:30', endsAt: '2026-11-20T11:00', nowMs }).startsAt,
    ).toBe('This time has already passed. Choose a time in the future.')
    expect(
      validateCampaignSchedule({
        title: 'Running Sale',
        startsAt: '2026-11-20T09:30',
        endsAt: '2026-11-20T11:00',
        allowPastStart: true,
        nowMs,
      }),
    ).toEqual({})
  })

  it('báo lỗi thiếu giờ hoặc thời lượng dưới 15 phút', () => {
    expect(validateCampaignSchedule({ title: 'No Times', startsAt: '', endsAt: '', nowMs })).toEqual({
      startsAt: 'Please choose a start time.',
      endsAt: 'Please choose an end time.',
    })
    expect(
      validateCampaignSchedule({ title: 'Too Short', startsAt: '2026-11-20T10:10', endsAt: '2026-11-20T10:20', nowMs }).endsAt,
    ).toContain('at least 15 minutes')
  })
})

describe('validateFlashDealItem & flashDealDiscountPercent', () => {
  it('hợp lệ khi giá Flash giảm đủ, suất <= tồn kho + đã bán, maxPerBuyer <= suất', () => {
    expect(
      validateFlashDealItem({
        flashPrice: 150_000,
        regularPrice: 200_000,
        quotaQty: 25,
        availableQty: 20,
        maxPerBuyer: 2,
        soldQty: 5,
      }),
    ).toEqual({})
    expect(flashDealDiscountPercent(150_000, 200_000)).toBe(25)
  })

  it('báo lỗi khi giá Flash <= 0, >= giá hiện tại, hoặc giảm < 5% và < 1.000₫ (khớp BE)', () => {
    expect(
      validateFlashDealItem({ flashPrice: 0, regularPrice: 200_000, quotaQty: 5, availableQty: 10, maxPerBuyer: 2 }).flashPrice,
    ).toContain('greater than 0')
    expect(
      validateFlashDealItem({ flashPrice: 200_000, regularPrice: 200_000, quotaQty: 5, availableQty: 10, maxPerBuyer: 2 }).flashPrice,
    ).toContain('lower than the current regular price')
    expect(
      validateFlashDealItem({ flashPrice: 99_500, regularPrice: 100_000, quotaQty: 5, availableQty: 10, maxPerBuyer: 2 }).flashPrice,
    ).toContain('at least 5% or 1,000₫')
    // Giá sàn Flash 1.000₫ (anh Minh chốt 23/11, BE @Min(MIN_FLASH_PRICE))
    expect(
      validateFlashDealItem({ flashPrice: 999, regularPrice: 5_000, quotaQty: 5, availableQty: 10, maxPerBuyer: 2 }).flashPrice,
    ).toBe('Flash price must be at least 1,000₫.')
    expect(validateFlashDealItem({ flashPrice: 1_000, regularPrice: 5_000, quotaQty: 5, availableQty: 10, maxPerBuyer: 2 })).toEqual({})
    // Cho phép bỏ qua kiểm tra giá khi đang sửa SKU trong đợt ACTIVE (giá đã bị BE khóa)
    expect(
      validateFlashDealItem({
        flashPrice: 0,
        regularPrice: 100_000,
        quotaQty: 5,
        availableQty: 10,
        maxPerBuyer: 2,
        checkPrice: false,
      }),
    ).toEqual({})
  })

  it('báo lỗi khi suất không hợp lệ, vượt tồn kho khả dụng hoặc nhỏ hơn số đã bán', () => {
    expect(
      validateFlashDealItem({ flashPrice: 100_000, regularPrice: 200_000, quotaQty: 0, availableQty: 10, maxPerBuyer: 1 }).quotaQty,
    ).toContain('at least 1')
    expect(
      validateFlashDealItem({ flashPrice: 100_000, regularPrice: 200_000, quotaQty: 15, availableQty: 10, maxPerBuyer: 2 }).quotaQty,
    ).toContain('available stock (10)')
    expect(
      validateFlashDealItem({ flashPrice: 100_000, regularPrice: 200_000, quotaQty: 4, availableQty: 10, maxPerBuyer: 2, soldQty: 6 })
        .quotaQty,
    ).toContain('already sold (6)')
  })

  it('báo lỗi khi maxPerBuyer < 1 hoặc vượt suất', () => {
    expect(
      validateFlashDealItem({ flashPrice: 100_000, regularPrice: 200_000, quotaQty: 5, availableQty: 10, maxPerBuyer: 0 }).maxPerBuyer,
    ).toContain('at least 1')
    expect(
      validateFlashDealItem({ flashPrice: 100_000, regularPrice: 200_000, quotaQty: 5, availableQty: 10, maxPerBuyer: 6 }).maxPerBuyer,
    ).toContain('cannot exceed the item quota')
  })
})

describe('Flash Deal admin theo ngôn ngữ giao diện', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('nhãn tab và trạng thái đợt', async () => {
    expect(ADMIN_FLASH_DEAL_TABS.map((tab) => adminFlashDealTabLabel(tab.value))).toEqual(['Active', 'Scheduled', 'Draft', 'Ended', 'Cancelled', 'All'])
    await i18n.changeLanguage('vi')
    expect(adminFlashDealTabLabel('SCHEDULED')).toBe('Đã lên lịch')
    expect(flashDealStatusMeta('CANCELLED')).toEqual({ label: 'Đã huỷ', tone: 'bad' })
  })

  it('thời lượng và câu báo lỗi tiếng Việt', async () => {
    await i18n.changeLanguage('vi')
    expect(formatCampaignDuration('2026-11-25T10:00:00Z', '2026-11-25T12:15:00Z')).toBe('2 giờ 15 phút')
    expect(formatCampaignDuration('2026-11-25T10:00:00Z', '2026-11-25T13:00:00Z')).toBe('3 giờ')
    expect(formatCampaignDuration('2026-11-25T10:00:00Z', '2026-11-25T10:45:00Z')).toBe('45 phút')
    expect(validateCampaignSchedule({ title: 'X', startsAt: '', endsAt: '' })).toEqual({
      title: 'Tên đợt cần ít nhất 2 ký tự.',
      startsAt: 'Vui lòng chọn giờ bắt đầu.',
      endsAt: 'Vui lòng chọn giờ kết thúc.',
    })
    expect(
      validateFlashDealItem({ flashPrice: 500, regularPrice: 200_000, quotaQty: 5, availableQty: 10, maxPerBuyer: 1 }).flashPrice,
    ).toBe('Giá Flash tối thiểu 1.000₫.')
  })
})
