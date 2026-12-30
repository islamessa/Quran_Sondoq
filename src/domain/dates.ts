import type { Day } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

export function toDay(date: Date): Day {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const today = (): Day => toDay(new Date())

const utc = (day: Day) => {
  const [y, m, d] = day.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!)
}

/** عدد الأيام من a إلى b (موجب إذا كان b بعد a) */
export const daysBetween = (a: Day, b: Day) => Math.round((utc(b) - utc(a)) / 86_400_000)

export const addDays = (day: Day, n: number): Day =>
  new Date(utc(day) + n * 86_400_000).toISOString().slice(0, 10)

/** مفتاح الشهر YYYY-MM */
export const monthOf = (day: Day) => day.slice(0, 7)

export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1 + n, 1)).toISOString().slice(0, 7)
}

export const lastDayOfMonth = (month: string): Day => addDays(`${shiftMonth(month, 1)}-01`, -1)

/** 05/03/2026 */
export const formatDay = (day: Day) => day.split('-').reverse().join('/')

/** بلاد الشام تستعمل «كانون الثاني» وغيرها «يناير»، فتتبع الأسماء رمز الدولة */
const LEVANT = new Set(['970', '972', '962', '961', '963', '964'])
const localeFor = (countryCode: string) =>
  `${LEVANT.has(countryCode) ? 'ar-JO' : 'ar-EG'}-u-nu-latn-ca-gregory`

export const formatMonth = (month: string, countryCode: string) =>
  new Intl.DateTimeFormat(localeFor(countryCode), { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(utc(`${month}-01`)))

export const formatLongDay = (day: Day, countryCode: string) =>
  new Intl.DateTimeFormat(localeFor(countryCode), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(utc(day)))

export function formatStamp(iso: string): string {
  const d = new Date(iso)
  return `${formatDay(toDay(d))} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** صيغة العدد مع «يوم» حسب قواعد العربية */
export function daysText(n: number): string {
  if (n === 0) return 'اليوم'
  if (n === 1) return 'يوم واحد'
  if (n === 2) return 'يومان'
  const r = n % 100
  return r >= 3 && r <= 10 ? `${n} أيام` : r >= 11 ? `${n} يومًا` : `${n} يوم`
}

export function agoText(n: number): string {
  if (n === 0) return 'اليوم'
  if (n === 1) return 'أمس'
  if (n === 2) return 'قبل يومين'
  return n < 0 ? `بعد ${daysText(-n)}` : `قبل ${daysText(n)}`
}
