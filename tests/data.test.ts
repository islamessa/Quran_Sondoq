import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import * as actions from '../src/data/actions'
import type { Backend, Op } from '../src/data/backend'
import { localBackend } from '../src/data/local'
import { demoTables, readBackup } from '../src/data/seed'
import { guessCountry } from '../src/domain/countries'
import { canEditCollection } from '../src/domain/permissions'
import { describeBoxes, liveCollections } from '../src/domain/stats'
import type { Data } from '../src/domain/types'

const NOW = '2026-12-30'
let backend: Backend
let data: Data
let ids = 0
let dbs = 0

const ctx = (userId = 'm-admin'): actions.Ctx => ({
  data,
  user: data.members.find((m) => m.id === userId)!,
  at: '2026-12-30T12:00:00.000Z',
  newId: () => `new-${++ids}`,
})
const commit = async (ops: Op[]) => {
  await backend.commit(ops)
  data = (await backend.load())!
}
const info = (id: string) => describeBoxes(data, NOW).find((b) => b.box.id === id)!

beforeEach(async () => {
  backend = localBackend(`test-${++dbs}`)
  expect(await backend.load()).toBeNull()
  await backend.replaceAll(demoTables(NOW, guessCountry('Asia/Hebron')))
  data = (await backend.load())!
})

describe('تسجيل التفريغ', () => {
  it('يحدّث البطاقة ويغلق الزيارة ويكتب في السجل', async () => {
    const before = info('b-4')
    expect(before.level).toBe('due')
    const result = actions.saveCollection(ctx('m-2'), {
      boxId: 'b-4', date: NOW, amount: 200, collectorId: 'm-1', notes: '', photo: 'data:image/jpeg;base64,AAAA',
    })
    await commit(result.ops)
    const after = info('b-4')
    expect(after.total).toBe(before.total + 200)
    expect([after.level, after.days, after.last?.collectorId, after.last?.createdBy]).toEqual(['fresh', 0, 'm-1', 'm-2'])
    expect(result.closedVisits).toBe(1)
    expect(after.nextVisit).toBeNull()
    expect((await backend.getPhoto(after.last!.photoId!))?.dataUrl).toBe('data:image/jpeg;base64,AAAA')
    expect(data.audit.at(-1)?.summary).toContain('200 ₪')
  })

  it('تسجيل تفريغ قديم لا يغلق زيارة قادمة', () => {
    const r = actions.saveCollection(ctx(), { boxId: 'b-4', date: '2026-11-20', amount: 1, collectorId: 'm-1', notes: '' })
    expect(r.closedVisits).toBe(0)
  })

  it('التعديل يبقي الصورة ويسجّل المبلغ السابق، والحذف يُسترجع', async () => {
    const c = data.collections[0]!
    const start = info(c.boxId).total
    const { ops } = actions.saveCollection(ctx(), { boxId: c.boxId, date: c.date, amount: c.amount + 5, collectorId: c.collectorId, notes: '' }, { ...c, photoId: 'p' })
    await commit(ops)
    const edited = data.collections.find((x) => x.id === c.id)!
    expect([edited.photoId, info(c.boxId).total]).toEqual(['p', start + 5])
    expect(data.audit[0]!.summary).toContain(`كان ${c.amount}`)
    await commit(actions.setCollectionDeleted(ctx(), edited, true))
    expect(info(c.boxId).total).toBe(start - c.amount)
    await commit(actions.setCollectionDeleted(ctx(), data.collections.find((x) => x.id === c.id)!, false))
    expect(info(c.boxId).total).toBe(start + 5)
  })

  it('الجامع يعدّل ما سجّله قبل التسليم فقط', async () => {
    const mine = data.collections.find((c) => c.createdBy === 'm-1' && !c.handedOverAt)!
    const member = (id: string) => data.members.find((m) => m.id === id)!
    expect([canEditCollection(member('m-1'), mine), canEditCollection(member('m-2'), mine)]).toEqual([true, false])
    await commit(actions.setHandedOver(ctx(), [mine], true))
    const handed = data.collections.find((c) => c.id === mine.id)!
    expect([canEditCollection(member('m-1'), handed), canEditCollection(member('m-admin'), handed)]).toEqual([false, true])
  })
})

describe('السقاطات', () => {
  const input: actions.BoxInput = {
    number: 113, shopName: 'محل جديد', ownerName: '', phone: '', address: '', lat: null, lng: null, placedAt: NOW,
    responsibleId: null, status: 'active', alertDays: null, notes: '',
  }
  it('لا يتكرر الرقم', () => {
    expect(actions.nextNumber(data)).toBe(113)
    expect(() => actions.saveBox(ctx(), { ...input, number: 101 })).toThrow('101')
  })
  it('الحذف يبقي المبالغ في المجاميع ويلغي الزيارات، ثم يُسترجع', async () => {
    const count = liveCollections(data).length
    await commit(actions.deleteBox(ctx(), data.boxes.find((b) => b.id === 'b-1')!))
    expect(info('b-1')).toBeUndefined()
    expect(liveCollections(data)).toHaveLength(count)
    expect(data.visits.find((v) => v.boxId === 'b-1')?.status).toBe('cancelled')
    await commit(actions.saveBox(ctx(), { ...input, number: 101 }).ops)
    expect(() => actions.restoreBox(ctx(), data.boxes.find((b) => b.id === 'b-1')!)).toThrow('101')
  })
})

describe('الفريق', () => {
  it('يبقى مدير واحد على الأقل ولا تتكرر الأسماء', () => {
    const admin = data.members.find((m) => m.id === 'm-admin')!
    expect(() => actions.saveMember(ctx(), { ...admin, role: 'collector' }, admin)).toThrow('مدير')
    expect(() => actions.saveMember(ctx(), { name: 'حسن', phone: '', role: 'collector', active: true })).toThrow('حسن')
  })
})

describe('النسخة الاحتياطية', () => {
  it('تعود البيانات كما كانت', async () => {
    const tables = await backend.dump()
    const text = JSON.stringify({ app: 'quran-sondoq', version: 1, exportedAt: '2026-12-30T00:00:00Z', tables })
    await commit(actions.deleteBox(ctx(), data.boxes[0]!))
    await backend.replaceAll(readBackup(text).tables)
    expect(await backend.dump()).toEqual(tables)
  })
  it('يرفض الملفات الأخرى', () => {
    for (const bad of ['{}', 'null', '[]', 'hello', '{"app":"quran-sondoq","version":1,"tables":{}}'])
      expect(() => readBackup(bad)).toThrow()
  })
})
