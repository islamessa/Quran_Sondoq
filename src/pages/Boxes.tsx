import { List, Map as MapIcon, Plus, Search } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../data/store'
import { agoText } from '../domain/dates'
import { boxesText, formatMoney, latinDigits } from '../domain/numbers'
import { isAdmin } from '../domain/permissions'
import type { BoxInfo, Level } from '../domain/stats'
import { STATUS_LABEL } from '../domain/types'
import { BoxGauge, LevelChip } from '../ui/BoxGauge'
import { Empty, MemberSelect, PageHead } from '../ui/kit'

const BoxesMap = lazy(() => import('../ui/Map').then((m) => ({ default: m.BoxesMap })))

/** يوحّد أشكال الحروف حتى يجد البحث «أحمد» عند كتابة «احمد» */
const normalize = (text: string) =>
  latinDigits(text)
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .trim()

export function matches({ box }: BoxInfo, query: string): boolean {
  const q = normalize(query)
  if (!q) return true
  if (/^\d{1,4}$/.test(q)) return String(box.number).startsWith(q)
  return [box.shopName, box.ownerName, box.address, box.phone].some((t) => normalize(t).includes(q))
}

type Filter = 'all' | Level

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'due', label: 'حان موعدها' },
  { value: 'soon', label: 'اقترب موعدها' },
  { value: 'fresh', label: 'حديثة' },
  { value: 'inactive', label: 'خارج المتابعة' },
]

export function Boxes() {
  const { boxes, data, user, memberName } = useStore()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [member, setMember] = useState('')
  const filter = (params.get('show') as Filter | null) ?? 'all'
  const asMap = params.get('view') === 'map'

  const set = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === null) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )

  const scoped = boxes.filter((b) => matches(b, query) && (!member || b.box.responsibleId === member))
  const shown = scoped.filter((b) => filter === 'all' || b.level === filter)
  const located = shown.filter((b) => b.box.lat !== null)

  return (
    <>
      <PageHead title="السقاطات">
        {isAdmin(user) && (
          <Link className="btn" to="/boxes/new">
            <Plus size={18} aria-hidden="true" /> سقاطة جديدة
          </Link>
        )}
      </PageHead>

      <div className="filters">
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label="بحث عن سقاطة"
            placeholder="ابحث بالرقم أو المحل أو صاحبه"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <MemberSelect attrs={{ id: 'member-filter', ...{ 'aria-label': 'المسؤول' } }} value={member} onChange={setMember} empty="كل المسؤولين" />
        <button type="button" className="btn" onClick={() => set('view', asMap ? null : 'map')}>
          {asMap ? <List size={18} aria-hidden="true" /> : <MapIcon size={18} aria-hidden="true" />}
          {asMap ? 'قائمة' : 'خريطة'}
        </button>
      </div>

      <div className="pills" role="group" aria-label="الحالة">
        {FILTERS.map((f) => {
          const n = f.value === 'all' ? scoped.length : scoped.filter((b) => b.level === f.value).length
          if (f.value !== 'all' && f.value !== filter && n === 0) return null
          return (
            <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => set('show', f.value === 'all' ? null : f.value)}>
              {f.label} <span>{n}</span>
            </button>
          )
        })}
      </div>

      {shown.length === 0 ? (
        <Empty title={boxes.length ? 'لا توجد سقاطات بهذه المواصفات' : 'لا توجد سقاطات بعد'}>
          {boxes.length > 0 && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setQuery('')
                setMember('')
                set('show', null)
              }}
            >
              عرض الكل
            </button>
          )}
        </Empty>
      ) : asMap ? (
        located.length === 0 ? (
          <Empty title="لم يُحدَّد موقع لأي من هذه السقاطات" />
        ) : (
          <>
            <Suspense fallback={<div className="map tall" />}>
              <BoxesMap boxes={located} />
            </Suspense>
            {located.length < shown.length && (
              <p className="hint">لم يُحدَّد موقع {boxesText(shown.length - located.length)}، لذلك لا تظهر هنا.</p>
            )}
          </>
        )
      ) : (
        <ul className="cards">
          {shown.map((info) => (
            <li key={info.box.id}>
              <Link className="card" to={`/boxes/${info.box.id}`}>
                <BoxGauge info={info} />
                <span className="card-main">
                  <strong>{info.box.shopName}</strong>
                  <span>
                    رقم {info.box.number}
                    {info.box.ownerName && `، ${info.box.ownerName}`}
                  </span>
                  <span>
                    {info.last ? `آخر تفريغ ${agoText(info.days)}` : `وُضعت ${agoText(info.days)}، ولم تُفرَّغ بعد`}
                  </span>
                </span>
                <span className="card-side">
                  {info.level === 'inactive' ? (
                    <span className="chip level-inactive">{STATUS_LABEL[info.box.status]}</span>
                  ) : (
                    <LevelChip level={info.level} />
                  )}
                  <strong className="amount">{formatMoney(info.total, data.settings.currency)}</strong>
                  <span>{memberName(info.box.responsibleId)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
