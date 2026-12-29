import matrix from '../fixtures/expected.json'
import boundary from '../fixtures/boundary.json'
import { segments } from '../fixtures/source'
import type { Build, CaseResult, PlanResult, Product, Run, Segment } from './types'

export const labels: Record<Product, string> = {
  U: 'Uniform Dental Benefit',
  V: 'Preventive',
  S: 'Select',
  P: 'Select Plus',
}
export const display = (codes: string) =>
  codes === '-' ? 'None' : Array.from(codes, (p) => labels[p as Product]).join(' + ')
export function date(d: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(d) ||
    d.startsWith('0000') ||
    !Number.isFinite(Date.parse(d)) ||
    new Date(d).toISOString().slice(0, 10) !== d
  )
    throw new RangeError('Invalid calendar date ' + d)
  return d
}
export function status(start: string, end: string, asOf: string, build: Build) {
  if (date(start) > date(end)) throw new RangeError('Reversed interval')
  date(asOf)
  return (build === 'A' ? asOf > start : asOf >= start) && asOf <= end
}
export function records(source: readonly Segment[], person: string, asOf: string) {
  date(asOf)
  return source.filter((s) => s.person === person && status(s.start, s.end, asOf, 'B'))
}
export function lookup(source: readonly Segment[], person: string, asOf: string, build: Build) {
  const current = records(source, person, asOf)
  const rows = current.map((row) => {
    if (build === 'B' || row.layer !== 'supplemental' || row.start !== asOf) return row
    // A mistakenly prefers the outgoing product at an adjacent switch.
    return (
      source.find(
        (s) =>
          s.person === person &&
          s.layer === row.layer &&
          s.product !== row.product &&
          Date.parse(asOf) - Date.parse(s.end) === 86400000,
      ) ?? row
    )
  })
  return {
    person,
    asOf,
    active: rows.length > 0,
    rows,
    valid: new Set(rows.map((s) => s.layer)).size === rows.length,
  }
}
type Reply = ReturnType<typeof lookup>
export const productLayer = (p: Product) => (p === 'U' || p === 'V' ? 'basic' : 'supplemental')
const byLayer = (p: Product) => (productLayer(p) === 'basic' ? 0 : 1)
export const productForLabel = (label: string) =>
  (Object.keys(labels) as Product[]).find((key) => labels[key] === label)
function labelOrder(label: string) {
  const product = productForLabel(label)
  return product ? byLayer(product) : 2
}
const ordered = (codes: Product[]) =>
  [...codes].sort((a, b) => byLayer(a) - byLayer(b) || (a === b ? 0 : a < b ? -1 : 1)).join('') || '-'
export const codes = (rows: Segment[]) => ordered(rows.map((s) => s.product))
export function portal(api: Reply) {
  return {
    person: api.person,
    asOf: api.asOf,
    active: api.active,
    labels: [...api.rows]
      .sort((a, b) => byLayer(a.product) - byLayer(b.product))
      .map((r) => labels[r.product]),
  }
}
const planId = (person: string, d: string) => 'PLAN/' + person + '/' + d
function classify(assertions: Record<string, boolean>, defect: string) {
  const passed = Object.values(assertions).every(Boolean)
  return {
    assertions,
    outcome: passed ? ('pass' as const) : ('fail' as const),
    defectIds: passed ? [] : [defect],
  }
}
export function checkPlan(
  person: string,
  asOf: string,
  expected: string,
  api: Reply,
  view = portal(api),
): PlanResult {
  const products = expected === '-' ? [] : ([...expected] as Product[])
  const actual = codes(api.rows)
  const expectedActive = products.length > 0
  const assertions = {
    person: api.person === person && view.person === person && api.rows.every((s) => s.person === person),
    date: api.asOf === date(asOf) && view.asOf === asOf,
    active: api.active === expectedActive && view.active === api.active,
    layers: api.rows.every((s) => s.layer === productLayer(s.product)),
    unique: api.valid && new Set(api.rows.map((s) => s.layer)).size === api.rows.length,
    products: actual === ordered(products),
    labels: JSON.stringify([...view.labels].sort()) === JSON.stringify(products.map((p) => labels[p]).sort()),
  }
  const caseId = planId(person, asOf)
  return {
    person,
    asOf,
    expected: ordered(products),
    caseId,
    suite: 'plan',
    api: actual,
    apiActive: api.active,
    portalObservation: { active: view.active, labels: [...view.labels] },
    // Keep the observed order above. The ledger and completeness check use basic before supplemental.
    portal: [...view.labels].sort((a, b) => labelOrder(a) - labelOrder(b)).join(' + ') || 'None',
    traceId: 'TRACE/' + caseId,
    ...classify(assertions, 'PLAN-01'),
  }
}
type Interval = [string, string, string, [string, boolean][]]
export const intervals = boundary.intervals as Interval[]
const statusLabel = (on: boolean) => (on ? 'Active' : 'Inactive')
function checkDate(
  [person, start, end]: Interval,
  asOf: string,
  wanted: boolean,
  caseId: string,
  build: Build,
  suite: 'date' | 'probe',
): CaseResult {
  const active = status(start, end, asOf, build)
  const rendered = statusLabel(active)
  return {
    caseId,
    person,
    asOf,
    suite,
    expected: statusLabel(wanted),
    api: statusLabel(active),
    portal: rendered,
    traceId: 'TRACE/' + caseId,
    ...classify({ active: active === wanted, label: rendered === statusLabel(wanted) }, 'DATE-01'),
  }
}
const plans = matrix.histories.flatMap(([person, before, after]) =>
  matrix.dates.map((asOf) => ({ person, asOf, expected: asOf.startsWith('2026') ? before : after })),
)
const dates = intervals
  .flatMap((interval) => interval[3].map(([asOf, wanted]) => ({ interval, asOf, wanted })))
  .map((row, i) => ({ ...row, caseId: 'T' + String(i + 1).padStart(2, '0') }))
const probeIds = intervals.map(([id]) => 'START/' + id)
type Required = Pick<CaseResult, 'caseId' | 'person' | 'asOf' | 'expected' | 'suite'>
function byId(rows: Required[]) {
  return new Map(rows.map((r) => [r.caseId, r]))
}
export const requiredChecks = byId([
  ...plans.map((p) => ({ ...p, caseId: planId(p.person, p.asOf), suite: 'plan' as const })),
  ...dates.map((d) => ({
    caseId: d.caseId,
    person: d.interval[0],
    asOf: d.asOf,
    expected: statusLabel(d.wanted),
    suite: 'date' as const,
  })),
])
export const requiredStarts = byId(
  intervals.map(([person, asOf], i) => ({
    caseId: probeIds[i],
    person,
    asOf,
    expected: 'Active',
    suite: 'probe',
  })),
)
export function probe(build: Build) {
  return intervals.map((row, i) => checkDate(row, row[1], true, probeIds[i], build, 'probe'))
}
export function execute(build: Build, id: string): Run {
  const results = [
    ...plans.map(({ person, asOf, expected }) =>
      checkPlan(person, asOf, expected, lookup(segments, person, asOf, build)),
    ),
    ...dates.map(({ interval, asOf, wanted, caseId }) =>
      checkDate(interval, asOf, wanted, caseId, build, 'date'),
    ),
  ]
  return { id, build, results, probes: build === 'B' ? probe(build) : null }
}
