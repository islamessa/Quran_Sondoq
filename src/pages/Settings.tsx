import { Download, History, Plus, Upload } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { saveMember, saveSettings } from '../data/actions'
import type { Backup } from '../data/backend'
import { demoTables, emptyTables, readBackup } from '../data/seed'
import { useStore } from '../data/store'
import { COUNTRIES, countryByCode } from '../domain/countries'
import { formatStamp } from '../domain/dates'
import { DEFAULT_REMINDER, DEFAULT_THANKS, PLACEHOLDERS } from '../domain/messages'
import { boxesText, collectionsText, latinDigits } from '../domain/numbers'
import { isAdmin } from '../domain/permissions'
import { ROLE_LABEL, type Member, type Role } from '../domain/types'
import { download } from '../export/download'
import { ConfirmDialog, Dialog, Field, MemberSelect, PageHead, Panel, useAction, useToast } from '../ui/kit'

export function Settings() {
  const { user } = useStore()
  return (
    <>
      <PageHead title="الإعدادات" />
      <div className="narrow">
        <WhoAmI />
        {isAdmin(user) ? (
          <>
            <Team />
            <General />
            <Messages />
            <DataTools />
          </>
        ) : (
          <p className="note">بقية الإعدادات متاحة للمدير فقط.</p>
        )}
      </div>
    </>
  )
}

function WhoAmI() {
  const { user, setUser } = useStore()
  return (
    <Panel title="أنت الآن">
      <Field
        label="الدخول باسم"
        hint="للتجربة فقط: بدّل الاسم لترى ما يراه المدير وما يراه الجامع. عند ربط قاعدة البيانات يدخل كل شخص بحسابه."
      >
        {(attrs) => <MemberSelect attrs={attrs} value={user.id} onChange={setUser} />}
      </Field>
      <p>صلاحيتك: {ROLE_LABEL[user.role]}</p>
    </Panel>
  )
}

function Team() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Member | 'new' | null>(null)
  const members = [...data.members].sort(
    (a, b) => Number(b.active) - Number(a.active) || Number(isAdmin(b)) - Number(isAdmin(a)),
  )
  return (
    <Panel title="الفريق">
      <ul className="rows">
        {members.map((m) => (
          <li key={m.id} className="row">
            <span className="row-main">
              <strong>{m.name}</strong>
              <span>{m.active ? ROLE_LABEL[m.role] : 'موقوف'}</span>
            </span>
            <button type="button" className="btn small" onClick={() => setEditing(m)}>
              تعديل
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn" onClick={() => setEditing('new')}>
        <Plus size={18} aria-hidden="true" /> إضافة شخص
      </button>
      {editing && <MemberDialog member={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </Panel>
  )
}

function MemberDialog({ member, onClose }: { member?: Member; onClose: () => void }) {
  const act = useAction()
  const [name, setName] = useState(member?.name ?? '')
  const [role, setRole] = useState<Role>(member?.role ?? 'collector')
  const [active, setActive] = useState(member?.active ?? true)
  const [tried, setTried] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    if (!name.trim()) return
    const saved = await act(
      (ctx) => saveMember(ctx, { name: name.trim(), phone: member?.phone ?? '', role, active }, member),
      member ? 'حُفظت التعديلات' : `أُضيف ${name.trim()} إلى الفريق`,
    )
    if (saved) onClose()
  }

  return (
    <Dialog title={member ? `تعديل ${member.name}` : 'شخص جديد'} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="الاسم" error={tried && !name.trim() ? 'اكتب الاسم.' : null}>
          {(attrs) => <input {...attrs} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="الصلاحية" hint="المدير يعدّل كل شيء. الجامع يرى السقاطات ويسجّل التفريغ والزيارات.">
          {(attrs) => (
            <select {...attrs} value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {Object.entries(ROLE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        {member && (
          <label className="check">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            ما زال ضمن الفريق
          </label>
        )}
        <button className="btn primary wide">{member ? 'حفظ التعديلات' : 'إضافة إلى الفريق'}</button>
      </form>
    </Dialog>
  )
}

function General() {
  const { data } = useStore()
  const act = useAction()
  const { settings } = data
  const [orgName, setOrgName] = useState(settings.orgName)
  const [countryCode, setCountryCode] = useState(settings.countryCode)
  const [currency, setCurrency] = useState(settings.currency)
  const [alertDays, setAlertDays] = useState(String(settings.alertDays))
  const [tried, setTried] = useState(false)
  const days = Number(latinDigits(alertDays).trim())
  const errors = {
    orgName: orgName.trim() ? null : 'اكتب الاسم.',
    currency: currency.trim() ? null : 'اكتب رمز العملة.',
    alertDays: Number.isInteger(days) && days > 0 ? null : 'اكتب عدد أيام صحيحًا.',
  }

  return (
    <Panel title="إعدادات عامة">
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          setTried(true)
          if (Object.values(errors).some(Boolean)) return
          void act(
            (ctx) =>
              saveSettings(ctx, {
                ...ctx.data.settings,
                orgName: orgName.trim(),
                countryCode,
                currency: currency.trim(),
                alertDays: days,
              }),
            'حُفظت الإعدادات',
          )
        }}
      >
        <Field label="اسم الجهة" hint="يظهر في التقارير ورسائل واتساب." error={tried ? errors.orgName : null}>
          {(attrs) => <input {...attrs} value={orgName} onChange={(e) => setOrgName(e.target.value)} />}
        </Field>
        <div className="form-row">
          <Field label="رمز الدولة لأرقام واتساب">
            {(attrs) => (
              <select
                {...attrs}
                value={countryCode}
                onChange={(e) => {
                  setCountryCode(e.target.value)
                  setCurrency(countryByCode(e.target.value)?.currency ?? currency)
                }}
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {`${c.name} (\u200E+${c.code})`}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="العملة" error={tried ? errors.currency : null}>
            {(attrs) => <input {...attrs} value={currency} onChange={(e) => setCurrency(e.target.value)} />}
          </Field>
        </div>
        <Field label="التنبيه بعد كم يوم دون تفريغ" error={tried ? errors.alertDays : null}>
          {(attrs) => <input {...attrs} inputMode="numeric" value={alertDays} onChange={(e) => setAlertDays(e.target.value)} />}
        </Field>
        <button className="btn primary">حفظ الإعدادات</button>
      </form>
    </Panel>
  )
}

function Messages() {
  const { data } = useStore()
  const act = useAction()
  const [reminder, setReminder] = useState(data.settings.reminderTemplate)
  const [thanks, setThanks] = useState(data.settings.thanksTemplate)
  return (
    <Panel title="نصوص رسائل واتساب">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void act(
            (ctx) =>
              saveSettings(ctx, {
                ...ctx.data.settings,
                reminderTemplate: reminder.trim() || DEFAULT_REMINDER,
                thanksTemplate: thanks.trim() || DEFAULT_THANKS,
              }),
            'حُفظت الرسائل',
          )
        }}
      >
        <p className="hint">
          تُستبدل الكلمات بين الأقواس تلقائيًا ببيانات المحل: {PLACEHOLDERS.map((p) => `{${p}}`).join('، ')}
        </p>
        <Field label="رسالة التذكير">
          {(attrs) => <textarea {...attrs} rows={8} value={reminder} onChange={(e) => setReminder(e.target.value)} />}
        </Field>
        <Field label="رسالة الشكر">
          {(attrs) => <textarea {...attrs} rows={8} value={thanks} onChange={(e) => setThanks(e.target.value)} />}
        </Field>
        <div className="actions">
          <button className="btn primary">حفظ الرسائل</button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setReminder(DEFAULT_REMINDER)
              setThanks(DEFAULT_THANKS)
            }}
          >
            النصوص الأصلية
          </button>
        </div>
      </form>
    </Panel>
  )
}

function DataTools() {
  const { data, user, now, backend, replaceAll, setUser } = useStore()
  const toast = useToast()
  const picker = useRef<HTMLInputElement>(null)
  const [asking, setAsking] = useState<'fresh' | 'demo' | null>(null)
  const [incoming, setIncoming] = useState<Backup | null>(null)

  const replace = async (tables: Backup['tables'], done: string) => {
    try {
      await replaceAll(tables)
      toast(done)
    } catch {
      toast('لم يتم الحفظ، وبقيت بياناتك كما هي.', 'error')
    }
  }

  async function save() {
    try {
      const backup: Backup = {
        app: 'quran-sondoq',
        version: 1,
        exportedAt: new Date().toISOString(),
        tables: await backend.dump(),
      }
      download(new Blob([JSON.stringify(backup)], { type: 'application/json' }), `backup-sondoq-${now}.json`)
      toast('نُزّلت النسخة الاحتياطية')
    } catch {
      toast('تعذّر إنشاء النسخة الاحتياطية.', 'error')
    }
  }

  return (
    <Panel title="البيانات">
      <div className="stack">
        <Link className="btn" to="/settings/log">
          <History size={18} aria-hidden="true" /> سجل التعديلات والمحذوفات
        </Link>
        <button type="button" className="btn" onClick={save}>
          <Download size={18} aria-hidden="true" /> تنزيل نسخة احتياطية
        </button>
        <button type="button" className="btn" onClick={() => picker.current?.click()}>
          <Upload size={18} aria-hidden="true" /> استرجاع نسخة احتياطية
        </button>
        <input
          ref={picker}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try {
              setIncoming(readBackup(await file.text()))
            } catch {
              toast('هذا الملف ليس نسخة احتياطية من التطبيق.', 'error')
            }
          }}
        />
        <button type="button" className="btn" onClick={() => setAsking('fresh')}>
          مسح البيانات التجريبية والبدء من الصفر
        </button>
        <button type="button" className="btn" onClick={() => setAsking('demo')}>
          إعادة البيانات التجريبية
        </button>
      </div>

      {asking === 'fresh' && (
        <ConfirmDialog
          title="البدء من الصفر"
          confirm="مسح كل البيانات"
          danger
          onClose={() => setAsking(null)}
          onConfirm={() => {
            setUser(user.id)
            return replace(emptyTables(data.settings, user), 'مُسحت البيانات. أضف أول سقاطة.')
          }}
        >
          <p>
            يُمسح من هذا الجهاز {boxesText(data.boxes.length)} و{collectionsText(data.collections.length)}، ولا يمكن
            التراجع. تبقى الإعدادات كما هي.
          </p>
        </ConfirmDialog>
      )}
      {asking === 'demo' && (
        <ConfirmDialog
          title="إعادة البيانات التجريبية"
          confirm="استبدال بياناتي"
          danger
          onClose={() => setAsking(null)}
          onConfirm={() => replace(demoTables(now), 'عادت البيانات التجريبية')}
        >
          <p>تحل البيانات التجريبية محل كل ما على هذا الجهاز. نزّل نسخة احتياطية أولًا إن كنت أدخلت بيانات حقيقية.</p>
        </ConfirmDialog>
      )}
      {incoming && (
        <ConfirmDialog
          title="استرجاع النسخة الاحتياطية"
          confirm="استبدال بياناتي"
          danger
          onClose={() => setIncoming(null)}
          onConfirm={() => replace(incoming.tables, 'استُرجعت النسخة الاحتياطية')}
        >
          <p>
            النسخة من {formatStamp(incoming.exportedAt)}، وفيها {boxesText(incoming.tables.boxes.length)} و
            {collectionsText(incoming.tables.collections.length)}. تحل محل كل البيانات الحالية.
          </p>
        </ConfirmDialog>
      )}
    </Panel>
  )
}
