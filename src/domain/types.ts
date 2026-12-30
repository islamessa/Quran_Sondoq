/** تاريخ محلي بصيغة YYYY-MM-DD */
export type Day = string

export type BoxStatus = 'active' | 'withdrawn' | 'damaged' | 'lost'
export type Role = 'admin' | 'collector'

export interface Box {
  id: string
  number: number
  shopName: string
  ownerName: string
  phone: string
  address: string
  lat: number | null
  lng: number | null
  placedAt: Day
  responsibleId: string | null
  status: BoxStatus
  /** مدة التنبيه الخاصة بهذه السقاطة، أو null لاستعمال المدة العامة */
  alertDays: number | null
  notes: string
  createdAt: string
  deletedAt: string | null
}

export interface Collection {
  id: string
  boxId: string
  date: Day
  amount: number
  collectorId: string
  photoId: string | null
  notes: string
  /** متى وصل المبلغ إلى الصندوق، أو null إن كان ما زال مع الجامع */
  handedOverAt: string | null
  handedOverTo: string | null
  createdAt: string
  createdBy: string
  deletedAt: string | null
}

export interface Visit {
  id: string
  boxId: string
  date: Day
  assigneeId: string | null
  notes: string
  status: 'planned' | 'done' | 'cancelled'
  createdAt: string
}

export interface Member {
  id: string
  name: string
  phone: string
  role: Role
  active: boolean
}

export interface Settings {
  id: 'main'
  orgName: string
  currency: string
  countryCode: string
  alertDays: number
  reminderTemplate: string
  thanksTemplate: string
}

export type AuditAction = 'create' | 'update' | 'delete' | 'restore'
export type AuditEntity = 'box' | 'collection' | 'visit' | 'member' | 'settings'

export interface AuditEntry {
  id: string
  at: string
  byId: string
  action: AuditAction
  entity: AuditEntity
  entityId: string
  summary: string
}

export interface Photo {
  id: string
  dataUrl: string
}

export interface Data {
  boxes: Box[]
  collections: Collection[]
  visits: Visit[]
  members: Member[]
  settings: Settings
  audit: AuditEntry[]
}

export const STATUS_LABEL: Record<BoxStatus, string> = {
  active: 'نشطة',
  withdrawn: 'مسحوبة',
  damaged: 'تالفة',
  lost: 'مفقودة',
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'مدير',
  collector: 'جامع',
}
