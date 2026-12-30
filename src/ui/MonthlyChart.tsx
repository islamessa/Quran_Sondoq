import { useState } from 'react'
import { useStore } from '../data/store'
import { formatMonth } from '../domain/dates'
import { collectionsText, formatMoney, formatNumber } from '../domain/numbers'
import type { MonthTotal } from '../domain/stats'

/** أصغر رقم «مرتّب» يتسع للقيمة العليا */
export function niceMax(value: number): number {
  if (value <= 0) return 100
  const unit = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 3, 4, 5, 6, 8, 10].map((n) => n * unit).find((n) => n >= value)!
}

/** أعمدة شهرية، الأقدم يمينًا والأحدث يسارًا مع اتجاه القراءة */
export function MonthlyChart({ months }: { months: MonthTotal[] }) {
  const { data } = useStore()
  const { currency, countryCode } = data.settings
  const [active, setActive] = useState<string | null>(null)
  const max = niceMax(Math.max(...months.map((m) => m.total)))
  const shown = months.find((m) => m.month === active) ?? months[months.length - 1]!

  return (
    <figure className="chart">
      <figcaption className="chart-readout" aria-live="polite">
        <strong>{formatMoney(shown.total, currency)}</strong>
        <span>
          {formatMonth(shown.month, countryCode)}، {collectionsText(shown.count)}
        </span>
      </figcaption>
      <div className="chart-plot">
        <div className="chart-axis" aria-hidden="true">
          {[max, max / 2, 0].map((tick) => (
            <span key={tick}>{formatNumber(tick)}</span>
          ))}
        </div>
        <div className="chart-bars" onPointerLeave={() => setActive(null)}>
          {months.map((m) => (
            <button
              key={m.month}
              type="button"
              className={`chart-col${m === shown ? ' on' : ''}`}
              aria-label={`${formatMonth(m.month, countryCode)}: ${formatMoney(m.total, currency)}، ${collectionsText(m.count)}`}
              onPointerEnter={() => setActive(m.month)}
              onFocus={() => setActive(m.month)}
              onClick={() => setActive(m.month)}
            >
              <span className="chart-track">
                <span className="chart-bar" style={{ height: `${(m.total / max) * 100}%` }} />
              </span>
              <span className="chart-label">{Number(m.month.slice(5))}</span>
            </button>
          ))}
        </div>
      </div>
    </figure>
  )
}
