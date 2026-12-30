import { addDays, daysBetween, lastDayOfMonth, monthOf, shiftMonth } from './dates'
import { sum } from './numbers'
import type { Box, Collection, Data, Day, Visit } from './types'

/** أيام التنبيه المبكر قبل حلول الموعد */
export const SOON_DAYS = 5

export type Level = 'fresh' | 'soon' | 'due' | 'inactive'

export interface BoxInfo {
  box: Box
  last: Collection | null
  total: number
  count: number
  /** الأيام منذ آخر تفريغ، أو منذ وضع السقاطة إن لم تُفرّغ بعد */
  days: number
  alertDays: number
  dueDate: Day
  level: Level
  nextVisit: Visit | null
}

export const byNewest = (a: Collection, b: Collection) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)

export const liveCollections = (data: Data) => data.collections.filter((c) => !c.deletedAt)

export function describeBox(box: Box, collections: Collection[], visits: Visit[], defaultAlert: number, now: Day): BoxInfo {
  const mine = collections.filter((c) => c.boxId === box.id && !c.deletedAt).sort(byNewest)
  const last = mine[0] ?? null
  const alertDays = box.alertDays ?? defaultAlert
  const since = last && last.date > box.placedAt ? last.date : box.placedAt
  const days = daysBetween(since, now)
  const level: Level =
    box.status !== 'active' ? 'inactive' : days >= alertDays ? 'due' : days >= alertDays - SOON_DAYS ? 'soon' : 'fresh'
  const nextVisit =
    visits
      .filter((v) => v.boxId === box.id && v.status === 'planned')
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
  return {
    box,
    last,
    total: sum(mine.map((c) => c.amount)),
    count: mine.length,
    days,
    alertDays,
    dueDate: addDays(since, alertDays),
    level,
    nextVisit,
  }
}

export function describeBoxes(data: Data, now: Day): BoxInfo[] {
  const collections = liveCollections(data)
  return data.boxes
    .filter((b) => !b.deletedAt)
    .map((b) => describeBox(b, collections, data.visits, data.settings.alertDays, now))
    .sort((a, b) => a.box.number - b.box.number)
}

/** الأكثر تأخرًا عن موعده أولًا */
export const byUrgency = (a: BoxInfo, b: BoxInfo) =>
  a.dueDate.localeCompare(b.dueDate) || a.box.number - b.box.number

export interface MonthTotal {
  month: string
  total: number
  count: number
}

/** مجاميع آخر n شهرًا، من الأقدم إلى الأحدث */
export function monthlyTotals(collections: Collection[], now: Day, n = 12): MonthTotal[] {
  return Array.from({ length: n }, (_, i) => {
    const month = shiftMonth(monthOf(now), i - n + 1)
    const items = collections.filter((c) => monthOf(c.date) === month)
    return { month, total: sum(items.map((c) => c.amount)), count: items.length }
  })
}

export interface GroupTotal {
  id: string
  total: number
  count: number
}

export function totalsBy(collections: Collection[], key: (c: Collection) => string): GroupTotal[] {
  const groups = new Map<string, Collection[]>()
  for (const c of collections) {
    const k = key(c)
    const list = groups.get(k)
    if (list) list.push(c)
    else groups.set(k, [c])
  }
  return [...groups]
    .map(([id, items]) => ({ id, total: sum(items.map((c) => c.amount)), count: items.length }))
    .sort((a, b) => b.total - a.total)
}

export type Period = 'month' | 'lastMonth' | 'year' | 'all' | 'custom'

export function periodRange(period: Exclude<Period, 'custom'>, now: Day): { from: Day; to: Day } {
  const month = monthOf(now)
  switch (period) {
    case 'month':
      return { from: `${month}-01`, to: lastDayOfMonth(month) }
    case 'lastMonth': {
      const prev = shiftMonth(month, -1)
      return { from: `${prev}-01`, to: lastDayOfMonth(prev) }
    }
    case 'year':
      return { from: `${now.slice(0, 4)}-01-01`, to: `${now.slice(0, 4)}-12-31` }
    case 'all':
      return { from: '', to: '' }
  }
}

/** زيارة مجدولة تُعدّ منجزة إذا فُرّغت السقاطة قبل موعدها بأسبوع أو أقل، أو بعده */
export const visitCoveredBy = (visit: Visit, collectionDate: Day) =>
  visit.status === 'planned' && visit.date <= addDays(collectionDate, 7)
