import { CalendarClock, MessageCircle, Navigation } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../data/store'
import { agoText, daysText, formatDay, formatLongDay } from '../domain/dates'
import { directionsLink } from '../domain/location'
import { boxesText } from '../domain/numbers'
import { byUrgency, type BoxInfo } from '../domain/stats'
import type { Visit } from '../domain/types'
import { BoxGauge } from '../ui/BoxGauge'
import { Empty, MemberSelect, PageHead, Segments } from '../ui/kit'
import { VisitDialog } from '../ui/VisitDialog'
import { WhatsAppDialog } from '../ui/WhatsAppDialog'

type Tab = 'due' | 'visits'

export function FollowUp() {
  const { boxes, data, now, memberName } = useStore()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'visits' ? 'visits' : 'due'
  const [member, setMember] = useState('')
  const [message, setMessage] = useState<BoxInfo | null>(null)
  const [planning, setPlanning] = useState<{ info: BoxInfo; visit?: Visit } | null>(null)

  const mine = boxes.filter((b) => !member || b.box.responsibleId === member)
  const due = mine.filter((b) => b.level === 'due').sort(byUrgency)
  const soon = mine.filter((b) => b.level === 'soon').sort(byUrgency)

  const visits = data.visits
    .filter((v) => v.status === 'planned' && (!member || v.assigneeId === member))
    .flatMap((visit) => {
      const info = boxes.find((b) => b.box.id === visit.boxId)
      return info ? [{ visit, info }] : []
    })
    .sort((a, b) => a.visit.date.localeCompare(b.visit.date) || a.info.box.number - b.info.box.number)
  const days = [...new Set(visits.map((v) => v.visit.date))]

  const tools = (info: BoxInfo, visit?: Visit) => (
    <div className="task-tools">
      <Link className="btn small primary" to={`/collect?box=${info.box.id}`}>
        تفريغ
      </Link>
      <button type="button" className="btn small" onClick={() => setMessage(info)}>
        <MessageCircle size={16} aria-hidden="true" /> واتساب
      </button>
      <button type="button" className="btn small" onClick={() => setPlanning({ info, visit: visit ?? info.nextVisit ?? undefined })}>
        <CalendarClock size={16} aria-hidden="true" /> {visit || info.nextVisit ? 'تغيير الموعد' : 'جدولة'}
      </button>
      {info.box.lat !== null && info.box.lng !== null && (
        <a className="btn small" href={directionsLink({ lat: info.box.lat, lng: info.box.lng })} target="_blank" rel="noreferrer">
          <Navigation size={16} aria-hidden="true" /> الاتجاهات
        </a>
      )}
    </div>
  )

  const taskList = (items: BoxInfo[]) => (
    <ul className="tasks">
      {items.map((info) => (
        <li key={info.box.id} className="task">
          <BoxGauge info={info} />
          <Link className="row-main" to={`/boxes/${info.box.id}`}>
            <strong>{info.box.shopName}</strong>
            <span>
              {info.last ? 'آخر تفريغ' : 'وُضعت'} {agoText(info.days)}، {memberName(info.box.responsibleId)}
            </span>
            {info.nextVisit && <span className="planned">زيارة مجدولة يوم {formatDay(info.nextVisit.date)}</span>}
          </Link>
          {tools(info)}
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <PageHead title="المتابعة" />
      <div className="filters">
        <Segments
          label="العرض"
          value={tab}
          options={[
            { value: 'due', label: `المواعيد (${due.length + soon.length})` },
            { value: 'visits', label: `الزيارات (${visits.length})` },
          ]}
          onChange={(t) => setParams(t === 'due' ? {} : { tab: t }, { replace: true })}
        />
        <MemberSelect attrs={{ id: 'follow-member', ...{ 'aria-label': 'المسؤول' } }} value={member} onChange={setMember} empty="كل المسؤولين" />
      </div>

      {tab === 'due' ? (
        due.length + soon.length === 0 ? (
          <Empty title="لا توجد سقاطات حان موعدها">
            <p>تظهر هنا السقاطات التي مرّ عليها {daysText(data.settings.alertDays)} دون تفريغ.</p>
          </Empty>
        ) : (
          <>
            {due.length > 0 && (
              <section>
                <h2 className="group-head">حان موعد تفريغ {boxesText(due.length)}</h2>
                {taskList(due)}
              </section>
            )}
            {soon.length > 0 && (
              <section>
                <h2 className="group-head">اقترب موعدها</h2>
                {taskList(soon)}
              </section>
            )}
          </>
        )
      ) : visits.length === 0 ? (
        <Empty title="لا توجد زيارات مجدولة">
          <p>اضغط «جدولة» بجانب أي سقاطة في «المواعيد» لتحديد يوم زيارتها.</p>
        </Empty>
      ) : (
        days.map((day) => (
          <section key={day}>
            <h2 className="group-head">
              {day === now ? 'اليوم' : formatLongDay(day, data.settings.countryCode)}
              {day < now && <span className="chip level-due">فات موعدها</span>}
            </h2>
            <ul className="tasks">
              {visits
                .filter((v) => v.visit.date === day)
                .map(({ visit, info }) => (
                  <li key={visit.id} className="task">
                    <BoxGauge info={info} />
                    <Link className="row-main" to={`/boxes/${info.box.id}`}>
                      <strong>{info.box.shopName}</strong>
                      <span>
                        {memberName(visit.assigneeId)}
                        {info.box.address && `، ${info.box.address}`}
                      </span>
                      {visit.notes && <span className="planned">{visit.notes}</span>}
                    </Link>
                    {tools(info, visit)}
                  </li>
                ))}
            </ul>
          </section>
        ))
      )}

      {message && <WhatsAppDialog info={message} kind="reminder" onClose={() => setMessage(null)} />}
      {planning && <VisitDialog {...planning} onClose={() => setPlanning(null)} />}
    </>
  )
}
