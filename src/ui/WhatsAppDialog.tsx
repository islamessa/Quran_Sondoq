import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../data/store'
import { fillTemplate } from '../domain/messages'
import { isAdmin } from '../domain/permissions'
import { toInternational, whatsappLink } from '../domain/phone'
import type { BoxInfo } from '../domain/stats'
import { Dialog, Field, Segments } from './kit'

export type MessageKind = 'reminder' | 'thanks'

export function WhatsAppDialog({ info, kind: first, onClose }: { info: BoxInfo; kind: MessageKind; onClose: () => void }) {
  const { data, user } = useStore()
  const { settings } = data
  const build = (kind: MessageKind) =>
    fillTemplate(kind === 'reminder' ? settings.reminderTemplate : settings.thanksTemplate, info, settings)
  const [kind, setKind] = useState(first)
  const [text, setText] = useState(() => build(first))
  const number = toInternational(info.box.phone, settings.countryCode)

  return (
    <Dialog title={`رسالة واتساب، ${info.box.shopName}`} onClose={onClose}>
      <div className="stack">
        {info.last && (
          <Segments
            label="نوع الرسالة"
            value={kind}
            options={[
              { value: 'reminder', label: 'تذكير بالزيارة' },
              { value: 'thanks', label: 'شكر' },
            ]}
            onChange={(next) => {
              setKind(next)
              setText(build(next))
            }}
          />
        )}
        <Field label="نص الرسالة" hint="يمكنك تعديل النص قبل الإرسال.">
          {(attrs) => <textarea {...attrs} rows={10} value={text} onChange={(e) => setText(e.target.value)} />}
        </Field>
        {number ? (
          <a className="btn primary wide" href={whatsappLink(number, text)} target="_blank" rel="noreferrer" onClick={onClose}>
            فتح واتساب
          </a>
        ) : (
          <p className="note warn">
            لا يوجد رقم هاتف صالح لهذا المحل.{' '}
            {isAdmin(user) && <Link to={`/boxes/${info.box.id}/edit`}>أضف الرقم إلى البطاقة</Link>}
          </p>
        )}
      </div>
    </Dialog>
  )
}
