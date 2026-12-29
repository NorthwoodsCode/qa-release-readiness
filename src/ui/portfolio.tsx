import { allocate, assess, decisionOwner, totals, type Hours } from '../domain/decision'
import { history } from '../fixtures/releases'
import { answer } from './recap'
import { disclosure, last, linkedDefects, portfolio, runbook, selectedRelease } from '../state/session'
import {
  Badge,
  BriefButton,
  Counts,
  DecisionBand,
  Export,
  Icon,
  Mark,
  Table,
  Toolbar,
  useSession,
} from './common'

export function Portfolio() {
  const { s, send } = useSession()
  const rows = portfolio(s),
    m = totals(rows)
  return (
    <>
      <Toolbar title="All releases" over="2027 Dental · Portfolio">
        {last(s).build === 'B' && (
          <button className="run" onClick={() => send({ type: 'navigate', page: 'Decision recap' })}>
            <Icon name="trace" />
            Decision recap
          </button>
        )}
        <Export />
      </Toolbar>
      <div className="panel aggregate">
        <div className="spread">
          <h2>
            {m.pass}/{m.executed} passed · {m.rate}
          </h2>
          <b>{m.critical} open critical</b>
        </div>
        <p>Each release is assessed independently. A critical defect can block a release at any pass rate.</p>
        <Counts rows={rows} />
      </div>
      <div className="filters" role="group" aria-label="Filter by recommendation">
        {['', 'HOLD', 'PENDING', 'CONDITIONAL', 'GO'].map((d) => (
          <button
            key={d}
            aria-pressed={s.portfolioFilter === d}
            onClick={() => send({ type: 'portfolio', filter: d })}
          >
            {d || 'All'} · {rows.filter((x) => !d || assess(x).decision === d).length}
          </button>
        ))}
      </div>
      <section className="panel releaseList" aria-label="Release details">
        {rows.map((r, index) => {
          const rec = assess(r),
            x = totals([r])
          if (s.portfolioFilter && s.portfolioFilter !== rec.decision) return null
          return (
            <button key={r.release} onClick={() => send({ type: 'details', index })}>
              <span>
                <strong>{r.release}</strong>
                <small>
                  {r.execution ? 'Local run · Build ' + r.build : 'Simulated historical snapshot'}
                </small>
              </span>
              <Badge value={rec.decision} />
              <span>
                <b>
                  {x.pass}/{x.executed} · {x.rate}
                </b>
                <small>{x.critical} open critical</small>
              </span>
              <span>
                {r.issues.map((i) => i.summary).join(' · ') || rec.reasons.join(' ')}
                {r.issues[0]?.exception && (
                  <small>
                    {r.issues[0].exception.id} · {r.issues[0].exception.status}
                  </small>
                )}
              </span>
              <Icon name="arrow" />
            </button>
          )
        })}
        {!rows.some((r) => !s.portfolioFilter || assess(r).decision === s.portfolioFilter) && (
          <p>No releases match. Choose All to clear the filter.</p>
        )}
      </section>
      <section className="panel lower">
        <h2>Earlier release windows</h2>
        <p>Simulated historical counts across four windows. The series do not establish cause.</p>
        <Table label="Historical defect trend">
          <thead>
            <tr>
              <th>Discovery</th>
              {history.map((x) => (
                <th key={x.window}>{x.window}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(['before', 'after'] as const).map((key) => (
              <tr key={key}>
                <th>{key === 'before' ? 'Critical before release' : 'Serious after release'}</th>
                {history.map((h) => (
                  <td key={h.window}>
                    <span className="bar" style={{ width: h[key] * 14 }} />
                    {h[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      </section>
    </>
  )
}
export function Details() {
  const { s, send } = useSession(),
    r = portfolio(s)[s.selected],
    rec = assess(r)
  return (
    <>
      <Toolbar
        title={r.release}
        over={(r.execution ? 'Local run' : 'Simulated historical snapshot') + ' · ' + r.runId}
      >
        <button onClick={() => send({ type: 'navigate', page: 'All releases' })}>
          <Icon name="back" />
          All releases
        </button>
        <BriefButton />
      </Toolbar>
      <DecisionBand row={r} />
      <section className="panel">
        <h2>{rec.scope}</h2>
        <Counts rows={[r]} />
        <p>{rec.reasons.join(' ')}</p>
        {r.issues.map((i) => (
          <div key={i.id} className="fix">
            <h3>
              {i.id} · {i.summary}
            </h3>
            <p>
              {i.severity} · {i.priority} · {i.owner} · {i.action}
            </p>
            {i.exception ? (
              <p>
                <b>
                  {i.exception.id} · {i.exception.status}
                </b>{' '}
                · {i.exception.owner} · Due {i.exception.deadline}. {i.exception.workaround} Workaround
                verified.
              </p>
            ) : (
              <p>Blocking defect. No exception allowed.</p>
            )}
          </div>
        ))}
        <p>
          Business verification · {r.proof.business} &nbsp; / &nbsp; Rollback rehearsal · {r.proof.operations}
        </p>
        <p>
          <b>Next · {rec.nextOwner}</b> · {rec.nextAction}
        </p>
        {r.execution && (
          <button
            className="primary"
            onClick={() => send({ type: 'stage', stage: r.build === 'A' ? 'plan' : 'retest' })}
          >
            Investigate Build {r.build}
            <Icon name="arrow" />
          </button>
        )}
      </section>
    </>
  )
}
export function Capacity() {
  const { s, send } = useSession()
  const plan = allocate(s.hours)
  const available = plan.teams.reduce((sum, team) => sum + team.assigned, 0)
  const required = plan.teams.reduce((sum, team) => sum + team.required, 0)
  const [enrollment, provider] = plan.teams
  const task = !enrollment.gap
    ? 'If dependent matching cannot move, add a qualified reviewer.'
    : !provider.gap
      ? 'Add coverage if enrollment handover checks must stay in this window.'
      : 'Escalate both gaps before committing to handover and dependent matching checks.'
  return (
    <>
      <Toolbar title="Capacity" over="Next verification window">
        <Export />
      </Toolbar>
      <section className="panel">
        <h2>{available} hours available · {required} required · {required - available} uncovered</h2>
        <p>One Data QA specialist covers both releases. Choose the hours for the next window.</p>
        <h3 id="split">Enrollment / Provider Integration</h3>
        <div className="filters" role="group" aria-labelledby="split">
          {([6, 5, 4] as Hours[]).map((hours) => (
            <button
              key={hours}
              aria-pressed={hours === s.hours}
              onClick={() => send({ type: 'hours', hours })}
            >
              {hours} / {available - hours}
            </button>
          ))}
        </div>
        <div className="hours">
          {plan.teams.map((t) => (
            <span key={t.name} style={{ flex: t.assigned }}>
              {t.assigned} h
            </span>
          ))}
        </div>
        <Table label="Staffing">
          <thead>
            <tr>
              <th>Release</th>
              <th>Assigned</th>
              <th>Required</th>
              <th>Uncovered</th>
            </tr>
          </thead>
          <tbody>
            {plan.teams.map((x) => (
              <tr key={x.name}>
                <th>{x.name}</th>
                <td>{x.assigned} h</td>
                <td>{x.required} h</td>
                <td>{x.gap} h</td>
              </tr>
            ))}
          </tbody>
        </Table>
        <section className="hint" aria-live="polite">
          <h3>Planning note</h3>
          <p>{plan.note}</p>
          <strong>{task}</strong>
        </section>
        <p>
          Completed tests and recommendations stay fixed when hours move. Open Enrollment remains{' '}
          <Badge value={assess(last(s)).decision} />
        </p>
      </section>
    </>
  )
}

export function Brief() {
  const { s } = useSession()
  const row = selectedRelease(s)
  const r = assess(row),
    m = totals([row]),
    probes = row.execution?.probes
  const plan = allocate(s.hours)
  const cases = row.execution ? linkedDefects(row).map((d) => d.result) : []
  const planCase = cases.find((item) => item.suite === 'plan')
  const statusCase = cases.find((item) => item.suite === 'date')
  return (
    <article className="brief panel">
      <div className="brand">
        <Mark />
        Release Readiness <span>2027 Dental · Jan 4, 2027</span>
      </div>
      <div className="eyebrow">
        {row.execution ? 'Local execution' : 'Simulated historical snapshot'} · {row.runId}
      </div>
      <h1>
        {row.release} · Build {row.build}
      </h1>
      <div className="briefDecision">
        <span className="brief-status">
          <strong>QA recommendation</strong>
          <Badge value={r.decision} />
        </span>
        <b>
          {m.pass}/{m.executed} passed · {m.rate} · {m.critical} open critical
        </b>
      </div>
      <h2>Decision owner · {decisionOwner}</h2>
      <p>
        {r.scope}. {r.reasons.join(' ')}
      </p>
      <h2>Evidence and remaining conditions</h2>
      {row.execution ? (
        <>
          <p>
            <strong>Build A</strong> · {s.runs[0].initial.counts.pass}/
            {s.runs[0].initial.execution!.results.length} passed. On Jan 1, M-2048 saw Select instead of
            Select Plus while active. M-1042 appeared inactive on the first eligible day.
          </p>
          {row.build === 'B' && planCase && statusCase && (
            <p>
              <strong>Build B</strong> · M-2048 shows {answer(planCase)} and M-1042 shows {answer(statusCase)}.
              Both regression failures were retested.
            </p>
          )}
          <p>
            Focused probes ·{' '}
            {probes
              ? probes.filter((p) => p.outcome === 'pass').length + '/' + probes.length + ' passed'
              : 'Not run'}
            . Exposure outside the sample is unknown.
          </p>
        </>
      ) : (
        row.issues.map((i) => (
          <p key={i.id}>
            {i.summary}. {i.action}{' '}
            {i.exception
              ? i.exception.id +
                ' · ' +
                i.exception.status +
                ' · ' +
                i.exception.owner +
                ' · Due ' +
                i.exception.deadline +
                '. ' +
                i.exception.workaround
              : 'No exception allowed.'}
          </p>
        ))
      )}
      <p>
        Business verification · {row.proof.business} &nbsp; / &nbsp; Rollback rehearsal ·{' '}
        {row.proof.operations}
      </p>
      <h2>Next action · {r.nextOwner}</h2>
      <p>
        {r.nextAction}{' '}
        {row.build === 'A' &&
          'Data QA verifies transitions and all start dates. Require business acceptance and a recovery rehearsal.'}{' '}
        {r.decision !== 'GO' && 'The Release Manager decides on rollout.'}
      </p>
      <h2>Recovery trigger</h2>
      <p>
        {row.execution
          ? runbook
          : 'After rollout, recheck the approved workflow. On a mismatch, stop rollout, notify the Release Manager, restore the prior stable version and retest.'}
      </p>
      {(row.execution || row.build === 'PI-08') && (
        <>
          <h2>Next window · 8 Data QA hours</h2>
          <p>
            Enrollment {s.hours} h · Provider {8 - s.hours} h. {plan.note}
          </p>
        </>
      )}
      <footer>
        <b>Independent simulation · Synthetic data</b>
        <br />
        {disclosure}
      </footer>
    </article>
  )
}
