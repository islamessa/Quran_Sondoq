import { CalendarClock, MessageCircle, Navigation, Pencil, Phone, Trash2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { cancelVisit, deleteBox, setHandedOver } from '../data/actions'
import { useStore } from '../data/store'
import { agoText, formatDay, formatLongDay } from '../domain/dates'
import { directionsLink, wazeLink } from '../domain/location'
import { collectionsText, formatMoney } from '../domain/numbers'
import { canEditCollection, isAdmin } from '../domain/permissions'
import { byNewest, liveCollections } from '../domain/stats'
import { STATUS_LABEL } from '../domain/types'
import { BoxGauge, LevelChip } from '../ui/BoxGauge'
import { ConfirmDialog, Empty, PageHead, Panel, useAction } from '../ui/kit'
import { PhotoButton } from '../ui/PhotoButton'
import { VisitDialog } from '../ui/VisitDialog'
import { WhatsAppDialog } from '../ui/WhatsAppDialog'

const LocationMap = lazy(() => import('../ui/Map').then((m) => ({ default: m.LocationMap })))

export function BoxDetail() {
  const { id } = useParams()
  const { boxes, data, user, memberName } = useStore()
  const act = useAction()
  const navigate = useNavigate()
  const [open, setOpen] = useState<'whatsapp' | 'visit' | 'delete' | null>(null)

  const info = boxes.find((b) => b.box.id === id)
  if (!info) {
    const deleted = data.boxes.find((b) => b.id === id)
    return (
      <>
        <PageHead title="سقاطة غير موجودة" />
        <Empty title={deleted ? `حُذفت سقاطة ${deleted.shopName}` : 'لم نجد هذه السقاطة'}>
          {deleted && isAdmin(user) && <Link to="/settings/log">استرجاعها من سجل التعديلات</Link>}
          <Link className="btn" to="/boxes">
            كل السقاطات
          </Link>
        </Empty>
      </>
    )
  }

  const { box, last, nextVisit } = info
  const { currency, countryCode } = data.settings
  const admin = isAdmin(user)
  const history = liveCollections(data)
    .filter((c) => c.boxId === box.id)
    .sort(byNewest)
  const point = box.lat !== null && box.lng !== null ? { lat: box.lat, lng: box.lng } : null

  return (
    <>
      <PageHead title={box.shopName}>
        {admin && (
          <>
            <Link className="btn" to={`/boxes/${box.id}/edit`}>
              <Pencil size={18} aria-hidden="true" /> تعديل
            </Link>
            <button type="button" className="btn" onClick={() => setOpen('delete')}>
              <Trash2 size={18} aria-hidden="true" /> حذف
            </button>
          </>
        )}
      </PageHead>

      <section className="summary">
        <BoxGauge info={info} size={96} />
        <div className="summary-main">
          <div className="summary-tags">
            <span className="tag">رقم {box.number}</span>
            {info.level === 'inactive' ? (
              <span className="chip level-inactive">{STATUS_LABEL[box.status]}</span>
            ) : (
              <LevelChip level={info.level} />
            )}
          </div>
          <strong className="summary-total">{formatMoney(info.total, currency)}</strong>
          <span>مجموع ما جُمع منها في {collectionsText(info.count)}</span>
        </div>
        <Link className="btn primary" to={`/collect?box=${box.id}`}>
          تسجيل تفريغ
        </Link>
      </section>

      <div className="quick">
        <button type="button" className="btn" onClick={() => setOpen('whatsapp')}>
          <MessageCircle size={18} aria-hidden="true" /> واتساب
        </button>
        {box.phone && (
          <a className="btn" href={`tel:${box.phone.replace(/[^\d+]/g, '')}`}>
            <Phone size={18} aria-hidden="true" /> اتصال
          </a>
        )}
        <button type="button" className="btn" onClick={() => setOpen('visit')}>
          <CalendarClock size={18} aria-hidden="true" /> جدولة زيارة
        </button>
        {point && (
          <a className="btn" href={directionsLink(point)} target="_blank" rel="noreferrer">
            <Navigation size={18} aria-hidden="true" /> الاتجاهات
          </a>
        )}
      </div>

      {nextVisit && (
        <p className="note">
          <span>
            زيارة مجدولة {formatLongDay(nextVisit.date, countryCode)}
            {nextVisit.assigneeId && ` مع ${memberName(nextVisit.assigneeId)}`}
            {nextVisit.notes && ` (${nextVisit.notes})`}
          </span>
          <button type="button" className="link" onClick={() => void act((ctx) => cancelVisit(ctx, nextVisit), 'أُلغيت الزيارة')}>
            إلغاء الزيارة
          </button>
        </p>
      )}

      <div className="grid-2">
        <Panel title="بطاقة السقاطة">
          <dl className="facts">
            <div>
              <dt>صاحب المحل</dt>
              <dd>{box.ownerName || 'غير محدد'}</dd>
            </div>
            <div>
              <dt>رقم الهاتف</dt>
              <dd>{box.phone ? <bdi dir="ltr">{box.phone}</bdi> : 'غير محدد'}</dd>
            </div>
            <div>
              <dt>العنوان</dt>
              <dd>{box.address || 'غير محدد'}</dd>
            </div>
            <div>
              <dt>تاريخ وضع السقاطة</dt>
              <dd>{formatDay(box.placedAt)}</dd>
            </div>
            <div>
              <dt>آخر تفريغ</dt>
              <dd>{last ? `${formatDay(last.date)} (${agoText(info.days)})` : 'لم تُفرَّغ بعد'}</dd>
            </div>
            <div>
              <dt>آخر من أخذها</dt>
              <dd>{last ? memberName(last.collectorId) : 'لا أحد بعد'}</dd>
            </div>
            <div>
              <dt>المسؤول عن متابعتها</dt>
              <dd>{memberName(box.responsibleId)}</dd>
            </div>
            <div>
              <dt>الموعد القادم</dt>
              <dd>{info.level === 'inactive' ? 'خارج المتابعة' : formatDay(info.dueDate)}</dd>
            </div>
          </dl>
          {box.notes && <p className="note">{box.notes}</p>}
        </Panel>

        <Panel title="الموقع">
          {point ? (
            <>
              <Suspense fallback={<div className="map" />}>
                <LocationMap key={`${point.lat},${point.lng}`} value={point} center={point} />
              </Suspense>
              <a className="hint" href={wazeLink(point)} target="_blank" rel="noreferrer">
                فتح الموقع في Waze
              </a>
            </>
          ) : (
            <Empty title="لم يُحدَّد موقع المحل">
              {admin && (
                <Link className="btn" to={`/boxes/${box.id}/edit`}>
                  تحديد الموقع
                </Link>
              )}
            </Empty>
          )}
        </Panel>

        <Panel title="سجل التفريغ" more={{ to: `/reports?box=${box.id}&period=all`, label: 'تقرير وتصدير' }} className="span-2">
          {history.length === 0 ? (
            <Empty title="لم تُسجَّل أي عملية تفريغ بعد" />
          ) : (
            <ul className="history">
              {history.map((c) => (
                <li key={c.id}>
                  <div className="history-main">
                    <strong className="amount">{formatMoney(c.amount, currency)}</strong>
                    <span>
                      {formatDay(c.date)}، {memberName(c.collectorId)}
                    </span>
                    {c.notes && <span className="history-notes">{c.notes}</span>}
                  </div>
                  <span className={`chip ${c.handedOverAt ? 'level-fresh' : 'level-soon'}`}>
                    {c.handedOverAt ? 'وصل الصندوق' : 'مع الجامع'}
                  </span>
                  <div className="history-tools">
                    {c.photoId && <PhotoButton photoId={c.photoId} />}
                    {admin && !c.handedOverAt && c.amount > 0 && (
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => void act((ctx) => setHandedOver(ctx, [c], true), 'سُجّل وصول المبلغ إلى الصندوق')}
                      >
                        تم الاستلام
                      </button>
                    )}
                    {canEditCollection(user, c) && (
                      <Link className="btn small" to={`/collect/${c.id}`}>
                        تعديل
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {open === 'whatsapp' && <WhatsAppDialog info={info} kind="reminder" onClose={() => setOpen(null)} />}
      {open === 'visit' && <VisitDialog info={info} onClose={() => setOpen(null)} />}
      {open === 'delete' && (
        <ConfirmDialog
          title={`حذف سقاطة ${box.shopName}`}
          confirm="حذف السقاطة"
          danger
          onClose={() => setOpen(null)}
          onConfirm={async () => {
            if (await act((ctx) => deleteBox(ctx, box), 'حُذفت السقاطة')) navigate('/boxes', { replace: true })
          }}
        >
          <p>تختفي السقاطة من القوائم، وتبقى المبالغ التي جُمعت منها في المجاميع. يمكنك استرجاعها من سجل التعديلات.</p>
          <p>إن أخذتم السقاطة من المحل فالأفضل تغيير حالتها إلى «مسحوبة» من التعديل.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
