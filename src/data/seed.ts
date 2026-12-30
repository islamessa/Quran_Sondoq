import { addDays } from '../domain/dates'
import { guessCountry, type Country } from '../domain/countries'
import { DEFAULT_REMINDER, DEFAULT_THANKS } from '../domain/messages'
import type { Box, Collection, Data, Day, Member, Settings, Visit } from '../domain/types'
import type { Backup } from './backend'

export function defaultSettings(country: Country = guessCountry()): Settings {
  return {
    id: 'main',
    orgName: 'دار القرآن',
    currency: country.currency,
    countryCode: country.code,
    alertDays: 30,
    reminderTemplate: DEFAULT_REMINDER,
    thanksTemplate: DEFAULT_THANKS,
  }
}

/** قاعدة فارغة يبدأ منها المستخدم ببياناته، مع مدير واحد */
export function emptyTables(settings: Settings, admin: Member): Backup['tables'] {
  return { boxes: [], collections: [], visits: [], members: [admin], settings: [settings], audit: [], photos: [] }
}

// [المحل، صاحبه، عنوان، المسؤول، أيام منذ الوضع، فترات التفريغ بالأيام قبل اليوم، متوسط المبلغ]
type Row = [string, string, string, number, number, number[], number]

const ROWS: Row[] = [
  ['مخبز السنابل', 'أبو أحمد', 'الشارع الرئيسي', 1, 340, [318, 287, 255, 226, 194, 163, 131, 101, 69, 38], 410],
  ['بقالة النور', 'محمود', 'قرب المدرسة', 1, 332, [301, 270, 239, 207, 178, 146, 116, 84, 52, 21], 265],
  ['صيدلية الشفاء', 'د. سامر', 'دوار المدينة', 2, 325, [296, 264, 233, 201, 172, 140, 108, 77, 46, 9], 350],
  ['ملحمة البركة', 'أبو خالد', 'السوق القديم', 2, 298, [267, 236, 204, 175, 143, 112, 80, 48], 190],
  ['مكتبة الهدى', 'يوسف', 'قرب الجامعة', 1, 280, [250, 219, 187, 158, 126, 95, 63, 27], 145],
  ['حلويات الياسمين', 'أبو عمر', 'الشارع الرئيسي', 2, 262, [231, 200, 168, 139, 107, 76, 44, 14], 480],
  ['محل الأناقة للملابس', 'رامي', 'المجمع التجاري', 1, 240, [209, 178, 146, 117, 85, 54, 23], 175],
  ['خضار الربيع', 'أبو محمد', 'السوق القديم', 2, 205, [174, 143, 111, 82, 51, 5], 230],
  ['مطعم الضيافة', 'إبراهيم', 'المدخل الشمالي', 1, 170, [139, 108, 76, 45, 12], 520],
  ['كهربائيات الأمل', 'زياد', 'المنطقة الصناعية', 2, 130, [99, 67, 36], 120],
  ['مغسلة النقاء', 'أبو سليم', 'الحي الغربي', 1, 74, [42, 2], 95],
  ['بقالة الزيتونة', 'عدنان', 'الحي الشرقي', 2, 19, [], 0],
]

/** بيانات خيالية بأرقام هواتف غير حقيقية حتى لا يصل أي تجريب إلى أحد */
export function demoTables(now: Day, country: Country = guessCountry()): Backup['tables'] {
  const settings = defaultSettings(country)
  const stamp = (day: Day) => new Date(`${day}T10:00:00`).toISOString()

  const members: Member[] = [
    { id: 'm-admin', name: 'مدير الصندوق', phone: '', role: 'admin', active: true },
    { id: 'm-1', name: 'عبد الله', phone: '', role: 'collector', active: true },
    { id: 'm-2', name: 'حسن', phone: '', role: 'collector', active: true },
  ]

  const boxes: Box[] = []
  const collections: Collection[] = []

  ROWS.forEach(([shopName, ownerName, address, member, placedAgo, empties, average], i) => {
    const id = `b-${i + 1}`
    const placedAt = addDays(now, -placedAgo)
    const angle = i * 2.4
    const radius = 0.006 + i * 0.0021
    boxes.push({
      id,
      number: 101 + i,
      shopName,
      ownerName,
      address,
      phone: `050000${String(i + 1).padStart(4, '0')}`,
      lat: Number((country.center.lat + Math.sin(angle) * radius).toFixed(6)),
      lng: Number((country.center.lng + Math.cos(angle) * radius).toFixed(6)),
      placedAt,
      responsibleId: `m-${member}`,
      status: 'active',
      alertDays: null,
      notes: i === 3 ? 'يفضّل الحضور قبل الظهر.' : i === 8 ? 'السقاطة عند المحاسب، والمحل مغلق يوم الجمعة.' : '',
      createdAt: stamp(placedAt),
      deletedAt: null,
    })
    empties.forEach((ago, k) => {
      const date = addDays(now, -ago)
      const wave = 1 + 0.32 * Math.sin(i * 1.7 + k * 2.1)
      const collectorId = (i + k) % 4 === 0 ? `m-${3 - member}` : `m-${member}`
      const handed = ago > 12 ? stamp(addDays(date, 2)) : null
      collections.push({
        id: `c-${i + 1}-${k + 1}`,
        boxId: id,
        date,
        amount: Math.round((average * wave) / 5) * 5,
        collectorId,
        photoId: null,
        notes: '',
        handedOverAt: handed,
        handedOverTo: handed ? 'm-admin' : null,
        createdAt: stamp(date),
        createdBy: collectorId,
        deletedAt: null,
      })
    })
  })

  const visits: Visit[] = [
    { id: 'v-1', boxId: 'b-4', date: addDays(now, 1), assigneeId: 'm-2', notes: 'قبل الظهر', status: 'planned', createdAt: stamp(now) },
    { id: 'v-2', boxId: 'b-1', date: addDays(now, 1), assigneeId: 'm-1', notes: '', status: 'planned', createdAt: stamp(now) },
    { id: 'v-3', boxId: 'b-5', date: addDays(now, 4), assigneeId: 'm-1', notes: '', status: 'planned', createdAt: stamp(now) },
  ]

  return { boxes, collections, visits, members, settings: [settings], audit: [], photos: [] }
}

/** تحقق أساسي من ملف النسخة الاحتياطية قبل استبدال أي شيء */
export function readBackup(text: string): Backup {
  const parsed: unknown = JSON.parse(text)
  const backup = parsed as Partial<Backup>
  const tables = backup?.tables as Partial<Record<string, unknown>> | undefined
  const names: (keyof Backup['tables'])[] = ['boxes', 'collections', 'visits', 'members', 'settings', 'audit', 'photos']
  const valid =
    backup?.app === 'quran-sondoq' &&
    backup.version === 1 &&
    tables &&
    names.every((n) => Array.isArray(tables[n])) &&
    (tables.settings as unknown[]).length === 1 &&
    (tables.members as Data['members']).some((m) => m.role === 'admin' && m.active)
  if (!valid) throw new Error('هذا الملف ليس نسخة احتياطية من التطبيق.')
  return backup as Backup
}
