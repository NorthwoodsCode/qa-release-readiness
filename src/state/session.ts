import { execute, probe } from '../domain/engine'
import { allocate, assess, decisionOwner, gateNames, roles, reviewDate, type Hours } from '../domain/decision'
import type { CaseResult, Gate, Proof, Release, Status } from '../domain/types'
import { defects, enrollment, snapshots } from '../fixtures/releases'

export const dates = ['2026-12-31', '2027-01-01', '2027-01-02']
export const runbook =
  'Operations monitors an approved synthetic lookup after rollout. On any mismatch, stop rollout, notify the Release Manager, disable the change or revert to stable ST-26, recheck and add a regression case.'
export const limitations =
  'Synthetic fixtures only. Actual population exposure is unknown. No workload, access isolation or live recovery tests were performed.'
export const disclosure =
  'No affiliation with or endorsement by Delta Dental of Wisconsin. All records, defects, systems, metrics and release decisions are fictional.'
export const tabs = ['Review', 'All releases', 'Capacity', 'Evidence'] as const
export const evidenceTabs = ['Ledger', 'Compare A/B', 'History', 'SQL', 'Policy', 'Checks'] as const
type Page = (typeof tabs)[number] | 'Details' | 'Release brief' | 'Decision recap' | 'About'
type Section = (typeof evidenceTabs)[number]
type Stage = 'plan' | 'trace' | 'date' | 'probe' | 'retest'
type LogEntry = {
  sequence: number
  release: string
  build: string
  runId: string
  action: string
  role: string
  expected?: string
  observed?: string
  evidence?: unknown
  recommendation?: ReturnType<typeof assess>
}
export type RecordOfRun = {
  initial: Release
  current: Release
  probeMode: 'manual' | 'automatic' | 'not run' | 'retest'
}
export interface Session {
  runs: RecordOfRun[]
  events: LogEntry[]
  page: Page
  section: Section
  stage: Stage
  day: number
  selected: number
  inspected: number
  filter: { suite: string; outcome: string; search: string }
  portfolioFilter: string
  hours: Hours
  guidance: boolean
  briefFromReview?: boolean
}
export type Action =
  | { type: 'reset' | 'run' | 'guide' }
  | { type: 'navigate'; page: Page }
  | { type: 'evidence'; section: Section }
  | { type: 'inspect'; index: number }
  | { type: 'details'; index: number }
  | { type: 'stage'; stage: Stage }
  | { type: 'day'; day: number }
  | { type: 'filter'; filter: Partial<Session['filter']> }
  | { type: 'portfolio'; filter: string }
  | { type: 'hours'; hours: Hours }
  | { type: 'confirm'; gate: Gate; value: Status; runId: string }

export const last = (s: Session) => s.runs.at(-1)!.current
export const portfolio = (s: Session) => [last(s), ...snapshots]
export const viewed = (s: Session) => s.runs[s.inspected].current
export function selectedRelease(s: Session) {
  if (s.page === 'Evidence' && s.section === 'Ledger') return viewed(s)
  if ((s.page === 'Review' || (s.page === 'Release brief' && s.briefFromReview)) && s.stage !== 'retest')
    return s.runs[0].current
  return portfolio(s)[s.selected]
}
function log(s: Session, action: string, role: string, more: Partial<LogEntry> = {}): Session {
  const { runId, release, build } = last(s)
  return {
    ...s,
    events: [...s.events, { sequence: s.events.length + 1, release, build, runId, action, role, ...more }],
  }
}
function recordChange(s: Session, before?: Release) {
  const recommendation = assess(last(s))
  return before && assess(before).decision === recommendation.decision
    ? s
    : log(s, 'Recommendation · ' + recommendation.decision, 'Data QA', { recommendation })
}
function addRun(s: Session): Session {
  const build = s.runs.length ? 'B' : 'A'
  const r = enrollment(execute(build, 'RUN-' + String(s.runs.length + 1).padStart(3, '0')))
  const item: RecordOfRun = { initial: r, current: r, probeMode: build === 'B' ? 'retest' : 'not run' }
  const next: Session = {
    ...s,
    runs: [...s.runs, item],
    page: 'Review',
    selected: 0,
    stage: build === 'A' ? 'plan' : 'retest',
    day: 1,
    inspected: s.runs.length,
  }
  return recordChange(log(next, 'Executed Build ' + build, 'Data QA', { evidence: r.counts }))
}
export const clearFilter = { suite: '', outcome: '', search: '' }
export function fresh() {
  return addRun({
    runs: [],
    events: [],
    selected: 0,
    inspected: 0,
    page: 'Review',
    section: 'Ledger',
    stage: 'plan',
    day: 1,
    filter: clearFilter,
    portfolioFilter: '',
    hours: 6,
    guidance: false,
  })
}
function update(s: Session, patch: Partial<RecordOfRun>) {
  return { ...s, runs: s.runs.map((item, i) => (i === s.runs.length - 1 ? { ...item, ...patch } : item)) }
}
function startProbe(s: Session, mode: 'automatic' | 'manual') {
  const r = last(s),
    run = r.execution!
  if (run.probes || run.build !== 'A') return s
  const current = enrollment({ ...run, probes: probe('A') }, r.proof)
  return log(update(s, { current, probeMode: mode }), 'Four start dates · ' + mode, 'Data QA', {
    evidence: current.execution!.probes,
  })
}
export function acceptance(r: Release) {
  return r.execution!.results.filter(
    (x) =>
      dates.includes(x.asOf) &&
      ['M-2048', 'M-1042', 'D-2120', 'M-2120', 'D-2121', 'M-2121'].includes(x.person),
  )
}
export function support(r: Release, gate: Gate) {
  return gate === 'business'
    ? acceptance(r).map(({ caseId, person, asOf, expected, api, portal }) => ({
        caseId,
        person,
        asOf,
        expected,
        api,
        portal,
      }))
    : { stable: 'ST-26', owner: 'Operations', runbook }
}
export function reduce(s: Session, a: Action): Session {
  const r = last(s)
  switch (a.type) {
    case 'reset':
      return fresh()
    case 'guide':
      return { ...s, guidance: !s.guidance }
    case 'navigate':
      return {
        ...s,
        page: a.page,
        briefFromReview: a.page === 'Release brief' && s.page === 'Review',
        selected: ['Review', 'Evidence', 'Capacity', 'All releases'].includes(a.page) ? 0 : s.selected,
      }
    case 'details':
      return { ...s, selected: a.index, page: 'Details' }
    case 'evidence':
      return { ...s, page: 'Evidence', section: a.section, selected: 0 }
    case 'inspect':
      return { ...s, inspected: a.index, section: 'Ledger', page: 'Evidence' }
    case 'day':
      return { ...s, day: a.day }
    case 'stage': {
      const state = a.stage === 'probe' ? startProbe(s, 'manual') : s
      return { ...state, stage: a.stage, day: 1, page: 'Review', selected: 0 }
    }
    case 'run':
      return addRun(startProbe(s, 'automatic'))
    case 'portfolio':
      return { ...s, portfolioFilter: a.filter }
    case 'filter':
      return { ...s, filter: { ...s.filter, ...a.filter } }
    case 'hours':
      return a.hours === s.hours
        ? s
        : log({ ...s, hours: a.hours }, 'Allocation · ' + a.hours + ' / ' + (8 - a.hours), 'Data QA', {
            evidence: allocate(a.hours),
          })
    case 'confirm': {
      const { gate, value } = a
      if (
        r.runId !== a.runId ||
        r.build !== 'B' ||
        value === r.proof[gate] ||
        (r.proof[gate] === 'failed' && value === 'verified')
      )
        return s
      const proof: Proof = { ...r.proof, [gate]: value }
      const expected =
        gate === 'business'
          ? 'Approved plan, status and household controls agree on all three dates.'
          : 'Operations can recover ST-26, monitor and recheck.'
      const observed =
        value === 'verified'
          ? expected
          : value === 'failed'
            ? 'Simulated verification failed.'
            : 'Proof withdrawn.'
      const next = update(s, { current: { ...r, proof } })
      return recordChange(
        log(next, gateNames[gate] + ' · ' + value, roles[gate], {
          expected,
          observed,
          evidence: support(r, gate),
        }),
        r,
      )
    }
  }
}
export function changes(a: readonly CaseResult[], b: readonly CaseResult[]) {
  const second = new Map(b.map((x) => [x.caseId, x]))
  return a.flatMap((before) => {
    const after = second.get(before.caseId)
    return after &&
      (before.outcome !== after.outcome || before.api !== after.api || before.portal !== after.portal)
      ? [{ before, after }]
      : []
  })
}
export function linkedDefects(r: Release) {
  return defects.map((d) => {
    const run = r.execution!,
      result = run.results.find((x) => x.caseId === d.caseId)!
    const open = r.issues.some((i) => i.id === d.id)
    const status = open
      ? r.build === 'A'
        ? 'Open'
        : 'Reopened'
      : r.build === 'B' && result.outcome === 'pass'
        ? 'Verified fixed in B'
        : 'Unverified'
    return { ...d, status, result, retest: r.build === 'B' ? r.runId : null }
  })
}
export function decisionRecord(s: Session) {
  const describe = (r: Release) => ({
    ...r,
    recommendation: assess(r),
    unresolvedRisks: r.issues.map((i) => i.summary),
    source: r.execution ? 'Local execution' : 'Simulated historical snapshot',
  })
  return {
    reviewDate,
    decisionOwner,
    disclosure,
    limitations,
    runbook,
    staffing: allocate(s.hours),
    releases: portfolio(s).map(describe),
    events: s.events,
    runs: s.runs.map(({ initial, current, probeMode }) => ({
      initial: describe(initial),
      current: describe(current),
      probeMode,
      traceability: linkedDefects(current),
      changes: changes(s.runs[0].initial.execution!.results, current.execution!.results),
    })),
  }
}
