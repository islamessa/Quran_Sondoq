import { describe, expect, it } from 'vitest'
import { guessCountry } from '../src/domain/countries'
import { addDays, agoText, daysBetween, daysText, formatDay, formatMonth, lastDayOfMonth, shiftMonth } from '../src/domain/dates'
import { parseLocation } from '../src/domain/location'
import { fillTemplate } from '../src/domain/messages'
import { boxesText, parseAmount, sum } from '../src/domain/numbers'
import { toInternational, whatsappLink } from '../src/domain/phone'
import { describeBox, monthlyTotals, periodRange, totalsBy } from '../src/domain/stats'
import type { Box, Collection } from '../src/domain/types'
import { defaultSettings } from '../src/data/seed'
import { matches } from '../src/pages/Boxes'
import { niceMax } from '../src/ui/MonthlyChart'

const NOW = '2026-12-30'

const box = (over: Partial<Box> = {}): Box => ({
  id: 'b', number: 104, shopName: 'مخبز أحمد', ownerName: 'أبو علي', phone: '0500000001', address: '', lat: null, lng: null,
  placedAt: '2026-01-01', responsibleId: null, status: 'active', alertDays: null, notes: '', createdAt: '', deletedAt: null, ...over,
})

const collection = (over: Partial<Collection> = {}): Collection => ({
  id: 'c', boxId: 'b', date: '2026-12-01', amount: 100, collectorId: 'm', photoId: null, notes: '', handedOverAt: null,
  handedOverTo: null, createdAt: '2026-12-01T10:00:00Z', createdBy: 'm', deletedAt: null, ...over,
})

describe('التواريخ', () => {
  it('يحسب الأيام والأشهر عبر حدود السنة', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(lastDayOfMonth('2028-02')).toBe('2028-02-29')
    expect(formatDay('2026-03-05')).toBe('05/03/2026')
  })
  it('يكتب عدد الأيام بصيغة عربية صحيحة', () => {
    expect([1, 2, 3, 10, 11, 30, 100, 103].map(daysText)).toEqual([
      'يوم واحد', 'يومان', '3 أيام', '10 أيام', '11 يومًا', '30 يومًا', '100 يوم', '103 أيام',
    ])
    expect(agoText(0)).toBe('اليوم')
    expect(agoText(48)).toBe('قبل 48 يومًا')
  })
  it('يسمّي الأشهر حسب الدولة', () => {
    expect(formatMonth('2026-01', '970')).toContain('كانون الثاني')
    expect(formatMonth('2026-01', '20')).toContain('يناير')
  })
})

describe('الأرقام', () => {
  it('يقرأ المبلغ بالأرقام العربية واللاتينية', () => {
    expect(parseAmount('٣٥٠')).toBe(350)
    expect(parseAmount('1,250.50')).toBe(1250.5)
    expect(parseAmount('١٢٫٥')).toBe(12.5)
    expect(parseAmount('0')).toBe(0)
    for (const bad of ['', '-5', 'abc', '1.2.3', '12 شيكل']) expect(parseAmount(bad)).toBeNull()
  })
  it('يجمع الكسور دون خطأ', () => expect(sum([0.1, 0.2])).toBe(0.3))
  it('يصرّف كلمة سقاطة', () => {
    expect([0, 1, 2, 3, 11, 100].map(boxesText)).toEqual([
      'لا سقاطات', 'سقاطة واحدة', 'سقاطتان', '3 سقاطات', '11 سقاطة', '100 سقاطة',
    ])
  })
  it('يختار حدًا مرتبًا للرسم', () => expect([0, 95, 3360, 10_000].map(niceMax)).toEqual([100, 100, 4000, 10_000]))
})

describe('الهاتف وواتساب', () => {
  it('يحوّل كل الصيغ إلى رقم دولي', () => {
    for (const p of ['0591234567', '059-123-4567', '+970 59 123 4567', '00970591234567', '970591234567', '٠٥٩١٢٣٤٥٦٧', '591234567'])
      expect(toInternational(p, '970')).toBe('970591234567')
  })
  it('يرفض الأرقام الناقصة', () => {
    expect(toInternational('', '970')).toBeNull()
    expect(toInternational('0591', '970')).toBeNull()
  })
  it('يرمّز النص العربي والأسطر', () =>
    expect(whatsappLink('970591234567', 'سلام\n&')).toBe('https://wa.me/970591234567?text=%D8%B3%D9%84%D8%A7%D9%85%0A%26'))
})

describe('الموقع', () => {
  it('يقرأ الإحداثيات والروابط الطويلة', () => {
    const at = { lat: 31.904, lng: 35.204 }
    for (const t of [
      '31.904, 35.204', '31.904،35.204', '٣١.٩٠٤ ٣٥.٢٠٤', 'https://www.google.com/maps/@31.904,35.204,17z',
      'https://maps.google.com/?q=31.904%2C35.204', 'https://www.google.com/maps/place/X/@1.1,2.2,17z/data=!3d31.904!4d35.204',
    ])
      expect(parseLocation(t)).toEqual(at)
  })
  it('يرفض ما عدا ذلك', () => {
    for (const t of ['https://maps.app.goo.gl/abc123', '95, 200', 'كلام']) expect(parseLocation(t)).toBeNull()
  })
})

describe('حالة السقاطة', () => {
  const info = (b: Box, c: Collection[] = []) => describeBox(b, c, [], 30, NOW)

  it('تتغير الحالة عند 25 و30 يومًا', () => {
    const at = (n: number) => info(box(), [collection({ date: addDays(NOW, -n) })]).level
    expect([24, 25, 29, 30, 90].map(at)).toEqual(['fresh', 'soon', 'soon', 'due', 'due'])
  })
  it('تُحسب المدة من تاريخ الوضع إن لم تُفرّغ', () => {
    const i = info(box({ placedAt: '2026-11-30' }))
    expect([i.days, i.level, i.last, i.total]).toEqual([30, 'due', null, 0])
  })
  it('آخر تفريغ والمجموع يُحسبان من السجل ويتجاهلان المحذوف', () => {
    const i = info(box(), [
      collection({ id: '1', date: '2026-12-20', amount: 50, collectorId: 'x' }),
      collection({ id: '2', date: '2026-10-01', amount: 70 }),
      collection({ id: '3', date: '2026-12-29', amount: 999, deletedAt: 'z' }),
      collection({ id: '4', boxId: 'other', amount: 999 }),
    ])
    expect([i.total, i.count, i.last?.collectorId, i.days]).toEqual([120, 2, 'x', 10])
  })
  it('مدة التنبيه الخاصة تغلب العامة، وغير النشطة خارج المتابعة', () => {
    expect(info(box({ placedAt: addDays(NOW, -8), alertDays: 7 })).level).toBe('due')
    expect(info(box({ status: 'withdrawn' })).level).toBe('inactive')
  })
})

describe('التقارير', () => {
  it('حدود الفترات', () => {
    expect(periodRange('month', NOW)).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(periodRange('lastMonth', '2026-01-15')).toEqual({ from: '2025-12-01', to: '2025-12-31' })
  })
  it('المجاميع الشهرية وحسب المجموعة', () => {
    const items = [
      collection({ id: '1', date: '2026-12-01', amount: 10 }),
      collection({ id: '2', date: '2026-12-31', amount: 5, boxId: 'x' }),
      collection({ id: '3', date: '2026-01-31', amount: 7 }),
      collection({ id: '4', date: '2025-12-31', amount: 1000 }),
    ]
    const months = monthlyTotals(items, NOW)
    expect(months).toHaveLength(12)
    expect(months[0]).toEqual({ month: '2026-01', total: 7, count: 1 })
    expect(months[11]).toEqual({ month: '2026-12', total: 15, count: 2 })
    expect(totalsBy(items.slice(0, 3), (c) => c.boxId)).toEqual([
      { id: 'b', total: 17, count: 2 },
      { id: 'x', total: 5, count: 1 },
    ])
  })
})

describe('الرسائل والبحث', () => {
  it('يملأ القالب ويترك الأقواس غير المعروفة', () => {
    const i = describeBox(box(), [collection({ amount: 250 })], [], 30, NOW)
    const settings = { ...defaultSettings(guessCountry('Asia/Hebron')) }
    expect(fillTemplate('{صاحب المحل} {المحل} {المبلغ} {التاريخ} {شيء}', i, settings)).toBe('أبو علي مخبز أحمد 250 ₪ 01/12/2026 {شيء}')
  })
  it('يجد الاسم رغم اختلاف الهمزة والتاء المربوطة', () => {
    const i = describeBox(box({ shopName: 'مكتبة أحمد' }), [], [], 30, NOW)
    expect(matches(i, 'مكتبه احمد')).toBe(true)
    expect(matches(i, '١٠٤')).toBe(true)
    expect(matches(i, '999')).toBe(false)
  })
})
