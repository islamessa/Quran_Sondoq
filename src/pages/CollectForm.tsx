import { Camera, Search } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { saveCollection, setCollectionDeleted, setHandedOver } from '../data/actions'
import { compressPhoto } from '../data/photo'
import { useStore } from '../data/store'
import { agoText, formatDay } from '../domain/dates'
import { formatMoney, parseAmount } from '../domain/numbers'
import { canEditCollection, isAdmin } from '../domain/permissions'
import { byUrgency, liveCollections, type BoxInfo } from '../domain/stats'
import type { Collection } from '../domain/types'
import { BoxGauge } from '../ui/BoxGauge'
import { ConfirmDialog, Empty, Field, MemberSelect, PageHead, useAction, useToast } from '../ui/kit'
import { WhatsAppDialog } from '../ui/WhatsAppDialog'
import { matches } from './Boxes'

function BoxPicker({ boxes, onPick }: { boxes: BoxInfo[]; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const found = boxes.filter((b) => matches(b, query)).sort(byUrgency)
  return (
    <div className="picker">
      <label className="search">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          aria-label="بحث عن السقاطة"
          placeholder="رقم السقاطة أو اسم المحل"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {found.length === 0 ? (
        <Empty title="لا توجد سقاطة بهذا الاسم أو الرقم" />
      ) : (
        <ul className="picker-list">
          {found.map((info) => (
            <li key={info.box.id}>
              <button type="button" onClick={() => onPick(info.box.id)}>
                <BoxGauge info={info} size={44} />
                <span className="row-main">
                  <strong>{info.box.shopName}</strong>
                  <span>
                    رقم {info.box.number}، {info.last ? 'آخر تفريغ' : 'وُضعت'} {agoText(info.days)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Saved({ info, collection, onAnother }: { info: BoxInfo; collection: Collection; onAnother: () => void }) {
  const { data } = useStore()
  const [thanks, setThanks] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [])
  return (
    <section className="done">
      <BoxGauge info={info} size={96} />
      <h1 ref={heading} tabIndex={-1}>
        سُجّل تفريغ {info.box.shopName}
      </h1>
      <strong className="done-amount">{formatMoney(collection.amount, data.settings.currency)}</strong>
      <p>مجموع هذه السقاطة الآن {formatMoney(info.total, data.settings.currency)}</p>
      <div className="stack">
        <button type="button" className="btn primary wide" onClick={() => setThanks(true)}>
          إرسال شكر عبر واتساب
        </button>
        <button type="button" className="btn wide" onClick={onAnother}>
          تسجيل تفريغ آخر
        </button>
        <Link className="btn wide" to={`/boxes/${info.box.id}`}>
          عرض بطاقة السقاطة
        </Link>
      </div>
      {thanks && <WhatsAppDialog info={{ ...info, last: collection }} kind="thanks" onClose={() => setThanks(false)} />}
    </section>
  )
}

export function CollectForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  // مفتاح جديد لكل رابط حتى لا تنتقل قيم نموذج إلى آخر
  return <Form key={`${id ?? ''}:${params.get('box') ?? ''}`} editId={id} startBox={params.get('box')} />
}

function Form({ editId, startBox }: { editId?: string; startBox: string | null }) {
  const { boxes, data, user, now, backend } = useStore()
  const act = useAction()
  const toast = useToast()
  const navigate = useNavigate()
  const existing = data.collections.find((c) => c.id === editId && !c.deletedAt)

  const [boxId, setBoxId] = useState(existing?.boxId ?? startBox ?? '')
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '')
  const [date, setDate] = useState(existing?.date ?? now)
  const [collectorId, setCollectorId] = useState(existing?.collectorId ?? user.id)
  const [notes, setNotes] = useState(existing?.notes ?? '')
  /** undefined: لم تتغير */
  const [photo, setPhoto] = useState<string | null | undefined>(undefined)
  const [storedPhoto, setStoredPhoto] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const amountInput = useRef<HTMLInputElement>(null)

  const photoId = existing?.photoId
  useEffect(() => {
    if (photoId) backend.getPhoto(photoId).then((p) => setStoredPhoto(p?.dataUrl ?? null), () => {})
  }, [backend, photoId])

  const info = boxes.find((b) => b.box.id === boxId)
  const saved = data.collections.find((c) => c.id === savedId)

  if (editId && (!existing || !canEditCollection(user, existing)))
    return (
      <>
        <PageHead title="تعديل التفريغ" />
        <Empty title={existing ? 'لا يمكنك تعديل هذه العملية' : 'لم نجد هذه العملية'}>
          {existing && <p>يعدّل الجامع ما سجّله بنفسه قبل تسليم المبلغ، وبعد ذلك يعدّله المدير.</p>}
        </Empty>
      </>
    )

  if (saved && info)
    return (
      <Saved
        info={info}
        collection={saved}
        onAnother={() => {
          setSavedId(null)
          setBoxId('')
          setAmount('')
          setNotes('')
          setPhoto(undefined)
          setTried(false)
          navigate('/collect', { replace: true })
        }}
      />
    )

  const value = parseAmount(amount)
  const errors = {
    amount: amount.trim() === '' ? 'اكتب المبلغ.' : value === null ? 'اكتب المبلغ بالأرقام فقط.' : null,
    date: !date
      ? 'اختر التاريخ.'
      : date > now
        ? 'لا يمكن أن يكون التاريخ في المستقبل.'
        : info && date < info.box.placedAt
          ? `وُضعت السقاطة في ${formatDay(info.box.placedAt)}، فاختر تاريخًا بعد ذلك.`
          : null,
  }
  const twin = liveCollections(data).find((c) => c.boxId === boxId && c.date === date && c.id !== existing?.id)
  const preview = photo === undefined ? storedPhoto : photo

  async function pickPhoto(file: File | undefined) {
    if (!file) return
    setReading(true)
    try {
      setPhoto(await compressPhoto(file))
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّرت قراءة الصورة.', 'error')
    }
    setReading(false)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    if (value === null || errors.amount || errors.date) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid]')?.focus())
      return
    }
    setBusy(true)
    const result = await act(
      (ctx) => saveCollection(ctx, { boxId, date, amount: value, collectorId, notes: notes.trim(), photo }, existing),
      existing ? 'حُفظت التعديلات' : undefined,
    )
    setBusy(false)
    if (!result) return
    if (existing) navigate(`/boxes/${boxId}`, { replace: true })
    else {
      setSavedId(result.id)
      if (result.closedVisits > 0) toast('سُجّل التفريغ، وأُغلقت الزيارة المجدولة')
    }
  }

  if (!info)
    return (
      <>
        <PageHead title="تسجيل تفريغ" />
        <p className="lead">اختر السقاطة التي فُرّغت</p>
        <BoxPicker
          boxes={boxes.filter((b) => b.level !== 'inactive')}
          onPick={(picked) => {
            setBoxId(picked)
            requestAnimationFrame(() => amountInput.current?.focus())
          }}
        />
      </>
    )

  return (
    <>
      <PageHead title={existing ? 'تعديل التفريغ' : 'تسجيل تفريغ'} />
      <form className="form" onSubmit={submit} noValidate>
        <div className="picked">
          <BoxGauge info={info} />
          <span className="row-main">
            <strong>{info.box.shopName}</strong>
            <span>
              رقم {info.box.number}، {info.last ? 'آخر تفريغ' : 'وُضعت'} {agoText(info.days)}
            </span>
          </span>
          {!existing && (
            <button type="button" className="btn small" onClick={() => setBoxId('')}>
              تغيير
            </button>
          )}
        </div>
        {info.box.notes && <p className="note">{info.box.notes}</p>}

        <Field
          label={`المبلغ (${data.settings.currency})`}
          error={tried ? errors.amount : null}
          hint="اكتب 0 إن كانت السقاطة فارغة."
        >
          {(attrs) => (
            <input
              {...attrs}
              ref={amountInput}
              className="amount-input"
              inputMode="decimal"
              autoComplete="off"
              autoFocus={!existing}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          )}
        </Field>

        <div className="form-row">
          <Field label="تاريخ التفريغ" error={errors.date}>
            {(attrs) => <input {...attrs} type="date" max={now} value={date} onChange={(e) => setDate(e.target.value)} />}
          </Field>
          <Field label="من جمع المبلغ">
            {(attrs) => <MemberSelect attrs={attrs} value={collectorId} onChange={setCollectorId} />}
          </Field>
        </div>

        {twin && (
          <p className="note warn">
            سُجّل تفريغ لهذه السقاطة في اليوم نفسه بمبلغ {formatMoney(twin.amount, data.settings.currency)}. تأكد أنك لا
            تسجّله مرتين.
          </p>
        )}

        <Field label="صورة أو إيصال" optional>
          {(attrs) => (
            <div className="photo-field">
              {preview && <img src={preview} alt="الصورة المرفقة" />}
              <label className="btn">
                <Camera size={18} aria-hidden="true" />
                {reading ? 'جارٍ تجهيز الصورة…' : preview ? 'تغيير الصورة' : 'إضافة صورة'}
                <input
                  {...attrs}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={reading}
                  onChange={(e) => {
                    void pickPhoto(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
              {preview && (
                <button type="button" className="btn" onClick={() => setPhoto(photoId ? null : undefined)}>
                  إزالة
                </button>
              )}
            </div>
          )}
        </Field>
        <Field label="ملاحظات" optional>
          {(attrs) => <textarea {...attrs} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}
        </Field>

        <div className="actions sticky">
          <button className="btn primary" disabled={busy || reading}>
            {existing ? 'حفظ التعديلات' : 'حفظ التفريغ'}
          </button>
          <button type="button" className="btn" onClick={() => navigate(-1)}>
            رجوع
          </button>
        </div>
        {existing && (
          <div className="actions">
            {isAdmin(user) && existing.handedOverAt && (
              <button
                type="button"
                className="btn"
                onClick={() => void act((ctx) => setHandedOver(ctx, [existing], false), 'أُلغي تسجيل الاستلام')}
              >
                لم يصل المبلغ إلى الصندوق بعد
              </button>
            )}
            <button type="button" className="btn" onClick={() => setRemoving(true)}>
              حذف العملية
            </button>
          </div>
        )}
      </form>

      {removing && existing && (
        <ConfirmDialog
          title="حذف عملية التفريغ"
          confirm="حذف العملية"
          danger
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            if (await act((ctx) => setCollectionDeleted(ctx, existing, true), 'حُذفت العملية'))
              navigate(`/boxes/${existing.boxId}`, { replace: true })
          }}
        >
          <p>
            يُحذف تفريغ يوم {formatDay(existing.date)} بمبلغ {formatMoney(existing.amount, data.settings.currency)} من
            المجاميع. يمكن للمدير استرجاعه من سجل التعديلات.
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}
