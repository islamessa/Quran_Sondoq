import { formatDay } from '../domain/dates'
import { formatMoney } from '../domain/numbers'
import { visitCoveredBy } from '../domain/stats'
import type { AuditAction, AuditEntity, Box, Collection, Data, Member, Settings, Visit } from '../domain/types'
import type { Op } from './backend'

/*
 * كل فعل دالة نقية تعيد قائمة عمليات حفظ، ومعها سطر في سجل التعديلات.
 * بذلك تُحفظ العملية وسجلها معًا مهما كان مكان الحفظ.
 */

export interface Ctx {
  data: Data
  user: Member
  /** وقت التنفيذ بصيغة ISO */
  at: string
  newId: () => string
}

function audit(ctx: Ctx, action: AuditAction, entity: AuditEntity, entityId: string, summary: string): Op {
  return {
    table: 'audit',
    doc: { id: ctx.newId(), at: ctx.at, byId: ctx.user.id, action, entity, entityId, summary },
  }
}

export const boxName = (box: Pick<Box, 'number' | 'shopName'>) => `سقاطة ${box.number} (${box.shopName})`

const findBox = (data: Data, id: string) => data.boxes.find((b) => b.id === id)

const nameOfBox = (data: Data, id: string) => {
  const box = findBox(data, id)
  return box ? boxName(box) : 'سقاطة محذوفة'
}

export type BoxInput = Omit<Box, 'id' | 'createdAt' | 'deletedAt'>

/** رقم السقاطة لا يتكرر بين السقاطات غير المحذوفة */
export const numberTaken = (data: Data, number: number, exceptId?: string) =>
  data.boxes.some((b) => !b.deletedAt && b.number === number && b.id !== exceptId)

export const nextNumber = (data: Data) => Math.max(0, ...data.boxes.map((b) => b.number)) + 1

export function saveBox(ctx: Ctx, input: BoxInput, existing?: Box): { ops: Op[]; id: string } {
  if (numberTaken(ctx.data, input.number, existing?.id)) throw new Error(`الرقم ${input.number} مستعمل لسقاطة أخرى.`)
  const doc: Box = existing
    ? { ...existing, ...input }
    : { ...input, id: ctx.newId(), createdAt: ctx.at, deletedAt: null }
  return {
    id: doc.id,
    ops: [
      { table: 'boxes', doc },
      audit(ctx, existing ? 'update' : 'create', 'box', doc.id, `${existing ? 'تعديل' : 'إضافة'} ${boxName(doc)}`),
    ],
  }
}

export function deleteBox(ctx: Ctx, box: Box): Op[] {
  return [
    { table: 'boxes', doc: { ...box, deletedAt: ctx.at } },
    ...ctx.data.visits
      .filter((v) => v.boxId === box.id && v.status === 'planned')
      .map((v): Op => ({ table: 'visits', doc: { ...v, status: 'cancelled' } })),
    audit(ctx, 'delete', 'box', box.id, `حذف ${boxName(box)}`),
  ]
}

export function restoreBox(ctx: Ctx, box: Box): Op[] {
  if (numberTaken(ctx.data, box.number, box.id))
    throw new Error(`لا يمكن الاسترجاع: الرقم ${box.number} أصبح لسقاطة أخرى.`)
  return [
    { table: 'boxes', doc: { ...box, deletedAt: null } },
    audit(ctx, 'restore', 'box', box.id, `استرجاع ${boxName(box)}`),
  ]
}

export interface CollectionInput {
  boxId: string
  date: string
  amount: number
  collectorId: string
  notes: string
  /** صورة جديدة، أو null لإزالتها، أو undefined لإبقائها كما هي */
  photo?: string | null
}

export function saveCollection(
  ctx: Ctx,
  input: CollectionInput,
  existing?: Collection,
): { ops: Op[]; id: string; closedVisits: number } {
  const { photo, ...fields } = input
  const photoId = photo === undefined ? (existing?.photoId ?? null) : photo === null ? null : ctx.newId()
  const doc: Collection = existing
    ? { ...existing, ...fields, photoId }
    : {
        ...fields,
        photoId,
        id: ctx.newId(),
        handedOverAt: null,
        handedOverTo: null,
        createdAt: ctx.at,
        createdBy: ctx.user.id,
        deletedAt: null,
      }
  const money = formatMoney(doc.amount, ctx.data.settings.currency)
  const change =
    existing && existing.amount !== doc.amount
      ? ` (كان ${formatMoney(existing.amount, ctx.data.settings.currency)})`
      : ''
  const covered = ctx.data.visits.filter((v) => v.boxId === doc.boxId && visitCoveredBy(v, doc.date))
  return {
    id: doc.id,
    closedVisits: covered.length,
    ops: [
      { table: 'collections', doc },
      ...(photo ? [{ table: 'photos', doc: { id: photoId!, dataUrl: photo } } satisfies Op] : []),
      ...covered.map((v): Op => ({ table: 'visits', doc: { ...v, status: 'done' } })),
      audit(
        ctx,
        existing ? 'update' : 'create',
        'collection',
        doc.id,
        `${existing ? 'تعديل تفريغ' : 'تفريغ'} ${nameOfBox(ctx.data, doc.boxId)} بتاريخ ${formatDay(doc.date)}: ${money}${change}`,
      ),
    ],
  }
}

export function setCollectionDeleted(ctx: Ctx, c: Collection, deleted: boolean): Op[] {
  const money = formatMoney(c.amount, ctx.data.settings.currency)
  return [
    { table: 'collections', doc: { ...c, deletedAt: deleted ? ctx.at : null } },
    audit(
      ctx,
      deleted ? 'delete' : 'restore',
      'collection',
      c.id,
      `${deleted ? 'حذف' : 'استرجاع'} تفريغ ${nameOfBox(ctx.data, c.boxId)} بتاريخ ${formatDay(c.date)}: ${money}`,
    ),
  ]
}

export function setHandedOver(ctx: Ctx, items: Collection[], handed: boolean): Op[] {
  if (items.length === 0) return []
  const total = formatMoney(
    items.reduce((n, c) => n + c.amount, 0),
    ctx.data.settings.currency,
  )
  const names = [...new Set(items.map((c) => ctx.data.members.find((m) => m.id === c.collectorId)?.name ?? '؟'))]
  return [
    ...items.map(
      (c): Op => ({
        table: 'collections',
        doc: { ...c, handedOverAt: handed ? ctx.at : null, handedOverTo: handed ? ctx.user.id : null },
      }),
    ),
    audit(
      ctx,
      'update',
      'collection',
      items[0]!.id,
      `${handed ? 'استلام' : 'إلغاء استلام'} ${total} من ${names.join(' و')}`,
    ),
  ]
}

export function planVisit(
  ctx: Ctx,
  input: { boxId: string; date: string; assigneeId: string | null; notes: string },
  existing?: Visit,
): Op[] {
  const doc: Visit = existing
    ? { ...existing, ...input }
    : { ...input, id: ctx.newId(), status: 'planned', createdAt: ctx.at }
  return [
    { table: 'visits', doc },
    audit(
      ctx,
      existing ? 'update' : 'create',
      'visit',
      doc.id,
      `${existing ? 'تعديل زيارة' : 'جدولة زيارة'} ${nameOfBox(ctx.data, doc.boxId)} يوم ${formatDay(doc.date)}`,
    ),
  ]
}

export function cancelVisit(ctx: Ctx, visit: Visit): Op[] {
  return [
    { table: 'visits', doc: { ...visit, status: 'cancelled' } },
    audit(ctx, 'delete', 'visit', visit.id, `إلغاء زيارة ${nameOfBox(ctx.data, visit.boxId)} يوم ${formatDay(visit.date)}`),
  ]
}

export function saveMember(ctx: Ctx, input: Omit<Member, 'id'>, existing?: Member): Op[] {
  const doc: Member = { ...input, id: existing?.id ?? ctx.newId() }
  const others = ctx.data.members.filter((m) => m.id !== doc.id)
  if (![...others, doc].some((m) => m.active && m.role === 'admin'))
    throw new Error('يجب أن يبقى مدير واحد على الأقل.')
  if (doc.active && others.some((m) => m.active && m.name === doc.name))
    throw new Error(`يوجد شخص آخر باسم «${doc.name}».`)
  return [
    { table: 'members', doc },
    audit(ctx, existing ? 'update' : 'create', 'member', doc.id, `${existing ? 'تعديل بيانات' : 'إضافة'} ${doc.name}`),
  ]
}

export function saveSettings(ctx: Ctx, settings: Settings): Op[] {
  return [{ table: 'settings', doc: settings }, audit(ctx, 'update', 'settings', 'main', 'تعديل الإعدادات')]
}
