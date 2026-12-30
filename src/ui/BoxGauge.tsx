import { daysText } from '../domain/dates'
import type { BoxInfo, Level } from '../domain/stats'

export const LEVEL_LABEL: Record<Level, string> = {
  due: 'حان موعدها',
  soon: 'اقترب موعدها',
  fresh: 'حديثة',
  inactive: 'خارج المتابعة',
}

/**
 * رسم للسقاطة يمتلئ مع مرور الأيام منذ آخر تفريغ،
 * فإذا امتلأ فقد حان موعدها.
 */
export function BoxGauge({ info, size = 52 }: { info: BoxInfo; size?: number }) {
  const ratio = info.level === 'inactive' ? 0 : Math.min(1, Math.max(0, info.days / info.alertDays))
  const inner = 38
  const height = Math.max(ratio > 0 ? 3 : 0, ratio * inner)
  const id = `gauge-${info.box.id}-${size}`
  return (
    <svg
      className={`gauge level-${info.level}`}
      width={size}
      height={size}
      viewBox="0 0 52 52"
      role="img"
      aria-label={`${LEVEL_LABEL[info.level]}: ${daysText(info.days)} منذ آخر تفريغ`}
    >
      <clipPath id={id}>
        <rect x="7" y="7" width="38" height="38" rx="7" />
      </clipPath>
      <rect className="gauge-back" x="7" y="7" width="38" height="38" rx="7" />
      <rect className="gauge-fill" x="7" y={45 - height} width="38" height={height} clipPath={`url(#${id})`} />
      <rect className="gauge-edge" x="6" y="6" width="40" height="40" rx="8" fill="none" strokeWidth="2" />
      <rect className="gauge-slot" x="18" y="12" width="16" height="4" rx="2" />
      {info.level !== 'inactive' && (
        <text x="26" y="35" textAnchor="middle" className="gauge-days">
          {info.days}
        </text>
      )}
    </svg>
  )
}

export function LevelChip({ level }: { level: Level }) {
  return <span className={`chip level-${level}`}>{LEVEL_LABEL[level]}</span>
}
