import { createContext, useContext, type Dispatch, type ReactNode } from 'react'
import type { Decision, Release } from '../domain/types'
import { assess, decisionOwner, totals } from '../domain/decision'
import { decisionRecord, type Session, type Action } from '../state/session'

export const Context = createContext<{ s: Session; send: Dispatch<Action> } | null>(null)
export const useSession = () => useContext(Context)!
const shapes = {
  Review: 'M4 4h16v16H4z M8 12l3 3 5-6',
  'All releases': 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  Capacity: 'M3 20V9h4v11z M10 20V4h4v16z M17 20v-7h4v7z',
  Evidence: 'M13 3H5v18h14V9z M13 3v6h6 M8 13h8 M8 17h5',
  reset: 'M3 4v6h6 M3 10a9 9 0 1 1 2 8',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.4 1.4 M17.6 17.6 19 19 M5 19l1.4-1.4 M17.6 6.4 19 5',
  moon: 'M20.5 14.1A9 9 0 0 1 9.9 3.5a9 9 0 1 0 10.6 10.6Z',
  leaf: 'M5.5 18.5C-1 6 13 7 21 3c0 12-4 19-15.5 15.5ZM3 21l12-11',
  down: 'M6 9l6 6 6-6',
  compare: 'M4 7h16l-4-4 M20 17H4l4 4',
  play: 'M6 4v16l14-8z',
  print: 'M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6z',
  arrow: 'M4 12h16 M14 6l6 6-6 6',
  back: 'M20 12H4 M10 6l-6 6 6 6',
  HOLD: 'M8 2h8l6 6v8l-6 6H8l-6-6V8z M10 9v6 M14 9v6',
  CONDITIONAL: 'M12 3l10 17H2z M12 10v4 M12 17h.01',
  PENDING: 'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',
  GO: 'M12 2a10 10 0 1 0 .01 0 M7.7 12l3 3 5.7-6',
  fail: 'M12 2a10 10 0 1 0 .01 0 M9 9l6 6 M15 9l-6 6',
  check: 'M5 12l4.5 4.5L19 7',
  info: 'M12 2a10 10 0 1 0 .01 0 M12 11v5 M12 7.5h.01',
  person: 'M12 3a4 4 0 1 0 .01 0 M4 20c0-9 16-9 16 0',
  trace: 'M5 3a3 3 0 1 0 .01 0 M19 15a3 3 0 1 0 .01 0 M8 6h9a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h9',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',
  eye: 'M2 12Q12 -4 22 12Q12 28 2 12 M12 9a3 3 0 1 0 .01 0',
  calendar: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
  records: 'M4 6a8 3 0 1 0 16 0a8 3 0 1 0 -16 0 M4 6v12a8 3 0 0 0 16 0V6 M4 12a8 3 0 0 0 16 0',
  api: 'M7 6l-5 6 5 6 M17 6l5 6-5 6 M14 4l-4 16',
  portal: 'M3 4h18v13H3z M12 17v4 M7 21h10',
  dot: 'M12 3a9 9 0 1 0 .01 0',
}
export function Icon({ name, size = 18 }: { name: keyof typeof shapes; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={shapes[name]} />
    </svg>
  )
}
export function Badge({ value }: { value: Decision }) {
  return (
    <span className={'badge ' + value}>
      <Icon name={value} size={16} />
      {value}
    </span>
  )
}
export function Mark() {
  return (
    <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
      <rect width="38" height="38" rx="10" fill="var(--mark)" />
      <path
        d="M8 16L16 24L30 10"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M18 30L30 18" stroke="var(--mark-stripe)" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  )
}
export function Toolbar({ title, over, children }: { title: string; over: string; children?: ReactNode }) {
  return (
    <div className="toolbar">
      <div>
        <div className="eyebrow">{over}</div>
        <h1>{title}</h1>
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}
export function BriefButton() {
  const { send } = useSession()
  return (
    <button onClick={() => send({ type: 'navigate', page: 'Release brief' })}>
      <Icon name="Evidence" />
      Release brief
    </button>
  )
}
export function Export() {
  const { s } = useSession()
  function save() {
    const a = document.createElement('a')
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(decisionRecord(s), null, 2)], { type: 'application/json' }),
    )
    a.href = url
    a.download = 'release-decision.json'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
  return (
    <button onClick={save}>
      <Icon name="download" />
      Export JSON
    </button>
  )
}
export function RunButton() {
  const { send } = useSession()
  return (
    <button className="run" onClick={() => send({ type: 'run' })}>
      <Icon name="play" />
      Run corrected build
    </button>
  )
}
export function Counts({ rows }: { rows: Release[] }) {
  const m = totals(rows)
  return (
    <div className="counts">
      {[
        ['Passed', m.pass],
        ['Failed', m.fail],
        ['Blocked', m.blocked],
        ['Unrun', m.unrun],
        ['Planned', m.planned],
        ['Open issues', m.unresolved],
      ].map(([k, n]) => (
        <span key={k}>
          {k} <strong>{n}</strong>
        </span>
      ))}
    </div>
  )
}
export function DecisionBand({ row }: { row: Release }) {
  const rec = assess(row),
    m = totals([row])
  const note =
    row.execution && rec.decision === 'HOLD' && row.issues.length
      ? 'Members could see an old plan or an incorrect inactive status.'
      : rec.reasons.join(' ')
  return (
    <section className={'band ' + rec.decision} aria-label="Release decision">
      <div className="recommendation">
        <div className="band-label">QA recommendation</div>
        <div className="decision">
          <Icon name={rec.decision} size={34} />
          {rec.decision}
        </div>
      </div>
      <div className="consequence">
        <strong>{note}</strong>
        <div className="owners">
          <span>Decision owner · {decisionOwner}</span>
          {rec.nextOwner !== decisionOwner && <span>Next · {rec.nextOwner}</span>}
        </div>
      </div>
      <div className="numbers">
        <div>
          <b>
            {m.pass}/{m.executed}
          </b>{' '}
          <strong>{m.rate}</strong>
        </div>
        <span>Tests passed</span>
      </div>
      <div className="numbers">
        <b>{m.critical}</b>
        <span>Open critical</span>
      </div>
    </section>
  )
}
export function Table({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="scroll">
      <table aria-label={label}>{children}</table>
    </div>
  )
}
