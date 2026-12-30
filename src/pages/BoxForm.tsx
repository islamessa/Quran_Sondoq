import { LocateFixed } from 'lucide-react'
import { lazy, Suspense, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { nextNumber, numberTaken, saveBox } from '../data/actions'
import { useStore } from '../data/store'
import { countryByCode, COUNTRIES } from '../domain/countries'
import { parseLocation, type Point } from '../domain/location'
import { latinDigits } from '../domain/numbers'
import { isAdmin } from '../domain/permissions'
import { toInternational } from '../domain/phone'
import { STATUS_LABEL, type BoxStatus } from '../domain/types'
import { Empty, Field, MemberSelect, PageHead, useAction } from '../ui/kit'

const LocationMap = lazy(() => import('../ui/Map').then((m) => ({ default: m.LocationMap })))

export function BoxForm() {
  const { id } = useParams()
  const { data, user, now } = useStore()
  const navigate = useNavigate()
  const act = useAction()
  const existing = data.boxes.find((b) => b.id === id && !b.deletedAt)

  const [form, setForm] = useState(() => ({
    number: String(existing?.number ?? nextNumber(data)),
    shopName: existing?.shopName ?? '',
    ownerName: existing?.ownerName ?? '',
    phone: existing?.phone ?? '',
    address: existing?.address ?? '',
    placedAt: existing?.placedAt ?? now,
    responsibleId: existing?.responsibleId ?? '',
    status: existing?.status ?? ('active' as BoxStatus),
    alertDays: existing?.alertDays ? String(existing.alertDays) : '',
    notes: existing?.notes ?? '',
  }))
  const [point, setPoint] = useState<Point | null>(
    existing && existing.lat !== null && existing.lng !== null ? { lat: existing.lat, lng: existing.lng } : null,
  )
  const [pasted, setPasted] = useState('')
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!isAdmin(user))
    return (
      <>
        <PageHead title="بطاقة السقاطة" />
        <Empty title="إضافة السقاطات وتعديلها متاح للمدير فقط" />
      </>
    )
  if (id && !existing)
    return (
      <>
        <PageHead title="تعديل السقاطة" />
        <Empty title="لم نجد هذه السقاطة" />
      </>
    )

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))

  const number = Number(latinDigits(form.number).trim())
  const alertDays = form.alertDays.trim() === '' ? null : Number(latinDigits(form.alertDays).trim())
  const errors = {
    number: !Number.isInteger(number) || number < 1
      ? 'اكتب رقمًا صحيحًا.'
      : numberTaken(data, number, existing?.id)
        ? `الرقم ${number} مستعمل لسقاطة أخرى.`
        : null,
    shopName: form.shopName.trim() ? null : 'اكتب اسم المحل.',
    phone:
      form.phone.trim() && !toInternational(form.phone, data.settings.countryCode) ? 'رقم الهاتف غير مكتمل.' : null,
    placedAt: !form.placedAt ? 'اختر التاريخ.' : form.placedAt > now ? 'لا يمكن أن يكون التاريخ في المستقبل.' : null,
    alertDays: alertDays !== null && (!Number.isInteger(alertDays) || alertDays < 1) ? 'اكتب عدد أيام صحيحًا.' : null,
  }
  const show = (key: keyof typeof errors) => (tried ? errors[key] : null)

  function locate() {
    setLocationError(null)
    if (!('geolocation' in navigator)) {
      setLocationError('جهازك لا يدعم تحديد الموقع. انقر على الخريطة بدلًا من ذلك.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        setPoint({ lat: Number(coords.latitude.toFixed(6)), lng: Number(coords.longitude.toFixed(6)) })
      },
      (error) => {
        setLocating(false)
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? 'لم يُسمح للموقع بمعرفة مكانك. اسمح بذلك من المتصفح، أو انقر على الخريطة.'
            : 'تعذّر تحديد مكانك الآن. انقر على الخريطة بدلًا من ذلك.',
        )
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }

  function paste(text: string) {
    setPasted(text)
    setLocationError(null)
    if (!text.trim()) return
    const found = parseLocation(text)
    if (found) setPoint(found)
    else setLocationError('لم نجد إحداثيات في هذا النص. الروابط المختصرة لا تعمل، فانسخ الإحداثيات نفسها.')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    if (Object.values(errors).some(Boolean)) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid]')?.focus())
      return
    }
    setBusy(true)
    const result = await act(
      (ctx) =>
        saveBox(
          ctx,
          {
            number,
            shopName: form.shopName.trim(),
            ownerName: form.ownerName.trim(),
            phone: latinDigits(form.phone).trim(),
            address: form.address.trim(),
            lat: point?.lat ?? null,
            lng: point?.lng ?? null,
            placedAt: form.placedAt,
            responsibleId: form.responsibleId || null,
            status: form.status,
            alertDays,
            notes: form.notes.trim(),
          },
          existing,
        ),
      existing ? 'حُفظت التعديلات' : 'أُضيفت السقاطة',
    )
    setBusy(false)
    if (result) navigate(`/boxes/${result.id}`, { replace: true })
  }

  const located = data.boxes.find((b) => !b.deletedAt && b.lat !== null && b.lng !== null)
  const center = located
    ? { lat: located.lat!, lng: located.lng! }
    : (countryByCode(data.settings.countryCode) ?? COUNTRIES[0]!).center

  return (
    <>
      <PageHead title={existing ? `تعديل سقاطة ${existing.shopName}` : 'سقاطة جديدة'} />
      <form className="form" onSubmit={submit} noValidate>
        <div className="form-row">
          <Field label="رقم السقاطة" error={show('number')}>
            {(attrs) => <input {...attrs} inputMode="numeric" value={form.number} onChange={(e) => set('number', e.target.value)} />}
          </Field>
          <Field label="تاريخ وضع السقاطة" error={show('placedAt')}>
            {(attrs) => <input {...attrs} type="date" max={now} value={form.placedAt} onChange={(e) => set('placedAt', e.target.value)} />}
          </Field>
        </div>
        <Field label="اسم المحل" error={show('shopName')}>
          {(attrs) => <input {...attrs} value={form.shopName} onChange={(e) => set('shopName', e.target.value)} />}
        </Field>
        <div className="form-row">
          <Field label="اسم صاحب المحل" optional>
            {(attrs) => <input {...attrs} value={form.ownerName} onChange={(e) => set('ownerName', e.target.value)} />}
          </Field>
          <Field label="رقم الهاتف" optional error={show('phone')}>
            {(attrs) => (
              <input {...attrs} type="tel" inputMode="tel" dir="ltr" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            )}
          </Field>
        </div>
        <Field label="المسؤول عن متابعتها">
          {(attrs) => <MemberSelect attrs={attrs} value={form.responsibleId} onChange={(v) => set('responsibleId', v)} empty="غير محدد" />}
        </Field>

        <fieldset>
          <legend>موقع المحل</legend>
          <Field label="العنوان" optional>
            {(attrs) => <input {...attrs} value={form.address} onChange={(e) => set('address', e.target.value)} />}
          </Field>
          <div className="actions">
            <button type="button" className="btn" onClick={locate} disabled={locating}>
              <LocateFixed size={18} aria-hidden="true" /> {locating ? 'جارٍ تحديد المكان…' : 'موقعي الحالي'}
            </button>
            {point && (
              <button type="button" className="btn" onClick={() => setPoint(null)}>
                إزالة الموقع
              </button>
            )}
          </div>
          <p className="hint">إن كنت في المحل فاضغط «موقعي الحالي»، وإلا فانقر على مكانه في الخريطة.</p>
          <Suspense fallback={<div className="map" />}>
            <LocationMap value={point} center={center} onPick={setPoint} />
          </Suspense>
          <Field label="أو الصق الإحداثيات" optional error={locationError}>
            {(attrs) => <input {...attrs} dir="ltr" placeholder="31.904, 35.204" value={pasted} onChange={(e) => paste(e.target.value)} />}
          </Field>
        </fieldset>

        <div className="form-row">
          {existing && (
            <Field label="حالة السقاطة" hint="السقاطات غير النشطة لا تظهر في المواعيد.">
              {(attrs) => (
                <select {...attrs} value={form.status} onChange={(e) => set('status', e.target.value as BoxStatus)}>
                  {Object.entries(STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
          <Field
            label="مدة التنبيه بالأيام"
            optional
            error={show('alertDays')}
            hint={`اتركها فارغة لاستعمال المدة العامة، وهي ${data.settings.alertDays}.`}
          >
            {(attrs) => <input {...attrs} inputMode="numeric" value={form.alertDays} onChange={(e) => set('alertDays', e.target.value)} />}
          </Field>
        </div>
        <Field label="ملاحظات خاصة" optional>
          {(attrs) => <textarea {...attrs} rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} />}
        </Field>

        <div className="actions sticky">
          <button className="btn primary" disabled={busy}>
            {existing ? 'حفظ التعديلات' : 'إضافة السقاطة'}
          </button>
          <button type="button" className="btn" onClick={() => navigate(-1)}>
            رجوع
          </button>
        </div>
      </form>
    </>
  )
}
