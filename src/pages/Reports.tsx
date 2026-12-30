import { FileSpreadsheet, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../data/store'
import { formatDay } from '../domain/dates'
import { collectionsText, formatMoney, sum } from '../domain/numbers'
import { byNewest, liveCollections, periodRange, totalsBy, type Period } from '../domain/stats'
import { download } from '../export/download'
import { Empty, Field, MemberSelect, PageHead, Panel, useToast } from '../ui/kit'

const PERIODS: { value: Period; label: string }[] = [
  { value: 'month', label: 'هذا الشهر' },
  { value: 'lastMonth', label: 'الشهر الماضي' },
  { value: 'year', label: 'هذه السنة' },
  { value: 'all', label: 'منذ البداية' },
  { value: 'custom', label: 'فترة أخرى' },
]

const PAGE = 50

export function Reports() {
  const { data, boxes, now, memberName } = useStore()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const { currency, orgName } = data.settings

  const period = PERIODS.find((p) => p.value === params.get('period'))?.value ?? 'year'
  const boxId = params.get('box') ?? ''
  const memberId = params.get('member') ?? ''
  const { from, to } =
    period === 'custom' ? { from: params.get('from') ?? '', to: params.get('to') ?? '' } : periodRange(period, now)

  const set = (changes: Record<string, string>) => {
    setLimit(PAGE)
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  const items = liveCollections(data)
    .filter(
      (c) =>
        (!from || c.date >= from) &&
        (!to || c.date <= to) &&
        (!boxId || c.boxId === boxId) &&
        (!memberId || c.collectorId === memberId),
    )
    .sort(byNewest)
  const total = sum(items.map((c) => c.amount))
  const pending = sum(items.filter((c) => !c.handedOverAt).map((c) => c.amount))
  const byBox = totalsBy(items, (c) => c.boxId)
  const byMember = totalsBy(items, (c) => c.collectorId)
  const boxOf = (id: string) => data.boxes.find((b) => b.id === id)

  const range =
    from && to ? `من ${formatDay(from)} إلى ${formatDay(to)}` : from ? `منذ ${formatDay(from)}` : to ? `حتى ${formatDay(to)}` : 'منذ البداية'
  const scope = [
    range,
    boxId && `سقاطة ${boxOf(boxId)?.shopName ?? ''}`,
    memberId && `جمعها ${memberName(memberId)}`,
  ].filter(Boolean)
  const periodText = scope.join('، ')

  async function exportExcel() {
    setBusy(true)
    try {
      const { reportBlob } = await import('../export/excel')
      download(await reportBlob({ data, boxes, collections: items, byBox, byMember, periodText }), `تقرير-السقاطات-${now}.xlsx`)
      toast('نُزّل ملف Excel')
    } catch {
      toast('تعذّر إنشاء ملف Excel. حاول مرة أخرى.', 'error')
    }
    setBusy(false)
  }

  // تُطبع كل الصفوف حتى لو كانت الشاشة تعرض أول 50 منها
  const [printing, setPrinting] = useState(false)
  useEffect(() => {
    if (!printing) return
    const title = document.title
    // بعض متصفحات الهاتف تعود من print() قبل اكتمال الطباعة، فننتظر الحدث
    const done = () => {
      document.title = title
      setPrinting(false)
    }
    window.addEventListener('afterprint', done, { once: true })
    document.title = `تقرير-السقاطات-${now}`
    window.print()
    return () => window.removeEventListener('afterprint', done)
  }, [printing, now])

  const rows = printing ? items : items.slice(0, limit)

  return (
    <div className="report">
      <PageHead title="التقارير">
        <button type="button" className="btn" onClick={exportExcel} disabled={busy || items.length === 0}>
          <FileSpreadsheet size={18} aria-hidden="true" /> {busy ? 'جارٍ التجهيز…' : 'Excel'}
        </button>
        <button type="button" className="btn" onClick={() => setPrinting(true)} disabled={items.length === 0}>
          <Printer size={18} aria-hidden="true" /> PDF أو طباعة
        </button>
      </PageHead>

      <div className="report-filters">
        <Field label="الفترة">
          {(attrs) => (
            <select {...attrs} value={period} onChange={(e) => set({ period: e.target.value })}>
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        {period === 'custom' && (
          <>
            <Field label="من">
              {(attrs) => <input {...attrs} type="date" max={to || undefined} value={from} onChange={(e) => set({ from: e.target.value })} />}
            </Field>
            <Field label="إلى">
              {(attrs) => <input {...attrs} type="date" min={from || undefined} value={to} onChange={(e) => set({ to: e.target.value })} />}
            </Field>
          </>
        )}
        <Field label="السقاطة">
          {(attrs) => (
            <select {...attrs} value={boxId} onChange={(e) => set({ box: e.target.value })}>
              <option value="">كل السقاطات</option>
              {boxes.map(({ box }) => (
                <option key={box.id} value={box.id}>
                  {box.number}، {box.shopName}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="من جمع المبلغ">
          {(attrs) => <MemberSelect attrs={attrs} value={memberId} onChange={(v) => set({ member: v })} empty="الجميع" />}
        </Field>
      </div>

      <header className="print-head">
        <h1>{orgName}، تقرير السقاطات</h1>
        <p>{periodText}</p>
        <p>صدر في {formatDay(now)}</p>
      </header>

      {items.length === 0 ? (
        <Empty title="لا توجد عمليات في هذه الفترة">
          <p>اختر فترة أطول أو سقاطة أخرى.</p>
        </Empty>
      ) : (
        <>
          <dl className="stats">
            <div>
              <dt>المجموع</dt>
              <dd>{formatMoney(total, currency)}</dd>
            </div>
            <div>
              <dt>عدد العمليات</dt>
              <dd>{collectionsText(items.length)}</dd>
            </div>
            <div>
              <dt>متوسط التفريغ</dt>
              <dd>{formatMoney(Math.round(total / items.length), currency)}</dd>
            </div>
            <div>
              <dt>لم يصل الصندوق</dt>
              <dd>{formatMoney(pending, currency)}</dd>
            </div>
          </dl>

          <div className="grid-2">
            {[
              { title: 'حسب المحل', groups: byBox, name: (id: string) => boxOf(id)?.shopName ?? 'غير معروف', skip: Boolean(boxId) },
              { title: 'حسب من جمع المبلغ', groups: byMember, name: memberName, skip: Boolean(memberId) },
            ]
              .filter((t) => !t.skip)
              .map((t) => (
                <Panel key={t.title} title={t.title}>
                  <table>
                    <thead>
                      <tr>
                        <th>الاسم</th>
                        <th>العمليات</th>
                        <th>المجموع</th>
                      </tr>
                    </thead>
                    <tbody>
                      {t.groups.map((g) => (
                        <tr key={g.id}>
                          <td>{t.name(g.id)}</td>
                          <td>{g.count}</td>
                          <td>{formatMoney(g.total, currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Panel>
              ))}
          </div>

          <Panel title="كل العمليات">
            <table className="ops">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>المحل</th>
                  <th className="wide-only">من جمع المبلغ</th>
                  <th className="wide-only">الصندوق</th>
                  <th>المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td>{formatDay(c.date)}</td>
                    <td>
                      <Link to={`/boxes/${c.boxId}`}>{boxOf(c.boxId)?.shopName ?? 'غير معروف'}</Link>
                    </td>
                    <td className="wide-only">{memberName(c.collectorId)}</td>
                    <td className="wide-only">{c.handedOverAt ? 'وصل' : 'لم يصل'}</td>
                    <td>{formatMoney(c.amount, currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>المجموع</td>
                  <td className="wide-only" />
                  <td className="wide-only" />
                  <td>{formatMoney(total, currency)}</td>
                </tr>
              </tfoot>
            </table>
            {rows.length < items.length && (
              <button type="button" className="btn wide no-print" onClick={() => setLimit((n) => n + PAGE)}>
                عرض المزيد ({items.length - rows.length})
              </button>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}
