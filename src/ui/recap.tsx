import { assess, count, metrics, totals } from '../domain/decision'
import { productForLabel } from '../domain/engine'
import type { CaseResult, Release } from '../domain/types'
import { planEvidence, traceExplanation } from './plan'
import { disclosure, linkedDefects } from '../state/session'
import { Badge, Icon, useSession } from './common'

export function Trace({ item }: { item: CaseResult }) {
  if (item.suite !== 'plan') return null
  const { focus } = planEvidence(item)
  const stages = [
    ['Accepted election', focus.expected, 'Evidence'],
    ['Dated records', focus.source, 'records'],
    ['Eligibility API', focus.api, 'api'],
    ['Member portal', focus.portal, 'portal'],
  ] as const
  const first = stages.findIndex(([, value]) => value !== focus.expected)
  return (
    <ol className="flow" aria-label={focus.name + ' plan trace'}>
      {stages.map(([name, value, icon], i) => {
        const code = productForLabel(value)
        const correct = value === focus.expected
        const echo = icon === 'portal' && !correct && value === focus.api && value !== 'Missing'
        const message = correct ? 'Match' : i === first ? 'First mismatch' : echo ? 'Echoes API' : 'Mismatch'
        return (
          <li key={name} className={correct ? 'aligned' : echo ? 'echo' : 'diverges'}>
            <div className="station">
              <Icon name={icon} size={22} />
            </div>
            <div className="flow-label">
              <span>{name}</span>
            </div>
            <strong>
              {value}{code && ' (' + code + ')'}
            </strong>
            <span className="flow-status">
              <Icon name={correct ? 'check' : echo ? 'arrow' : 'fail'} size={15} />
              {message}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export function answer(item: CaseResult) {
  return item.suite === 'plan' ? planEvidence(item).supplemental.portal : item.portal
}

export function FixComparison({ before, after }: { before: Release; after: Release }) {
  const original = linkedDefects(before)
  return (
    <div className="corrections">
      {linkedDefects(after).map((d) => {
        const old = original.find((x) => x.id === d.id)!.result
        return (
          <section className="correction" key={d.id}>
            <div>
              <h3>{d.result.suite === 'plan' ? 'Supplemental plan' : 'First day of coverage'}</h3>
              <small>
                {d.result.person} · {d.id}
              </small>
            </div>
            <div className="change">
              <span className="bad">
                <span className="sr">Build A · </span>
                {answer(old)}
              </span>
              <Icon name="arrow" size={22} />
              <span className={d.result.outcome === 'pass' ? 'good' : 'bad'}>
                <span className="sr">Build B · </span>
                {answer(d.result)}
              </span>
            </div>
            <div className={'verified ' + (d.status === 'Verified fixed in B' ? 'good' : 'bad')}>
              <Icon name={d.status === 'Verified fixed in B' ? 'GO' : 'fail'} size={16} />
              {d.status}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Grid({ row }: { row: Release }) {
  const m = metrics(row.counts)
  return (
    <div
      className="test-map"
      role="img"
      aria-label={
        m.pass +
        ' passed and ' +
        m.fail +
        ' failed in ' +
        m.executed +
        ' Build A regression checks. Each square represents one check.'
      }
    >
      <div className="squares" aria-hidden="true">
        {row.execution!.results.map((r) => (
          <i key={r.caseId} className={r.outcome} />
        ))}
      </div>
      <div className="legend">
        <span>
          <i className="pass" />
          {m.pass} passed
        </span>
        <span>
          <i className="fail" />
          {m.fail} failed
        </span>
      </div>
    </div>
  )
}

export function Recap() {
  const { s, send } = useSession()
  const a = s.runs[0].current
  const { initial, current: b } = s.runs.at(-1)!
  const m = totals([a])
  const plan = linkedDefects(a).find((x) => x.result.suite === 'plan')!.result
  const next = assess(b)
  const retest = metrics(b.counts)
  const starts = [a, b].map((r) => metrics(count(r.execution!.probes!)))
  return (
    <>
      <div className="spread recap-tools">
        <button className="quiet" onClick={() => send({ type: 'navigate', page: 'All releases' })}>
          <Icon name="back" />
          Back to releases
        </button>
        <button onClick={() => window.print()}>
          <Icon name="print" />
          Print / Save PDF
        </button>
      </div>
      <article className="case-study" aria-label="Open Enrollment decision recap">
        <div className="recap-intro">
          <div className="recap-banner">
            <div>
              <div className="eyebrow">2027 Dental Open Enrollment · Build A</div>
              <h1>
                <em>{m.rate}</em> passed.
                <br />
                Would you release?
              </h1>
            </div>
            <Grid row={a} />
          </div>
          <section className="recap-trace">
            <div className="eyebrow">01 &nbsp; / &nbsp; {plan.person} · January 1, 2027</div>
            <h2>The member is active. The plan is wrong.</h2>
            <Trace item={plan} />
            {plan.suite === 'plan' && <p>{traceExplanation(plan)}</p>}
          </section>
        </div>
        <div className="recap-outcome">
          <div className="eyebrow">02 &nbsp; / &nbsp; Retest · Build A to Build B</div>
          <h2>Two critical defects, two different fixes</h2>
          <FixComparison before={a} after={b} />
          <p>
            A separate lookup excluded the first eligible day. The fix changed the start-date results from{' '}
            <b>
              {starts[0].pass}/{starts[0].executed}
            </b>{' '}
            to{' '}
            <b>
              {starts[1].pass}/{starts[1].executed}
            </b>{' '}
            passing. The four samples show a repeatable error. Population impact is unknown.
          </p>
          <section className="recommendations">
            <div className="eyebrow">03 &nbsp; / &nbsp; QA recommendation · {b.runId}</div>
            <h2>What changed the recommendation?</h2>
            <ol className="path">
              <li>
                <Badge value={assess(a).decision} />
                <b>Build A</b>
                <span>
                  {m.pass}/{m.executed} passed. Both errors affected coverage information.
                </span>
              </li>
              <li>
                <Badge value={assess(initial).decision} />
                <b>Build B retest</b>
                <span>
                  {retest.pass}/{retest.executed} passed. Business and recovery checks were still open.
                </span>
              </li>
              <li>
                <Badge value={next.decision} />
                <b>Current review</b>
                <span>
                  Business verification · {b.proof.business}
                  <br />
                  Rollback rehearsal · {b.proof.operations}
                </span>
              </li>
            </ol>
            <p>
              <b>Next · {next.nextOwner}</b> &nbsp; {next.nextAction} If the lookup disagrees, Operations
              stops rollout, alerts the Release Manager and restores ST-26.
            </p>
          </section>
        </div>
        <footer>
          <b>Independent simulation · Synthetic data</b>
          <br />
          {disclosure}
        </footer>
      </article>
    </>
  )
}
