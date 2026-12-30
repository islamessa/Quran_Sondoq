import type { Row, Sheet } from 'write-excel-file/browser'
import { sum } from '../domain/numbers'
import type { BoxInfo, GroupTotal } from '../domain/stats'
import { STATUS_LABEL, type Collection, type Data, type Day } from '../domain/types'

export interface ReportInput {
  data: Data
  boxes: BoxInfo[]
  collections: Collection[]
  byBox: GroupTotal[]
  byMember: GroupTotal[]
  periodText: string
}

const HEAD = { fontWeight: 'bold', backgroundColor: '#1d6b50', textColor: '#ffffff', align: 'right', height: 24 } as const
const TOTAL = { fontWeight: 'bold', backgroundColor: '#e1f1e7' } as const

const head = (labels: string[]): Row => labels.map((value) => ({ value, type: String, ...HEAD }))

/** إكسل يخزّن التاريخ دون منطقة زمنية، فنمرّره بتوقيت UTC حتى لا ينزاح يومًا */
const dateCell = (day: Day | null | undefined) =>
  day ? { value: new Date(`${day}T00:00:00Z`), type: Date, format: 'dd/mm/yyyy', align: 'right' as const } : null

/** أوراق التقرير: العمليات، ثم الملخص، ثم بطاقات السقاطات */
export function reportSheets({ data, boxes, collections, byBox, byMember, periodText }: ReportInput): Sheet<Blob>[] {
  const { currency, orgName } = data.settings
  const whole = data.collections.every((c) => Number.isInteger(c.amount))
  const money = (value: number) => ({ value, type: Number, format: whole ? '#,##0' : '#,##0.00' })
  const text = (value: string) => ({ value, type: String, align: 'right' as const, wrap: true })
  const boxOf = (id: string) => data.boxes.find((b) => b.id === id)
  const person = (id: string | null) => data.members.find((m) => m.id === id)?.name ?? ''
  const total = sum(collections.map((c) => c.amount))

  const operations: Row[] = [
    head(['التاريخ', 'رقم السقاطة', 'المحل', `المبلغ (${currency})`, 'من جمع المبلغ', 'وصل الصندوق', 'ملاحظات']),
    ...collections.map((c): Row => {
      const box = boxOf(c.boxId)
      return [
        dateCell(c.date),
        { value: box?.number ?? 0, type: Number, align: 'right' },
        text(box?.shopName ?? ''),
        money(c.amount),
        text(person(c.collectorId)),
        text(c.handedOverAt ? 'نعم' : 'لا'),
        text(c.notes),
      ]
    }),
    [
      { value: 'المجموع', type: String, align: 'right', ...TOTAL },
      { value: '', type: String, ...TOTAL },
      { value: '', type: String, ...TOTAL },
      { ...money(total), ...TOTAL },
    ],
  ]

  const summary: Row[] = [
    [{ value: orgName, type: String, fontWeight: 'bold', fontSize: 14, align: 'right' }],
    [text(periodText)],
    [text('المجموع'), money(total)],
    [text('عدد العمليات'), { value: collections.length, type: Number }],
    [],
    head(['المحل', `المجموع (${currency})`, 'عدد العمليات']),
    ...byBox.map((g): Row => [text(boxOf(g.id)?.shopName ?? ''), money(g.total), { value: g.count, type: Number }]),
    [],
    head(['من جمع المبلغ', `المجموع (${currency})`, 'عدد العمليات']),
    ...byMember.map((g): Row => [text(person(g.id)), money(g.total), { value: g.count, type: Number }]),
  ]

  const cards: Row[] = [
    head([
      'رقم السقاطة', 'المحل', 'صاحب المحل', 'الهاتف', 'العنوان', 'الحالة', 'تاريخ الوضع', 'آخر تفريغ', 'آخر من أخذها',
      `المجموع الكلي (${currency})`, 'المسؤول', 'خط العرض', 'خط الطول', 'ملاحظات',
    ]),
    ...boxes.map((info): Row => {
      const { box, last } = info
      return [
        { value: box.number, type: Number, align: 'right' },
        text(box.shopName),
        text(box.ownerName),
        text(box.phone),
        text(box.address),
        text(STATUS_LABEL[box.status]),
        dateCell(box.placedAt),
        dateCell(last?.date),
        text(last ? person(last.collectorId) : ''),
        money(info.total),
        text(person(box.responsibleId)),
        box.lat,
        box.lng,
        text(box.notes),
      ]
    }),
  ]

  const widths = (...list: number[]) => list.map((width) => ({ width }))
  return [
    { sheet: 'عمليات التفريغ', data: operations, rightToLeft: true, stickyRowsCount: 1, columns: widths(13, 13, 26, 15, 20, 14, 36) },
    { sheet: 'الملخص', data: summary, rightToLeft: true, columns: widths(30, 18, 15) },
    { sheet: 'السقاطات', data: cards, rightToLeft: true, stickyRowsCount: 1, columns: widths(12, 26, 20, 17, 24, 11, 13, 13, 18, 19, 18, 12, 12, 36) },
  ]
}

export async function reportBlob(input: ReportInput): Promise<Blob> {
  const { default: write } = await import('write-excel-file/browser')
  return write(reportSheets(input)).toBlob()
}
