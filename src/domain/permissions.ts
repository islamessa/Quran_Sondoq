import type { Collection, Member } from './types'

export const isAdmin = (user: Member) => user.role === 'admin'

/** الجامع يصحّح ما سجّله بنفسه ما دام المبلغ لم يصل إلى الصندوق */
export const canEditCollection = (user: Member, c: Collection) =>
  isAdmin(user) || (c.createdBy === user.id && !c.handedOverAt)
