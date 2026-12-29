import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FixComparison, Trace } from '../src/ui/recap'
import { Comparison } from '../src/ui/review'
import { traceExplanation } from '../src/ui/plan'
import { date, lookup, execute, probe, checkPlan, portal, status } from '../src/domain/engine'
import { assess, metrics, allocate, totals } from '../src/domain/decision'
import { enrollment, snapshots } from '../src/fixtures/releases'
import { segments } from '../src/fixtures/source'
import type { Release, Segment } from '../src/domain/types'

const textOf = (element: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(element).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

describe('portal evidence', () => {
  const api = lookup(segments, 'M-2048', '2027-01-01', 'B')
  const view = portal(api)
  it.each([
    ['A', '2026-12-31', 'Select (S)', 'Match', 'Match'],
    ['A', '2027-01-01', 'Select (S)', 'First mismatch', 'Echoes API'],
    ['A', '2027-01-02', 'Select Plus (P)', 'Match', 'Match'],
    ['B', '2027-01-01', 'Select Plus (P)', 'Match', 'Match'],
  ] as const)('renders the handover trace for %s on %s', (build, date, actual, apiStatus, portalStatus) => {
    const item = execute(build, 'handover').results.find((r) => r.person === api.person && r.asOf === date)!
    const expected = date === '2026-12-31' ? 'Select (S)' : 'Select Plus (P)'
    expect(textOf(createElement(Trace, { item }))).toBe(
      'Accepted election ' + expected + ' Match Dated records ' + expected + ' Match ' +
      'Eligibility API ' + actual + ' ' + apiStatus + ' Member portal ' + actual + ' ' + portalStatus,
    )
  })
  it('attributes a wrong supplemental label to the portal even when the API passes', () => {
    const observed = { ...view, labels: [view.labels[0], 'Select'] }
    const item = checkPlan(api.person, api.asOf, 'UP', api, observed)
    expect(item).toMatchObject({
      expected: 'UP',
      api: 'UP',
      portal: 'Uniform Dental Benefit + Select',
      assertions: { products: true, labels: false },
      outcome: 'fail',
    })
    const trace = textOf(createElement(Trace, { item }))
    expect(trace).toContain('Eligibility API Select Plus (P) Match Member portal Select (S) First mismatch')
    expect(trace).not.toContain('Echoes API')
    expect(traceExplanation(item)).toBe('The API returned Select Plus. The portal displayed Select.')
    expect(textOf(createElement(Comparison, { item }))).toContain('Supplemental Select Plus Select')
    const run = execute('B', 'regressed')
    const results = run.results.map((x) => (x.caseId === item.caseId ? item : x))
    const after = enrollment({ ...run, results })
    const before = enrollment(execute('A', 'original'))
    expect(assess(after).decision).toBe('HOLD')
    expect(textOf(createElement(FixComparison, { before, after }))).toContain('Build B · Select Reopened')
    observed.labels.length = 0
    expect(item.portalObservation.labels).toEqual(['Uniform Dental Benefit', 'Select'])
  })
  it('accepts reordered portal labels throughout a confirmed release', () => {
    const item = checkPlan(api.person, api.asOf, 'UP', api, { ...view, labels: [...view.labels].reverse() })
    const r = green()
    const run = r.execution!
    const results = run.results.map((x) => (x.caseId === item.caseId ? item : x))
    expect(item.portalObservation.labels).toEqual([...view.labels].reverse())
    expect(item.portal).toBe('Uniform Dental Benefit + Select Plus')
    expect(textOf(createElement(Trace, { item }))).toContain('Member portal Select Plus (P) Match')
    expect(item.outcome).toBe('pass')
    expect(assess({ ...r, execution: { ...run, results } }).decision).toBe('GO')
  })
  it('shows absent, duplicate, contradictory and unknown observations without borrowing the API answer', () => {
    const [basic, plus] = view.labels
    for (const [observed, message] of [
      [[basic], 'Missing'],
      [[basic, plus, plus], 'Duplicate · Select Plus + Select Plus'],
      [[basic, plus, 'Select'], 'Conflicting · Select Plus + Select'],
      [[basic, 'Other'], 'Missing'],
    ] as const) {
      const item = checkPlan(api.person, api.asOf, 'UP', api, { ...view, labels: [...observed] })
      expect(item.outcome).toBe('fail')
      expect(textOf(createElement(Trace, { item }))).toContain('Member portal ' + message + ' First mismatch')
      if (observed[1] === 'Other')
        expect(textOf(createElement(Comparison, { item }))).toContain('Unknown label None Other')
    }
    const inactive = checkPlan(api.person, api.asOf, 'UP', api, { ...view, active: false })
    expect(textOf(createElement(Comparison, { item: inactive }))).toContain('Status Active Inactive')
    expect(textOf(createElement(Trace, { item: inactive }))).toContain('Member portal Inactive First mismatch')
    const basicError = checkPlan(api.person, api.asOf, 'UP', api, { ...view, labels: ['Preventive', plus] })
    expect(textOf(createElement(Trace, { item: basicError }))).toContain('Member portal Preventive (V) First mismatch')
    const wrongApi = lookup(segments, api.person, api.asOf, 'A')
    const missing = checkPlan(api.person, api.asOf, 'UP', wrongApi, { ...view, labels: [basic] })
    expect(textOf(createElement(Trace, { item: missing }))).toContain('Member portal Missing Mismatch')
  })
})

describe('regression and controls', () => {
  it.each(['A', 'B'] as const)('A01–04 exact failures for %s', (build) => {
    const run = execute(build, 'r')
    const failed = run.results.filter((x) => x.outcome !== 'pass')
    expect(failed.map((x) => x.caseId)).toEqual(build === 'A' ? ['PLAN/M-2048/2027-01-01', 'T02'] : [])
    expect(run.results).toHaveLength(125)
    expect(run.results.filter((x) => x.suite === 'plan')).toHaveLength(105)
    expect(new Set(run.results.map((x) => x.caseId)).size).toBe(125)
    const focus = probe(build)
    expect(focus).toHaveLength(4)
    expect(focus.every((x) => (build === 'A' ? x.defectIds[0] === 'DATE-01' : x.outcome === 'pass'))).toBe(
      true,
    )
    expect(
      focus.filter((x) => run.results.some((y) => y.person === x.person && y.asOf === x.asOf)),
    ).toHaveLength(1)
    const handover = run.results.find((x) => x.caseId === 'PLAN/M-2048/2027-01-01')!
    expect(handover.expected).toBe('UP')
    expect(handover.api).toBe(build === 'A' ? 'US' : 'UP')
    expect(handover.assertions.active).toBe(true)
    expect(handover.assertions.products).toBe(build === 'B')
  })
  it('A02 reverses products at a different boundary and isolates people', () => {
    const rows: Segment[] = [
      { person: 'Q', layer: 'supplemental', product: 'P', start: '2028-01-01', end: '2028-02-29' },
      { person: 'Q', layer: 'supplemental', product: 'S', start: '2028-03-01', end: '2028-03-31' },
    ]
    expect(lookup(rows, 'Q', '2028-03-01', 'A').rows[0].product).toBe('P')
    expect(lookup(rows, 'Q', '2028-03-01', 'B').rows[0].product).toBe('S')
    expect(lookup(rows, 'R', '2028-03-01', 'A').rows).toEqual([])
    expect(lookup(rows.slice(1), 'Q', '2028-03-01', 'A').rows[0].product).toBe('S')
  })
  it('A02 detects missing, duplicate, mislabelled and misdirected rows, accepts reordered products', () => {
    const api = lookup(segments, 'M-2048', '2027-01-01', 'B')
    const check = (v = api, rendered = portal(v)) => checkPlan('M-2048', '2027-01-01', 'PU', v, rendered)
    expect(check({ ...api, rows: [...api.rows].reverse() }).outcome).toBe('pass')
    for (const result of [
      check({ ...api, person: 'other' }),
      check({ ...api, asOf: '2027-01-02' }),
      check({ ...api, rows: api.rows.slice(1) }),
      check({ ...api, rows: api.rows.concat(api.rows) }),
      check({ ...api, rows: api.rows.map((r) => ({ ...r, layer: 'basic' })) }),
      check(api, { ...portal(api), labels: ['Bad'] }),
      check(lookup([...segments, segments[2]], 'M-2048', '2027-01-01', 'B')),
    ]) {
      expect(result.outcome).toBe('fail')
      expect(result.defectIds).toEqual(['PLAN-01'])
    }
  })
  it('A02–03 validates dates and both edges, including leap day', () => {
    for (const d of ['2027-02-29', '27-01-02', '2027-13-01', '2027-04-31', '2027-01-01T00:00:00Z', ''])
      expect(() => date(d)).toThrow()
    expect(() => status('2027-12-31', '2027-01-01', '2027-01-02', 'A')).toThrow()
    expect(status('2028-02-01', '2028-02-29', '2028-02-29', 'A')).toBe(true)
    expect(status('2028-02-01', '2028-02-29', '2028-03-01', 'B')).toBe(false)
    expect(status('2027-04-15', '2027-04-16', '2027-04-16', 'A')).toBe(true)
  })
})
function green(): Release {
  const r = enrollment(execute('B', 'R2'))
  r.proof = { ...r.proof, business: 'verified', operations: 'verified' }
  return r
}
describe('decision policy', () => {
  it('A05 enforces every evidence combination', () => {
    const r = green()
    for (const business of ['missing', 'verified', 'failed'] as const)
      for (const operations of ['missing', 'verified', 'failed'] as const) {
        const decision = assess({ ...r, proof: { ...r.proof, business, operations } }).decision
        expect(decision).toBe(
          [business, operations].includes('failed')
            ? 'HOLD'
            : business === 'verified' && operations === 'verified'
              ? 'GO'
              : 'PENDING',
        )
      }
  })
  it('A05 fails closed for malformed, partial, stale or duplicated proof', () => {
    const r = green(),
      e = r.execution!
    const pending = (patch: Partial<Release>) => expect(assess({ ...r, ...patch }).decision).toBe('PENDING')
    for (const key of ['runId', 'release', 'build']) pending({ proof: { ...r.proof, [key]: 'stale' } })
    pending({ execution: { ...e, probes: null } })
    for (const patch of [
      { person: 'other' },
      { asOf: '2027-02-30' },
      { api: 'UP' },
      { portal: 'Other' },
      { assertions: { active: true } },
    ]) {
      pending({ execution: { ...e, results: [{ ...e.results[0], ...patch }, ...e.results.slice(1)] } })
    }
    pending({ execution: { ...e, results: e.results.slice(1) } })
    pending({ execution: { ...e, results: [e.results[1], ...e.results.slice(1)] } })
    pending({ execution: { ...e, probes: [e.probes![1], ...e.probes!.slice(1)] } })
    pending({ counts: { pass: 0, fail: 0, blocked: 0, unrun: 0 } })
    pending({ counts: { pass: 124, fail: 0, blocked: 1, unrun: 0 } })
    expect(metrics({ pass: 0, fail: 0, blocked: 1, unrun: 1 }).rate).toBe('No runs')
    expect(assess({ ...r, issues: snapshots[1].issues }).decision).toBe('HOLD')
    expect(assess({ ...r, execution: { ...e, probes: probe('A') } }).decision).toBe('HOLD')
  })
  it('A05–06 requires documented, current exceptions', () => {
    const r = snapshots[0],
      issue = r.issues[0],
      ex = issue.exception!
    expect(assess({ ...r, failedByIssue: [] }).decision).toBe('PENDING')
    expect(assess({ ...r, issues: [{ ...issue, exception: undefined }] }).decision).toBe('PENDING')
    for (const patch of [{ deadline: '2027-01-03' }, { status: 'rejected' as const }]) {
      expect(assess({ ...r, issues: [{ ...issue, exception: { ...ex, ...patch } }] }).decision).toBe('HOLD')
    }
    expect(assess({ ...r, mandatoryFailed: true }).decision).toBe('HOLD')
    expect(assess({ ...r, issues: [{ ...issue, severity: 'High' }] }).decision).toBe('HOLD')
    expect(
      assess({ ...r, issues: [{ ...issue, exception: { ...ex, deadline: '2027-01-04' } }] }).decision,
    ).toBe('GO')
    expect(assess({ ...r, issues: [{ ...issue, exception: { ...ex, tested: false } }] }).decision).toBe(
      'PENDING',
    )
  })
  it('A06 computes portfolio rates from totals, keeps scopes independent', () => {
    const rows = [enrollment(execute('A', 'R1')), ...snapshots]
    expect(rows.map((x) => metrics(x.counts).rate)).toEqual(['98.4%', '96.2%', '99.1%', '94.8%'])
    expect(rows.map((x) => assess(x).decision)).toEqual(['HOLD', 'GO', 'HOLD', 'CONDITIONAL'])
    expect(totals(rows)).toMatchObject({ pass: 313, fail: 7, executed: 320, critical: 3, rate: '97.8%' })
    expect(totals([green(), ...snapshots])).toMatchObject({ pass: 315, executed: 320, critical: 1 })
  })
  it('A07 covers eight hours only', () => {
    for (const n of [6, 5, 4] as const) {
      const plan = allocate(n)
      expect(plan.teams.map((x) => x.gap)).toEqual([6 - n, n - 4])
      expect(plan.teams.reduce((a, b) => a + b.assigned, 0)).toBe(8)
    }
  })
})

import { fresh, reduce, last, changes, decisionRecord, linkedDefects } from '../src/state/session'
import { history } from '../src/fixtures/releases'
describe('immutable session', () => {
  it('A03–05, A08 keeps automatic A probes, independent runs and evidence history', () => {
    const initial = fresh()
    const b = reduce(initial, { type: 'run' })
    expect(b.runs[0].probeMode).toBe('automatic')
    expect(b.runs[0].initial.execution!.probes).toBeNull()
    expect(b.runs[0].current.execution!.probes).toHaveLength(4)
    expect(
      changes(last(initial).execution!.results, last(b).execution!.results).map((x) => x.before.caseId),
    ).toEqual(['PLAN/M-2048/2027-01-01', 'T02'])
    const yes = { type: 'confirm', runId: last(b).runId, value: 'verified', gate: 'business' } as const
    const ready = reduce(reduce(b, yes), { ...yes, gate: 'operations' })
    expect(assess(last(ready)).decision).toBe('GO')
    expect(assess(ready.runs[1].initial).decision).toBe('PENDING')
    const rerun = reduce(ready, { type: 'run' })
    expect(reduce(rerun, yes)).toBe(rerun)
    expect(assess(last(rerun)).decision).toBe('PENDING')
    expect(decisionRecord(rerun).runs[1].current.recommendation.decision).toBe('GO')
    expect(rerun.events.map((e) => e.sequence)).toEqual(rerun.events.map((_, i) => i + 1))
    expect(reduce(rerun, { type: 'reset' })).toEqual(initial)
  })
  it('A04–05 reopens the defect if a retest regresses', () => {
    const b = execute('B', 'R3')
    const r = enrollment({ ...b, probes: probe('A') })
    expect(linkedDefects(r)[1].status).toBe('Reopened')
    expect(assess(r).decision).toBe('HOLD')
  })
  it('A03, A07 keeps probes idempotent, trends fixed and staffing separate', () => {
    const next = reduce(fresh(), { type: 'stage', stage: 'probe' })
    expect(reduce(next, { type: 'stage', stage: 'probe' })).toEqual(next)
    expect(last(next).issues).toHaveLength(2)
    const moved = reduce(next, { type: 'hours', hours: 4 })
    expect(moved.runs).toBe(next.runs)
    expect(history.map((x) => x.after)).toEqual([2, 1, 1, 0])
    expect(history.map((x) => x.before)).toEqual([3, 2, 4, 2])
  })
})
