import { count } from '../domain/decision'
import type { Issue, Proof, Release, Run } from '../domain/types'

export const history = [
  { window: 'W1', before: 3, after: 2 },
  { window: 'W2', before: 2, after: 1 },
  { window: 'W3', before: 4, after: 1 },
  { window: 'W4', before: 2, after: 0 },
]
export const defects = [
  {
    id: 'PLAN-01',
    summary: 'Wrong supplemental plan',
    requirement: 'Return the exact approved products for each layer.',
    caseId: 'PLAN/M-2048/2027-01-01',
    impact: 'A member could rely on an outdated plan.',
    action: 'Select only current segments. Data QA retests switches and unchanged renewals.',
  },
  {
    id: 'DATE-01',
    summary: 'First day shown inactive',
    requirement: 'Include both ends of the enrollment interval.',
    caseId: 'T02',
    impact: 'A member could think coverage starts a day late.',
    action: 'Include the start date. Data QA retests every sample interval.',
  },
].map((i) => ({
  ...i,
  severity: 'Critical' as const,
  priority: 'P1',
  blocking: true,
  owner: 'Application Engineering',
}))
export const enrollmentName = 'Open Enrollment'
export function enrollment(run: Run, proof?: Proof): Release {
  const binding = { release: enrollmentName, build: run.build, runId: run.id }
  const failed = run.results.filter((x) => x.outcome === 'fail')
  const all = [...failed, ...(run.probes ?? []).filter((x) => x.outcome === 'fail')]
  return {
    ...binding,
    scope: 'Member plan and eligibility lookups',
    execution: run,
    counts: count(run.results),
    issues: defects.filter((i) => all.some((x) => x.defectIds.includes(i.id))),
    mandatoryFailed: !!failed.length,
    failedByIssue: failed.flatMap((x) => x.defectIds),
    proof: proof ?? { ...binding, business: 'missing', operations: 'missing' },
  }
}
function snapshot(
  release: string,
  scope: string,
  build: string,
  pass: number,
  fail: number,
  issue: Issue,
): Release {
  const binding = { release, build, runId: 'SNAP-' + build }
  return {
    ...binding,
    scope,
    counts: { pass, fail, blocked: 0, unrun: 0 },
    issues: [issue],
    failedByIssue: Array<string>(fail).fill(issue.id),
    mandatoryFailed: issue.blocking,
    proof: { ...binding, business: 'verified', operations: 'verified' },
  }
}
export const snapshots = [
  snapshot('Member Portal Update', 'Member account layout', 'MP-14', 25, 1, {
    id: 'UI-11',
    severity: 'Low',
    priority: 'P3',
    blocking: false,
    summary: 'Spacing in the compact layout',
    owner: 'Portal owner',
    action: 'Correct spacing and retest at narrow widths.',
    exception: {
      id: 'EX-11',
      owner: 'Portal owner',
      deadline: '2027-01-15',
      workaround: 'Use the tested full-width view.',
      tested: true,
      status: 'accepted',
    },
  }),
  snapshot('Provider Integration', 'Dependent matching', 'PI-08', 110, 1, {
    id: 'MATCH-03',
    severity: 'Critical',
    priority: 'P1',
    blocking: true,
    summary: 'Wrong dependent matched to subscriber',
    owner: 'Provider team',
    action: 'Fix matching and retest household isolation.',
  }),
  snapshot('Reporting Enhancement', 'Export labels', 'RE-06', 55, 3, {
    id: 'EXPORT-24',
    severity: 'Medium',
    priority: 'P2',
    blocking: false,
    summary: 'Three export labels are incorrect',
    owner: 'Reporting owner',
    action: 'Repair the three labels and compare exports with the internal view.',
    exception: {
      id: 'EX-24',
      owner: 'Reporting owner',
      deadline: '2027-01-15',
      workaround: 'Read the verified internal view.',
      tested: true,
      status: 'pending',
    },
  }),
]
