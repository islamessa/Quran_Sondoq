import type { AuditEntry, Box, Collection, Data, Member, Photo, Settings, Visit } from '../domain/types'

export interface Tables {
  boxes: Box
  collections: Collection
  visits: Visit
  members: Member
  settings: Settings
  audit: AuditEntry
  photos: Photo
}

export type TableName = keyof Tables

export const TABLES: TableName[] = ['boxes', 'collections', 'visits', 'members', 'settings', 'audit', 'photos']

export type Op = { [T in TableName]: { table: T; doc: Tables[T] } }[TableName]

export interface Backup {
  app: 'quran-sondoq'
  version: 1
  exportedAt: string
  tables: { [T in TableName]: Tables[T][] }
}

/**
 * مكان حفظ البيانات. النسخة التجريبية تحفظ على الجهاز (local.ts)،
 * والمرحلة الثانية تضيف تنفيذًا آخر لقاعدة بيانات مشتركة دون تغيير الشاشات.
 */
export interface Backend {
  /** كل البيانات ما عدا الصور، أو null إن كانت القاعدة فارغة */
  load(): Promise<Data | null>
  /** يحفظ كل العمليات معًا أو لا يحفظ شيئًا */
  commit(ops: Op[]): Promise<void>
  getPhoto(id: string): Promise<Photo | null>
  /** يستبدل المحتوى كله */
  replaceAll(tables: Backup['tables']): Promise<void>
  dump(): Promise<Backup['tables']>
  /** ينبّه عند تغيّر البيانات من مكان آخر */
  subscribe(onChange: () => void): () => void
}
