import { assess, metrics, count, reviewDate } from '../domain/decision'
import { requiredStarts } from '../domain/engine'
import { election } from '../fixtures/source'
import {
  dates,
  changes,
  clearFilter,
  evidenceTabs,
  last,
  viewed,
  runbook,
  linkedDefects,
} from '../state/session'
import { Badge, Counts, Export, RunButton, Table, Toolbar, useSession } from './common'
import { CheckDetails, Confirmations, Probes } from './review'
import { useState } from 'react'

declare const SQL_EXAMPLES: Record<string, { query: string; rows: Record<string, string | number | null>[] }>
function SQL() {
  const [name, set] = useState('plan')
  const { rows, query } = SQL_EXAMPLES[name]
  const cols = Object.keys(rows[0])
  return (
    <>
      <h2>Precomputed SQLite examples</h2>
      <p>
        Static results checked against local execution at build time. Run <code>npm run test:sql</code> to
        reproduce.
      </p>
      <div className="filters">
        {Object.keys(SQL_EXAMPLES).map((k) => (
          <button key={k} aria-pressed={k === name} onClick={() => set(k)}>
            {k}.sql
          </button>
        ))}
      </div>
      <p>
        {name === 'plan'
          ? 'Compare products within a layer. U = Uniform Dental Benefit, P = Select Plus and S = Select.'
          : name === 'status'
            ? '1 = Active and 0 = Inactive.'
            : 'Four independent data-quality controls outside the regression count.'}
      </p>
      <Table label="Query output">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={r.result === 'match' ? '' : 'mismatch'}>
              {cols.map((c) => (
                <td key={c}>{r[c] ?? 'NULL'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
      <pre>{query}</pre>
    </>
  )
}
function Ledger() {
  const { s, send } = useSession()
  const row = viewed(s),
    { suite, outcome, search } = s.filter
  const rows = row.execution!.results.filter(
    (x) =>
      (!suite || x.suite === suite) &&
      (!outcome || x.outcome === outcome) &&
      (x.person + ' ' + x.caseId).toLowerCase().includes(search.trim().toLowerCase()),
  )
  return (
    <>
      <div className="spread">
        <h2>Regression ledger</h2>
        <select
          aria-label="Inspect run"
          value={s.inspected}
          onChange={(e) => send({ type: 'inspect', index: Number(e.target.value) })}
        >
          {s.runs.map(({ current: r }, i) => (
            <option value={i} key={r.runId}>
              Build {r.build} · {r.runId} · {assess(r).decision}
            </option>
          ))}
        </select>
      </div>
      <Counts rows={[row]} />
      <details>
        <summary>Focused probes · {s.runs[s.inspected].probeMode}</summary>
        <Probes row={row} />
      </details>
      <div className="filters">
        <input
          type="search"
          aria-label="Person or case ID"
          placeholder="Person or case ID"
          value={search}
          onChange={(e) => send({ type: 'filter', filter: { search: e.target.value } })}
        />
        <select
          aria-label="Suite"
          value={suite}
          onChange={(e) => send({ type: 'filter', filter: { suite: e.target.value } })}
        >
          <option value="">All suites</option>
          <option value="plan">Plan</option>
          <option value="date">Date</option>
        </select>
        <select
          aria-label="Outcome"
          value={outcome}
          onChange={(e) => send({ type: 'filter', filter: { outcome: e.target.value } })}
        >
          <option value="">All outcomes</option>
          <option value="pass">Pass</option>
          <option value="fail">Fail</option>
        </select>
        <button
          aria-pressed={outcome === 'fail'}
          onClick={() => send({ type: 'filter', filter: { outcome: outcome === 'fail' ? '' : 'fail' } })}
        >
          Failures only
        </button>
        <button onClick={() => send({ type: 'filter', filter: clearFilter })}>Clear filters</button>
      </div>
      <p aria-live="polite">
        {rows.length
          ? rows.length +
            ' cases · U = Uniform Dental Benefit, S = Select, P = Select Plus, V = Preventive, dash = none.'
          : 'No matching cases. Clear filters to see every case.'}
      </p>
      {rows.length > 0 && (
        <Table label="Regression results">
          <thead>
            <tr>
              {['Suite', 'Case ID', 'Person', 'As of', 'Expected', 'API', 'Portal', 'Outcome', 'Defect'].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => {
              const open = () => send({ type: 'stage', stage: x.suite === 'plan' ? 'trace' : 'date' })
              return (
                <tr key={x.caseId} className={x.outcome === 'fail' ? 'mismatch' : ''}>
                  <td>{x.suite}</td>
                  <td>
                    {x.outcome === 'fail' ? (
                      <button className="quiet" onClick={open}>
                        {x.caseId}
                      </button>
                    ) : (
                      x.caseId
                    )}
                  </td>
                  <td>{x.person}</td>
                  <td>{x.asOf}</td>
                  <td>{x.expected}</td>
                  <td>{x.api}</td>
                  <td>{x.portal}</td>
                  <td>{x.outcome}</td>
                  <td>
                    {x.defectIds.length ? <button onClick={open}>{x.defectIds.join(', ')}</button> : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </Table>
      )}
    </>
  )
}
function Compare() {
  const { s, send } = useSession()
  const first = s.runs[0].current,
    current = last(s)
  if (current.build === 'A')
    return (
      <>
        <h2>Build B has not run</h2>
        <p>Run the same checks against the correction. The original results will remain available.</p>
        <RunButton />
      </>
    )
  const differences = changes(first.execution!.results, current.execution!.results)
  return (
    <>
      <div className="spread">
        <h2>Compare A/B</h2>
        <span>Read-only · Latest retest</span>
      </div>
      <div className="pair">
        {[first, current].map((r) => {
          const p = metrics(count(r.execution!.probes!)),
            m = metrics(r.counts)
          return (
            <section className="compareRun" key={r.build}>
              <div className="spread">
                <h3>
                  Build {r.build} · {r.runId}
                </h3>
                <Badge value={assess(r).decision} />
              </div>
              <p>
                <b>
                  {m.pass}/{m.executed}
                </b>{' '}
                regression ·{' '}
                <b>
                  {p.pass}/{p.executed}
                </b>{' '}
                probes · {r.issues.length} open critical
              </p>
            </section>
          )
        })}
      </div>
      <h3>
        {differences.length} changed cases of {first.execution!.results.length}
      </h3>
      <Table label="Case differences">
        <thead>
          <tr>
            <th>Case</th>
            <th>Expected</th>
            <th>A · Portal</th>
            <th>B · Portal</th>
            <th>Defect</th>
            <th>Retest</th>
          </tr>
        </thead>
        <tbody>
          {differences.map(({ before: a, after: b }) => (
            <tr key={a.caseId}>
              <td>
                {a.caseId}
                <small>
                  {a.person} · {a.asOf}
                </small>
              </td>
              <td>{a.expected}</td>
              <td className={a.outcome === 'pass' ? 'good' : 'bad'}>{a.portal}</td>
              <td className={b.outcome === 'pass' ? 'good' : 'bad'}>{b.portal}</td>
              <td>{a.defectIds.join(', ')}</td>
              <td>{linkedDefects(current).find((i) => i.caseId === a.caseId)?.status}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p>
        UP = Uniform Dental Benefit and Select Plus. Build A keeps its original HOLD. Its probes ran in{' '}
        {s.runs[0].probeMode} mode.
      </p>
      <div className="actions">
        <button onClick={() => send({ type: 'stage', stage: 'plan' })}>Inspect Build A</button>
        <button onClick={() => send({ type: 'stage', stage: 'retest' })}>Return to Build B</button>
      </div>
    </>
  )
}
function History() {
  const { s, send } = useSession()
  return (
    <>
      <h2>Run history</h2>
      <p>Choose a run to read its ledger. The portfolio always uses the latest execution.</p>
      <div className="filters">
        {s.runs.map(({ initial, current: r }, index) => (
          <button key={r.runId} onClick={() => send({ type: 'inspect', index })}>
            {r.runId} · {r.build} · {assess(initial).decision} → {assess(r).decision}
          </button>
        ))}
      </div>
      <ol className="timeline">
        {s.events.map((e) => (
          <li key={e.sequence}>
            <b>{e.action}</b> · {e.role} · {e.runId}
            {e.observed && (
              <p>
                Expected — {e.expected} Observed — {e.observed}
              </p>
            )}
            {e.recommendation && <p>{e.recommendation.reasons.join(' ')}</p>}
          </li>
        ))}
      </ol>
    </>
  )
}
function Checks() {
  const { s } = useSession()
  const r = last(s)
  return (
    <>
      <h2>Simulated checks · {r.runId}</h2>
      {r.build === 'B' ? (
        <>
          <p>Business and Operations confirmations record simulated evidence. A failed check blocks release until cleared and verified again.</p>
          <Confirmations row={r} failures />
        </>
      ) : (
        <p>Run the corrected build to record readiness checks.</p>
      )}
      <CheckDetails row={r} />
      {linkedDefects(r).map((d) => (
        <div className="fix" key={d.id}>
          <h3>
            {d.id} · {d.status} · {d.severity} · {d.priority}
          </h3>
          <p>
            {d.requirement} {d.caseId} · API {d.result.api} · Portal {d.result.portal}. {d.owner} · {d.action}
          </p>
        </div>
      ))}
      <p>Eligibility dates · {dates.join(' / ')}</p>
    </>
  )
}
const untested = [
  ['Peak enrollment traffic', 'Critical lookups remain within agreed response-time and error limits.'],
  ['Household access', 'Users can retrieve only the members and dependents they are authorized to see.'],
  ['Service timeout', 'The portal reports that eligibility is unavailable and avoids displaying Inactive.'],
]
const longDate = (date: string) =>
  new Date(date).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })

function Policy() {
  const { s } = useSession()
  const run = last(s).execution!
  const planCount = run.results.filter((r) => r.suite === 'plan').length
  const dates = run.results.filter((r) => r.suite === 'date')
  const starts = run.probes ?? [...requiredStarts.values()]
  const repeats = starts.filter((p) => dates.some((r) => p.person === r.person && p.asOf === r.asOf))
  return (
    <div className="reading">
      <h2>Release policy</h2>
      <h3>What ran · Build {run.build}</h3>
      <p>
        The {longDate(reviewDate)} simulation replays eligibility effective {longDate(election.effective)}.
        Business and Operations confirmations record simulated evidence. No live recovery was performed.
      </p>
      <ul>
        <li><b>{run.results.length} regressions</b> · {planCount} plan cases and {dates.length} eligibility cases.</li>
        <li>
          <b>{starts.length} targeted probes · {run.probes ? 'executed' : 'not yet run'}</b> ·{' '}
          {repeats.length} repeat and {starts.length - repeats.length} additional starts, counted separately.
          Sample failures cannot establish how many members are affected.
        </li>
      </ul>
      <h3>Outside the executed counts</h3>
      <Table label="Additional checks">
        <thead>
          <tr><th>Additional check</th><th>Expected behavior to verify</th></tr>
        </thead>
        <tbody>
          {untested.map(([name, behavior]) => (
            <tr key={name}>
              <th scope="row">{name}<small>Not run in this simulation</small></th>
              <td>{behavior}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <h3>Entry</h3>
      <p>
        Use processed fixtures, agreed outcomes, a named build and accountable owners. Data QA reconciles
        source records. Application Engineering fixes API defects.
      </p>
      <h3>Exit rules in order</h3>
      <ol>
        <li>
          <b>HOLD</b> for open Critical or High defects, failed mandatory tests or probes, failed
          confirmations, rejected or expired exceptions.
        </li>
        <li>
          <b>PENDING</b> for missing, duplicate, incomplete, stale or invalid results. Require business
          acceptance, recovery rehearsal and a documented workaround for each nonblocking failure.
        </li>
        <li>
          <b>CONDITIONAL</b> while an owner considers a valid exception. No authorization.
        </li>
        <li>
          <b>GO</b> when all gates are satisfied. The Release Manager still decides.
        </li>
      </ol>
      <h3>Severity and priority</h3>
      <p>
        Critical includes incorrect coverage or another person’s data. High blocks an essential workflow.
        Medium can affect labels and Low can affect spacing. Priority sets the order of work. Both lookup
        faults are P1.
      </p>
      <h3>Scope and recovery</h3>
      <p>Each release is assessed independently. Precomputed SQLite examples are separate from the regression count.</p>
      <p>
        {runbook} Data QA captures a minimal synthetic reproduction, agrees on expected results with the
        Benefits Specialist and retains a failing-then-passing automated test.
      </p>
    </div>
  )
}
const sections = { Ledger, History, SQL, Policy, Checks, 'Compare A/B': Compare }
export function Evidence() {
  const { s, send } = useSession()
  const Section = sections[s.section]
  return (
    <>
      <Toolbar title="Evidence" over="Open Enrollment">
        <Export />
      </Toolbar>
      <div className="filters">
        {evidenceTabs.map((section) => (
          <button
            key={section}
            aria-pressed={section === s.section}
            onClick={() => send({ type: 'evidence', section })}
          >
            {section}
          </button>
        ))}
      </div>
      <section className="panel evidence">
        <Section />
      </section>
    </>
  )
}
