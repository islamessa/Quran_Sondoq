import { X } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../data/store'
import type { Ctx } from '../data/actions'
import type { Op } from '../data/backend'

/* ---------- الرسائل العابرة ---------- */

interface ToastMessage {
  id: number
  text: string
  tone: 'ok' | 'error'
}

const ToastContext = createContext<(text: string, tone?: ToastMessage['tone']) => void>(() => {})

export const useToast = () => use(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<ToastMessage | null>(null)
  const show = useCallback((text: string, tone: ToastMessage['tone'] = 'ok') => {
    setMessage({ id: Date.now(), text, tone })
  }, [])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), message.tone === 'error' ? 7000 : 3500)
    return () => clearTimeout(timer)
  }, [message])
  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-area" role="status" aria-live="polite">
        {message && (
          <div key={message.id} className={`toast ${message.tone}`}>
            {message.text}
          </div>
        )}
      </div>
    </ToastContext>
  )
}

/** ينفّذ فعلًا ويعرض نتيجته أو خطأه، ويعيد null عند الفشل */
export function useAction() {
  const { run } = useStore()
  const toast = useToast()
  return useCallback(
    async <R extends Op[] | { ops: Op[] }>(action: (ctx: Ctx) => R, done?: string): Promise<R | null> => {
      try {
        const result = await run(action)
        if (done) toast(done)
        return result
      } catch (e) {
        toast(e instanceof Error ? e.message : 'لم يتم الحفظ. حاول مرة أخرى.', 'error')
        return null
      }
    },
    [run, toast],
  )
}

/* ---------- النوافذ ---------- */

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="dialog-body">
        <header className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function ConfirmDialog(props: {
  title: string
  children: ReactNode
  confirm: string
  danger?: boolean
  onConfirm: () => void | Promise<unknown>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <div className="stack">
        <div>{props.children}</div>
        <div className="actions">
          <button
            type="button"
            className={`btn ${props.danger ? 'danger' : 'primary'}`}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await props.onConfirm()
              setBusy(false)
              props.onClose()
            }}
          >
            {props.confirm}
          </button>
          <button type="button" className="btn" onClick={props.onClose}>
            رجوع
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/* ---------- النماذج ---------- */

export function Field(props: {
  label: string
  hint?: string
  error?: string | null
  optional?: boolean
  children: (attrs: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode
}) {
  const id = useId()
  const noteId = `${id}-note`
  const note = props.error ?? props.hint
  return (
    <div className={`field${props.error ? ' invalid' : ''}`}>
      <label htmlFor={id}>
        {props.label}
        {props.optional && <span className="optional"> (اختياري)</span>}
      </label>
      {props.children({
        id,
        ...(note ? { 'aria-describedby': noteId } : {}),
        ...(props.error ? { 'aria-invalid': true as const } : {}),
      })}
      {note && (
        <p id={noteId} className={props.error ? 'field-error' : 'hint'}>
          {note}
        </p>
      )}
    </div>
  )
}

export function MemberSelect(props: {
  attrs: { id: string }
  value: string
  onChange: (id: string) => void
  /** نص الخيار الفارغ، ولا يظهر إن لم يُعطَ */
  empty?: string
}) {
  const { data } = useStore()
  const members = useMemo(
    () => data.members.filter((m) => m.active || m.id === props.value),
    [data.members, props.value],
  )
  return (
    <select {...props.attrs} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
      {props.empty !== undefined && <option value="">{props.empty}</option>}
      {members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  )
}

/* ---------- أجزاء الصفحات ---------- */

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | صندوق القرآن`
  }, [title])
  return (
    <header className="page-head">
      <h1>{title}</h1>
      {children && <div className="page-tools">{children}</div>}
    </header>
  )
}

export function Panel(props: { title: string; more?: { to: string; label: string }; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${props.className ?? ''}`}>
      <header className="panel-head">
        <h2>{props.title}</h2>
        {props.more && <Link to={props.more.to}>{props.more.label}</Link>}
      </header>
      {props.children}
    </section>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  )
}

export function Segments<T extends string>(props: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="segments" role="group" aria-label={props.label}>
      {props.options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === props.value} onClick={() => props.onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
