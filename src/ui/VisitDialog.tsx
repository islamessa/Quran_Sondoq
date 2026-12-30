import { useState, type FormEvent } from 'react'
import { cancelVisit, planVisit } from '../data/actions'
import { useStore } from '../data/store'
import { addDays, formatDay } from '../domain/dates'
import type { BoxInfo } from '../domain/stats'
import type { Visit } from '../domain/types'
import { Dialog, Field, MemberSelect, useAction } from './kit'

export function VisitDialog({ info, visit, onClose }: { info: BoxInfo; visit?: Visit; onClose: () => void }) {
  const { now } = useStore()
  const act = useAction()
  const [date, setDate] = useState(visit?.date ?? addDays(now, 1))
  const [assigneeId, setAssigneeId] = useState(visit?.assigneeId ?? info.box.responsibleId ?? '')
  const [notes, setNotes] = useState(visit?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const past = date !== '' && date < now

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!date || past) return
    setBusy(true)
    const saved = await act(
      (ctx) => planVisit(ctx, { boxId: info.box.id, date, assigneeId: assigneeId || null, notes: notes.trim() }, visit),
      `حُدّدت الزيارة يوم ${formatDay(date)}`,
    )
    setBusy(false)
    if (saved) onClose()
  }

  return (
    <Dialog title={`زيارة ${info.box.shopName}`} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="يوم الزيارة" error={past ? 'اختر اليوم أو يومًا قادمًا.' : null}>
          {(attrs) => <input {...attrs} type="date" required min={now} value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        <Field label="من سيزور المحل">
          {(attrs) => <MemberSelect attrs={attrs} value={assigneeId} onChange={setAssigneeId} empty="غير محدد" />}
        </Field>
        <Field label="ملاحظات" optional>
          {(attrs) => <input {...attrs} value={notes} onChange={(e) => setNotes(e.target.value)} />}
        </Field>
        <button className="btn primary wide" disabled={busy}>
          حفظ الزيارة
        </button>
        {visit && (
          <button
            type="button"
            className="btn wide"
            disabled={busy}
            onClick={async () => {
              if (await act((ctx) => cancelVisit(ctx, visit), 'أُلغيت الزيارة')) onClose()
            }}
          >
            إلغاء الزيارة
          </button>
        )}
      </form>
    </Dialog>
  )
}
