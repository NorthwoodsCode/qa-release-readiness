import { useSession, Icon, DecisionBand, BriefButton, RunButton, Table, Toolbar } from './common'
import { dates, last, linkedDefects, runbook, acceptance } from '../state/session'
import { assess, count, gateNames, gates, metrics, roles } from '../domain/decision'
import { codes, intervals, labels, records } from '../domain/engine'
import { defects } from '../fixtures/releases'
import { segments, election } from '../fixtures/source'
import type { CaseResult, Release, Product } from '../domain/types'

export const dateLabels = ['Dec 31, 2026', 'Jan 1, 2027', 'Jan 2, 2027']
function Calendar() {
  const { s, send } = useSession()
  return (
    <div className="calendar" role="group" aria-label="As of date">
      {dateLabels.map((label, day) => (
        <button key={label} aria-pressed={s.day === day} onClick={() => send({ type: 'day', day })}>
          {label}
        </button>
      ))}
    </div>
  )
}
const planName = (code: string) => labels[code as Product]
function Active({ value }: { value: string }) {
  const ok = value === 'Active'
  return (
    <span className={ok ? 'good' : 'bad'}>
      <Icon name={ok ? 'GO' : 'fail'} />
      {value}
    </span>
  )
}
function Comparison({ item }: { item: CaseResult }) {
  const plan = item.suite === 'plan',
    wrong = item.outcome === 'fail'
  return (
    <>
      <div className="compare" role="table" aria-label="Expected and observed coverage">
        <div role="row" className="colheads">
          <span role="columnheader">Coverage</span>
          <span role="columnheader">Expected</span>
          <span role="columnheader">Member portal</span>
        </div>
        <div role="row" className={!plan && wrong ? 'mismatch' : ''}>
          <span role="rowheader">Status</span>
          <span role="cell">
            <Active value={plan ? 'Active' : item.expected} />
          </span>
          <span role="cell">
            <Active value={plan ? (item.assertions.active ? 'Active' : 'Inactive') : item.portal} />
          </span>
        </div>
        {plan && (
          <>
            <div role="row">
              <span role="rowheader">Basic</span>
              <span role="cell">{planName(item.expected[0])}</span>
              <span role="cell">{planName(item.api[0])}</span>
            </div>
            <div role="row" className={wrong ? 'mismatch' : ''}>
              <span role="rowheader">Supplemental</span>
              <strong role="cell">{planName(item.expected[1])}</strong>
              <strong role="cell">
                {planName(item.api[1])}
                {wrong && <Icon name="fail" />}
              </strong>
            </div>
          </>
        )}
      </div>
      {plan ? (
        <div className="verdict">
          <span className={item.assertions.active ? 'good' : 'bad'}>
            <Icon name={item.assertions.active ? 'GO' : 'fail'} />
            Active only · {item.assertions.active ? 'Pass' : 'Fail'}
          </span>
          <span className={wrong ? 'bad' : 'good'}>
            <Icon name={wrong ? 'fail' : 'GO'} />
            Exact plan · {wrong ? 'Fail' : 'Pass'}
          </span>
        </div>
      ) : (
        <div className="rule">
          <strong>Coverage interval</strong> {intervals[0][1]} to {intervals[0][2]} inclusive
          <p>
            Only 1 of 20 checks tested a start date. The API uses <code>asOf &gt; start</code> and excludes
            that day. The portal repeats the answer.
          </p>
        </div>
      )}
    </>
  )
}
export function Trace({ item }: { item: CaseResult }) {
  const source = codes(records(segments, item.person, item.asOf))
  const stages = [
    ['Accepted election', item.expected],
    ['Dated records', source],
    ['Eligibility API', item.api],
    ['Member portal', item.api],
  ]
  const first = stages.findIndex((x) => x[1] !== item.expected)
  return (
    <>
      <ol className="trace">
        {stages.map(([name, value], i) => (
          <li key={name} className={value !== item.expected ? 'mismatch' : ''}>
            <span>
              <i>{i + 1}</i>
              {name}
            </span>
            <strong>
              {planName(value[1])} ({value[1]})
            </strong>
            <span className={value !== item.expected ? 'bad' : 'good'}>
              {i === first ? 'First mismatch' : value !== item.expected ? 'Echoes API' : 'Match'}
            </span>
          </li>
        ))}
      </ol>
      <p className="small">
        Select ended Dec 31. Select Plus took effect Jan 1. Build A picks the outgoing segment on the switch
        date.
      </p>
    </>
  )
}
export function Probes({ row }: { row: Release }) {
  const probes = row.execution!.probes
  if (!probes) return <p>Focused probes have not run.</p>
  return (
    <>
      <Table label="Targeted probes">
        <thead>
          <tr>
            <th>Person</th>
            <th>Start date</th>
            <th>Expected</th>
            <th>API / portal</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {probes.map((p) => (
            <tr key={p.caseId}>
              <td>{p.person}</td>
              <td>{p.asOf}</td>
              <td>{p.expected}</td>
              <td>{p.api}</td>
              <td className={p.outcome === 'pass' ? 'good' : 'bad'}>{p.defectIds[0] ?? 'Pass'}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="small">
        Separate from 125 regressions. One repeat of T02 and three additional starts. Population exposure is
        unknown.
      </p>
    </>
  )
}
function Investigation({ row }: { row: Release }) {
  const { s, send } = useSession()
  const plan = s.stage === 'plan' || s.stage === 'trace'
  const issue = defects[plan ? 0 : 1],
    suite = plan ? 'plan' : 'date',
    run = row.execution!
  const cases = run.results.filter((x) => x.suite === suite)
  const item = cases.find((c) => c.asOf === dates[s.day] && c.person === (plan ? 'M-2048' : 'M-1042'))!
  const m = metrics(count(cases))
  const previous = s.runs.length > 1
  const probes = s.stage === 'probe'
  const title = {
    plan: 'Active, but on the right plan?',
    trace: 'Where does the plan change?',
    date: 'Is the first day covered?',
    probe: 'Four starts, one shared fault',
    retest: '',
  }[s.stage]
  return (
    <>
      <div className="grid">
        <section className="panel investigation">
          <div className="spread">
            <div className="eyebrow">{plan ? 'Plan verification' : 'Coverage boundary'}</div>
            <span className="member">
              <Icon name={probes ? 'calendar' : 'person'} size={16} />
              {probes ? '4 intervals' : item.person}
            </span>
          </div>
          <h2>{title}</h2>
          {!probes && <Calendar />}
          {probes ? (
            <Probes row={row} />
          ) : s.stage === 'trace' ? (
            <Trace item={item} />
          ) : (
            <Comparison item={item} />
          )}
        </section>
        <section className="panel side">
          <div className="spread">
            <span className="eyebrow">Defect {plan ? 1 : 2} of 2</span>
            <span className="severity">Critical · P1</span>
          </div>
          <h2>{issue.summary}</h2>
          <div className="meta">
            <strong>{issue.id}</strong>
            <span>
              {m.pass}/{m.executed} passed · {m.rate}
            </span>
          </div>
          <div className="facts">
            <div>
              <h3>{probes ? 'Scope' : 'Member impact'}</h3>
              <p>
                {probes
                  ? metrics(count(run.probes!)).pass +
                    '/4 starts passed. Query the full population to estimate exposure.'
                  : issue.impact}
              </p>
            </div>
            <div>
              <h3>{issue.owner}</h3>
              <p>{issue.action}</p>
            </div>
            <div>
              <h3>Release criteria</h3>
              <p>Pass both suites and all four probes. Verify business results and rehearse rollback.</p>
            </div>
          </div>
          <div className="primaryAction">
            {s.stage === 'plan' && (
              <button className="primary" onClick={() => send({ type: 'stage', stage: 'trace' })}>
                <Icon name="trace" />
                Trace plan
                <Icon name="arrow" />
              </button>
            )}
            {s.stage === 'trace' && (
              <button className="primary" onClick={() => send({ type: 'stage', stage: 'date' })}>
                Next defect
                <Icon name="arrow" />
              </button>
            )}
            {s.stage === 'date' && (
              <button className="primary" onClick={() => send({ type: 'stage', stage: 'probe' })}>
                Test all 4 start dates
                <Icon name="arrow" />
              </button>
            )}
            {probes &&
              (previous ? (
                <button className="primary" onClick={() => send({ type: 'stage', stage: 'retest' })}>
                  Return to Build B
                </button>
              ) : (
                <RunButton />
              ))}
          </div>
        </section>
      </div>
      <div className="under">
        <button
          className="quiet"
          onClick={() => send({ type: 'stage', stage: plan && s.stage !== 'trace' ? 'date' : 'plan' })}
        >
          <Icon name={plan && s.stage !== 'trace' ? 'arrow' : 'back'} />
          {plan && s.stage !== 'trace' ? 'View DATE-01' : 'Plan comparison'}
        </button>
        <button
          className="quiet"
          onClick={() => {
            send({ type: 'inspect', index: 0 })
            send({ type: 'filter', filter: { suite: '', outcome: 'fail', search: '' } })
          }}
        >
          View failed cases
          <Icon name="arrow" />
        </button>
      </div>
      <details className="panel">
        <summary>Reproduction steps and payload · {issue.id}</summary>
        <p>
          {plan
            ? 'Select M-2048 and compare Dec 31, Jan 1 and Jan 2. Compare the approved products with dated rows, API and portal. Check the Jan 1 supplemental product even when active is true.'
            : 'Select M-1042. Compare Dec 31, Jan 1 and Jan 2 with the inclusive interval. Probe all four starts and verify the last day separately.'}
        </p>
        {plan && (
          <p>
            Submitted {election.submitted} · Loaded {election.loaded} · {election.status} · Effective{' '}
            {election.effective}
          </p>
        )}
        <pre>
          {JSON.stringify(
            {
              build: row.build,
              source: plan ? segments.filter((x) => x.person === item.person) : intervals[0].slice(0, 3),
              ...item,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </>
  )
}
export function CheckDetails({ row }: { row: Release }) {
  return (
    <>
      <details>
        <summary>Business verification details</summary>
        <p>
          Benefits Specialist checks approved answers across the handover and confirms subscriber and
          dependent independence. U = Uniform Dental Benefit, P = Select Plus, S = Select, – = none.
        </p>
        <Table label="Business controls">
          <thead>
            <tr>
              <th>Person</th>
              <th>As of</th>
              <th>Expected</th>
              <th>API</th>
              <th>Portal</th>
            </tr>
          </thead>
          <tbody>
            {acceptance(row).map((x) => (
              <tr key={x.caseId}>
                <td>{x.person}</td>
                <td>{x.asOf}</td>
                <td>{x.expected}</td>
                <td>{x.api}</td>
                <td>{x.portal}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </details>
      <details>
        <summary>Rollback steps and monitoring</summary>
        <p>{runbook} Neither candidate is the recovery target.</p>
      </details>
    </>
  )
}
export function Confirmations({ row, failures = false }: { row: Release; failures?: boolean }) {
  const { send } = useSession()
  return (
    <>
      {gates.map((gate) => {
        const value = row.proof[gate],
          failed = value === 'failed'
        const label = gate === 'business' ? 'Business verified' : 'Rollback rehearsed'
        return (
          <div key={gate} className="confirmation">
            {failures ? (
              <button
                onClick={() =>
                  send({ type: 'confirm', gate, runId: row.runId, value: failed ? 'missing' : 'failed' })
                }
              >
                {failed ? 'Clear failure' : 'Simulate failure'} · {gateNames[gate]}
              </button>
            ) : (
              <label>
                <input
                  type="checkbox"
                  checked={value === 'verified'}
                  disabled={failed}
                  onChange={(e) =>
                    send({
                      type: 'confirm',
                      gate,
                      runId: row.runId,
                      value: e.target.checked ? 'verified' : 'missing',
                    })
                  }
                />
                <span>
                  <b>{label}</b>
                  <small>
                    {roles[gate]} · {value === 'missing' ? 'Unconfirmed' : value}
                  </small>
                </span>
              </label>
            )}
            {failed && !failures && (
              <button onClick={() => send({ type: 'evidence', section: 'Checks' })}>Review failure</button>
            )}
          </div>
        )
      })}
    </>
  )
}
function Retest({ row }: { row: Release }) {
  const { send } = useSession(),
    rec = assess(row),
    run = row.execution!
  return (
    <>
      <div className="grid">
        <section className="panel investigation">
          <div className="eyebrow">Retest · {run.id}</div>
          <h2>Corrected lookup results</h2>
          {linkedDefects(row).map((d) => (
            <div className="fix" key={d.id}>
              <span className={d.result.outcome === 'pass' ? 'good' : 'bad'}>
                <Icon name={d.result.outcome === 'pass' ? 'GO' : 'fail'} />
                {d.id} · {d.status}
              </span>
              <h3>{d.result.person} · Jan 1, 2027</h3>
              <p>
                {d.result.suite === 'plan'
                  ? 'Supplemental plan · ' + planName(d.result.api[1])
                  : 'Eligibility · ' + d.result.portal}{' '}
                · {d.result.outcome === 'pass' ? 'Matches expectation' : 'Mismatch'}
              </p>
            </div>
          ))}
          <div className="verdict">
            {(['plan', 'date', 'probe'] as const).map((suite, i) => {
              const m = metrics(
                count(suite === 'probe' ? run.probes! : run.results.filter((x) => x.suite === suite)),
              )
              return (
                <span key={suite}>
                  {['Plans', 'Dates', 'Probes'][i]}{' '}
                  <b>
                    {m.pass}/{m.executed}
                  </b>
                </span>
              )
            })}
          </div>
          <button className="quiet" onClick={() => send({ type: 'evidence', section: 'Compare A/B' })}>
            Inspect case changes
            <Icon name="arrow" />
          </button>
        </section>
        <section className="panel side">
          <div className="eyebrow">Simulated checks</div>
          <h2>Release confirmations</h2>
          <Confirmations row={row} />
          <p>
            <b>{rec.nextOwner}</b> ·{' '}
            {rec.decision === 'PENDING' ? 'Review the evidence for this run below.' : rec.nextAction}
          </p>
          {rec.decision === 'GO' && (
            <p className="small">Stop rollout on a lookup mismatch and restore stable ST-26.</p>
          )}
          <button className="primary" onClick={() => send({ type: 'navigate', page: 'All releases' })}>
            All releases
            <Icon name="arrow" />
          </button>
        </section>
      </div>
      <section className="panel lower">
        <CheckDetails row={row} />
      </section>
    </>
  )
}
export function Review() {
  const { s, send } = useSession()
  const retest = s.stage === 'retest',
    row = retest ? last(s) : s.runs[0].current
  const previous = !retest && s.runs.length > 1
  const guidance = {
    plan: 'Trace the plan to locate the first mismatch.',
    trace: 'Open the next defect to check the first day.',
    date: 'Test every sample start to check scope.',
    probe: 'Run the correction against the same inputs.',
    retest: 'Review both confirmations, then compare all releases.',
  }
  return (
    <>
      <Toolbar
        title={'Open Enrollment · Build ' + row.build}
        over={'2027 Dental' + (previous ? ' · Read-only history' : '')}
      >
        <button onClick={() => send({ type: 'evidence', section: 'Compare A/B' })}>
          <Icon name="compare" />
          Compare A/B
        </button>
        <BriefButton />
        {previous ? (
          <button className="run" onClick={() => send({ type: 'stage', stage: 'retest' })}>
            Return to Build B
          </button>
        ) : (
          s.stage !== 'probe' && <RunButton />
        )}
      </Toolbar>
      <DecisionBand row={row} />
      {s.guidance && <p className="hint">{guidance[s.stage]}</p>}
      {retest ? <Retest row={row} /> : <Investigation row={row} />}
    </>
  )
}
