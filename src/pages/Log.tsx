import { useState } from 'react'
import { restoreBox, setCollectionDeleted } from '../data/actions'
import { useStore } from '../data/store'
import { formatDay, formatStamp } from '../domain/dates'
import { formatMoney } from '../domain/numbers'
import { isAdmin } from '../domain/permissions'
import { Empty, PageHead, Panel, useAction } from '../ui/kit'

const PAGE = 40

export function Log() {
  const { data, user, memberName } = useStore()
  const act = useAction()
  const [limit, setLimit] = useState(PAGE)
  if (!isAdmin(user))
    return (
      <>
        <PageHead title="سجل التعديلات" />
        <Empty title="السجل متاح للمدير فقط" />
      </>
    )

  const boxes = data.boxes.filter((b) => b.deletedAt)
  const collections = data.collections.filter((c) => c.deletedAt)
  const entries = [...data.audit].sort((a, b) => b.at.localeCompare(a.at))
  const shop = (id: string) => data.boxes.find((b) => b.id === id)?.shopName ?? 'سقاطة غير معروفة'

  return (
    <>
      <PageHead title="سجل التعديلات" />
      <div className="narrow">
        {boxes.length + collections.length > 0 && (
          <Panel title="المحذوفات">
            <ul className="rows">
              {boxes.map((b) => (
                <li key={b.id} className="row">
                  <span className="row-main">
                    <strong>سقاطة {b.shopName}</strong>
                    <span>حُذفت {formatStamp(b.deletedAt!)}</span>
                  </span>
                  <button type="button" className="btn small" onClick={() => void act((ctx) => restoreBox(ctx, b), 'استُرجعت السقاطة')}>
                    استرجاع
                  </button>
                </li>
              ))}
              {collections.map((c) => (
                <li key={c.id} className="row">
                  <span className="row-main">
                    <strong>
                      تفريغ {shop(c.boxId)}، {formatMoney(c.amount, data.settings.currency)}
                    </strong>
                    <span>
                      بتاريخ {formatDay(c.date)}، حُذف {formatStamp(c.deletedAt!)}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => void act((ctx) => setCollectionDeleted(ctx, c, false), 'استُرجعت العملية')}
                  >
                    استرجاع
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel title="آخر التعديلات">
          {entries.length === 0 ? (
            <Empty title="لا توجد تعديلات بعد">
              <p>يظهر هنا كل ما يضيفه الفريق أو يعدّله أو يحذفه.</p>
            </Empty>
          ) : (
            <ul className="rows">
              {entries.slice(0, limit).map((e) => (
                <li key={e.id} className="row">
                  <span className="row-main">
                    <strong>{e.summary}</strong>
                    <span>
                      {memberName(e.byId)}، {formatStamp(e.at)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {entries.length > limit && (
            <button type="button" className="btn wide" onClick={() => setLimit((n) => n + PAGE)}>
              عرض المزيد
            </button>
          )}
        </Panel>
      </div>
    </>
  )
}
