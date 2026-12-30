import { useState } from 'react'
import { Link } from 'react-router-dom'
import { boxName, setHandedOver } from '../data/actions'
import { useStore } from '../data/store'
import { agoText, daysBetween, monthOf, shiftMonth } from '../domain/dates'
import { boxesText, collectionsText, formatMoney, sum } from '../domain/numbers'
import { isAdmin } from '../domain/permissions'
import { byNewest, byUrgency, liveCollections, monthlyTotals, totalsBy, type GroupTotal } from '../domain/stats'
import { BoxGauge } from '../ui/BoxGauge'
import { ConfirmDialog, Empty, PageHead, Panel, useAction } from '../ui/kit'
import { MonthlyChart } from '../ui/MonthlyChart'

export function Home() {
  const { data, boxes, now, user, memberName } = useStore()
  const act = useAction()
  const [receiving, setReceiving] = useState<GroupTotal | null>(null)
  const { currency, orgName } = data.settings
  const money = (n: number) => formatMoney(n, currency)

  const collections = liveCollections(data)
  const total = (items: typeof collections) => sum(items.map((c) => c.amount))
  const month = monthOf(now)
  const thisMonth = total(collections.filter((c) => monthOf(c.date) === month))
  const lastMonth = total(collections.filter((c) => monthOf(c.date) === shiftMonth(month, -1)))
  const thisYear = total(collections.filter((c) => c.date.startsWith(now.slice(0, 4))))

  const active = boxes.filter((b) => b.level !== 'inactive')
  const due = active.filter((b) => b.level === 'due').sort(byUrgency)
  const soon = active.filter((b) => b.level === 'soon')
  const top = totalsBy(collections, (c) => c.boxId).slice(0, 5)
  const recent = [...collections].sort(byNewest).slice(0, 5)
  const pending = collections.filter((c) => !c.handedOverAt && c.amount > 0)
  const pendingBy = totalsBy(pending, (c) => c.collectorId)

  const shopOf = (id: string) => {
    const box = data.boxes.find((b) => b.id === id)
    return box ? box.shopName + (box.deletedAt ? ' (محذوفة)' : '') : 'سقاطة غير معروفة'
  }

  if (boxes.length === 0 && collections.length === 0)
    return (
      <>
        <PageHead title="الرئيسية" />
        <Empty title="لا توجد سقاطات بعد">
          <p>أضف أول سقاطة لتبدأ متابعة التفريغ والمواعيد.</p>
          {isAdmin(user) && (
            <Link className="btn primary" to="/boxes/new">
              إضافة سقاطة
            </Link>
          )}
        </Empty>
      </>
    )

  return (
    <>
      <PageHead title="الرئيسية" />

      <section className="hero" aria-label={`ملخص تبرعات ${orgName}`}>
        <div className="hero-main">
          <span>تبرعات هذا الشهر</span>
          <strong>{money(thisMonth)}</strong>
          <span className="hero-note">الشهر الماضي كاملًا: {money(lastMonth)}</span>
        </div>
        <dl className="hero-side">
          <div>
            <dt>هذه السنة</dt>
            <dd>{money(thisYear)}</dd>
          </div>
          <div>
            <dt>منذ البداية</dt>
            <dd>{money(total(collections))}</dd>
          </div>
          <div>
            <dt>قيد المتابعة</dt>
            <dd>{boxesText(active.length)}</dd>
          </div>
        </dl>
      </section>

      <div className="grid-2">
        <Panel
          title={due.length ? `حان موعد تفريغ ${boxesText(due.length)}` : 'مواعيد التفريغ'}
          more={{ to: '/follow', label: 'كل المواعيد' }}
        >
          {due.length === 0 ? (
            <Empty title="لا توجد سقاطات متأخرة">
              {soon.length > 0 && <p>اقترب موعد {boxesText(soon.length)}.</p>}
            </Empty>
          ) : (
            <ul className="rows">
              {due.slice(0, 4).map((info) => (
                <li key={info.box.id} className="row">
                  <BoxGauge info={info} />
                  <Link className="row-main" to={`/boxes/${info.box.id}`}>
                    <strong>{info.box.shopName}</strong>
                    <span>
                      {info.last ? 'آخر تفريغ' : 'وُضعت'} {agoText(info.days)}
                    </span>
                  </Link>
                  <Link className="btn small" to={`/collect?box=${info.box.id}`}>
                    تفريغ
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="التبرعات في آخر 12 شهرًا" more={{ to: '/reports', label: 'التقارير' }}>
          <MonthlyChart months={monthlyTotals(collections, now)} />
        </Panel>

        <Panel title="أعلى المحلات جمعًا">
          {top.length === 0 ? (
            <Empty title="لا توجد عمليات بعد" />
          ) : (
            <ol className="bars">
              {top.map((t) => (
                <li key={t.id}>
                  <Link to={`/boxes/${t.id}`}>{shopOf(t.id)}</Link>
                  <span className="bars-value">{money(t.total)}</span>
                  <span className="bars-track">
                    <span style={{ width: `${top[0]!.total ? (t.total / top[0]!.total) * 100 : 0}%` }} />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="مبالغ لم تصل إلى الصندوق">
          {pendingBy.length === 0 ? (
            <Empty title="وصلت كل المبالغ إلى الصندوق" />
          ) : (
            <ul className="rows">
              {pendingBy.map((p) => (
                <li key={p.id} className="row">
                  <span className="row-main">
                    <strong>{money(p.total)}</strong>
                    <span>
                      مع {memberName(p.id)}، {collectionsText(p.count)}
                    </span>
                  </span>
                  {isAdmin(user) && (
                    <button type="button" className="btn small" onClick={() => setReceiving(p)}>
                      تم الاستلام
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="آخر عمليات التفريغ" className="span-2">
          {recent.length === 0 ? (
            <Empty title="لا توجد عمليات بعد" />
          ) : (
            <ul className="rows">
              {recent.map((c) => (
                <li key={c.id} className="row">
                  <Link className="row-main" to={`/boxes/${c.boxId}`}>
                    <strong>{shopOf(c.boxId)}</strong>
                    <span>
                      {memberName(c.collectorId)}، {agoText(daysBetween(c.date, now))}
                    </span>
                  </Link>
                  <strong className="amount">{money(c.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {receiving && (
        <ConfirmDialog
          title="استلام المبلغ"
          confirm="تم الاستلام"
          onClose={() => setReceiving(null)}
          onConfirm={() =>
            act(
              (ctx) =>
                setHandedOver(
                  ctx,
                  pending.filter((c) => c.collectorId === receiving.id),
                  true,
                ),
              'سُجّل وصول المبلغ إلى الصندوق',
            )
          }
        >
          <p>
            هل وصل إلى الصندوق مبلغ <strong>{money(receiving.total)}</strong> من {memberName(receiving.id)}؟
          </p>
          <ul className="plain">
            {pending
              .filter((c) => c.collectorId === receiving.id)
              .map((c) => {
                const box = data.boxes.find((b) => b.id === c.boxId)
                return (
                  <li key={c.id}>
                    {box ? boxName(box) : 'سقاطة غير معروفة'}: {money(c.amount)}
                  </li>
                )
              })}
          </ul>
        </ConfirmDialog>
      )}
    </>
  )
}
