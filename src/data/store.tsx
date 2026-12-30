import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { describeBoxes, type BoxInfo } from '../domain/stats'
import { today } from '../domain/dates'
import type { Data, Day, Member } from '../domain/types'
import type { Backend, Backup, Op } from './backend'
import type { Ctx } from './actions'
import { demoTables } from './seed'

const USER_KEY = 'quran-sondoq:user'

interface Store {
  data: Data
  boxes: BoxInfo[]
  user: Member
  now: Day
  backend: Backend
  setUser(id: string): void
  /** ينفّذ فعلًا ويحفظ نتيجته، ويعيد ما يعيده الفعل */
  run<R extends Op[] | { ops: Op[] }>(action: (ctx: Ctx) => R): Promise<R>
  replaceAll(tables: Backup['tables']): Promise<void>
  memberName(id: string | null): string
}

const StoreContext = createContext<Store | null>(null)

export function useStore(): Store {
  const store = use(StoreContext)
  if (!store) throw new Error('useStore خارج StoreProvider')
  return store
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function StoreProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [now, setNow] = useState(today)
  const [userId, setUserId] = useState(() => localStorage.getItem(USER_KEY))
  const latest = useRef<Data | null>(null)

  const reload = useCallback(async () => {
    let next = await backend.load()
    if (!next) {
      await backend.replaceAll(demoTables(today()))
      next = await backend.load()
    }
    latest.current = next
    setData(next)
  }, [backend])

  useEffect(() => {
    reload().catch((e: unknown) => setFailure(errorText(e)))
    return backend.subscribe(() => void reload().catch((e: unknown) => setFailure(errorText(e))))
  }, [backend, reload])

  // يتغير «اليوم» إذا بقي التطبيق مفتوحًا بعد منتصف الليل
  useEffect(() => {
    const refresh = () => setNow(today())
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const user = useMemo(() => {
    const active = data?.members.filter((m) => m.active) ?? []
    return active.find((m) => m.id === userId) ?? active.find((m) => m.role === 'admin') ?? null
  }, [data, userId])

  const boxes = useMemo(() => (data ? describeBoxes(data, now) : []), [data, now])

  const store = useMemo<Store | null>(() => {
    if (!data || !user) return null
    return {
      data,
      boxes,
      user,
      now,
      backend,
      setUser(id) {
        localStorage.setItem(USER_KEY, id)
        setUserId(id)
      },
      async run(action) {
        const result = action({
          data: latest.current ?? data,
          user,
          at: new Date().toISOString(),
          newId: () => crypto.randomUUID(),
        })
        await backend.commit(Array.isArray(result) ? result : result.ops)
        await reload()
        return result
      },
      async replaceAll(tables) {
        await backend.replaceAll(tables)
        await reload()
      },
      memberName: (id) => data.members.find((m) => m.id === id)?.name ?? 'غير محدد',
    }
  }, [data, user, boxes, now, backend, reload])

  if (failure)
    return (
      <div className="boot">
        <h1>تعذّر فتح البيانات</h1>
        <p>{failure}</p>
        <p>إن كنت تستعمل نافذة خاصة (التصفح المتخفي) فجرّب نافذة عادية.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          إعادة المحاولة
        </button>
      </div>
    )
  if (!store) return <div className="boot" aria-busy="true">جارٍ الفتح…</div>
  return <StoreContext value={store}>{children}</StoreContext>
}
