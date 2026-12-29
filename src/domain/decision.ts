import { date, display, requiredChecks, requiredStarts } from './engine'
import type { Counts, CaseResult, Release, Recommendation, Gate } from './types'

export const reviewDate = '2027-01-04'
export const decisionOwner = 'Release Manager'
export const roles = { business: 'Benefits Specialist', operations: 'Operations' }
export const gates: Gate[] = ['business', 'operations']
export const gateNames = { business: 'Business verification', operations: 'Rollback rehearsal' }
export function metrics(c: Counts) {
  const executed = c.pass + c.fail
  return {
    ...c,
    executed,
    planned: executed + c.blocked + c.unrun,
    rate: executed ? ((100 * c.pass) / executed).toFixed(1) + '%' : 'No runs',
  }
}
export function count(rows: readonly CaseResult[]) {
  const result: Counts = { pass: 0, fail: 0, blocked: 0, unrun: 0 }
  for (const row of rows) result[row.outcome]++
  return result
}
export function totals(rows: Release[]) {
  const c: Counts = { pass: 0, fail: 0, blocked: 0, unrun: 0 }
  for (const row of rows) for (const key of Object.keys(c) as (keyof Counts)[]) c[key] += row.counts[key]
  const issues = rows.flatMap((r) => r.issues)
  return {
    ...metrics(c),
    critical: new Set(issues.filter((i) => i.severity === 'Critical').map((i) => i.id)).size,
    unresolved: new Set(issues.map((i) => i.id)).size,
  }
}
function complete(rows: readonly CaseResult[], required: typeof requiredChecks) {
  if (rows.length !== required.size || new Set(rows.map((x) => x.caseId)).size !== required.size) return false
  return rows.every((x) => {
    const ref = required.get(x.caseId)
    if (
      !ref ||
      x.person !== ref.person ||
      x.asOf !== ref.asOf ||
      x.suite !== ref.suite ||
      x.expected !== ref.expected
    )
      return false
    const portal = ref.suite === 'plan' ? display(ref.expected) : ref.expected
    const assertions =
      ref.suite === 'plan'
        ? ['person', 'date', 'active', 'layers', 'unique', 'products', 'labels']
        : ['active', 'label']
    return (
      x.outcome === 'pass' &&
      x.api === ref.expected &&
      x.portal === portal &&
      x.traceId === 'TRACE/' + x.caseId &&
      x.defectIds.length === 0 &&
      assertions.every((k) => x.assertions[k] === true) &&
      Object.values(x.assertions).every(Boolean)
    )
  })
}
function validDate(s: string) {
  try {
    return date(s) === s
  } catch {
    return false
  }
}
export function assess(r: Release): Recommendation {
  const stop: string[] = [],
    missing: string[] = [],
    conditions: string[] = []
  const { proof, counts, execution, issues, scope } = r
  const evidenceMatches =
    proof.release === r.release && proof.build === r.build && proof.runId === r.runId && !!r.runId
  if (!evidenceMatches) missing.push('Readiness evidence does not match this run.')
  const failures = gates.filter((g) => evidenceMatches && proof[g] === 'failed')
  for (const g of gates) {
    if (failures.includes(g)) stop.push(gateNames[g] + ' failed.')
    else if (!evidenceMatches || proof[g] !== 'verified') missing.push(gateNames[g] + ' required.')
  }
  if (
    !metrics(counts).executed ||
    counts.blocked ||
    counts.unrun ||
    Object.values(counts).some((x) => !Number.isInteger(x) || x < 0)
  )
    missing.push('Complete the planned tests.')
  if (r.mandatoryFailed) stop.push('Mandatory regression failed.')
  if (execution) {
    const { results, probes } = execution
    if (results.some((x) => x.outcome === 'fail') && !r.mandatoryFailed)
      stop.push('Mandatory regression failed.')
    if (probes?.some((x) => x.outcome === 'fail')) stop.push('First-day probe failed.')
    if (
      execution.build !== r.build ||
      execution.id !== r.runId ||
      !complete(results, requiredChecks) ||
      counts.pass !== count(results).pass ||
      counts.fail !== count(results).fail
    )
      missing.push('Reconcile the required regression cases.')
    if (!complete(probes ?? [], requiredStarts)) missing.push('Verify all four starts.')
  } else if (r.release === 'Open Enrollment') missing.push('Enrollment execution missing.')
  if (
    r.failedByIssue.length !== counts.fail ||
    r.failedByIssue.some((id) => !issues.some((i) => i.id === id))
  )
    missing.push('Classify each failed check.')
  const blockers = issues.filter((i) => i.blocking || i.severity === 'Critical' || i.severity === 'High')
  for (const i of issues) {
    if (blockers.includes(i)) {
      stop.push(i.id + ' · ' + i.summary + '.')
      continue
    }
    const ex = i.exception
    if (ex && (ex.status === 'rejected' || (validDate(ex.deadline) && ex.deadline < reviewDate)))
      stop.push(ex.id + ' rejected or expired.')
    else if (!ex || !ex.id || !ex.owner || !ex.tested || !ex.workaround || !validDate(ex.deadline))
      missing.push('Document a tested exception for ' + i.id + '.')
    else if (ex.status === 'pending')
      conditions.push(ex.owner + ' must accept ' + ex.id + ' by ' + ex.deadline + '.')
    else if (ex.status !== 'accepted') missing.push('Confirm exception status.')
  }
  if (stop.length) {
    const issue = blockers[0] ?? issues[0]
    return {
      scope,
      decision: 'HOLD',
      reasons: stop,
      nextOwner: failures.length ? roles[failures[0]] : (issue?.owner ?? 'Data QA'),
      nextAction: failures.length
        ? 'Resolve failed verification and repeat the check.'
        : blockers.length > 1
          ? 'Correct both lookups and rerun all checks.'
          : (issue?.action ?? 'Resolve the blocker and retest.'),
    }
  }
  if (missing.length)
    return {
      scope,
      decision: 'PENDING',
      reasons: missing,
      nextOwner:
        !evidenceMatches || proof.business !== 'verified'
          ? roles.business
          : proof.operations !== 'verified'
            ? roles.operations
            : 'Data QA',
      nextAction: missing.join(' '),
    }
  if (conditions.length)
    return {
      scope,
      decision: 'CONDITIONAL',
      reasons: conditions,
      nextAction: conditions.join(' '),
      nextOwner: issues.find((i) => i.exception?.status === 'pending')!.exception!.owner,
    }
  return {
    scope,
    decision: 'GO',
    reasons: issues.length
      ? issues.map((i) => i.exception!.id + ' accepted with a tested workaround.')
      : ['Required tests, business checks and recovery evidence passed.'],
    nextOwner: decisionOwner,
    nextAction: 'Decide on rollout and monitor the first check.',
  }
}
export type Hours = 4 | 5 | 6
export function allocate(hours: Hours) {
  if (![4, 5, 6].includes(hours)) throw new RangeError('Invalid allocation')
  const teams = [
    { name: 'Open Enrollment', assigned: hours, required: 6 },
    { name: 'Provider Integration', assigned: 8 - hours, required: 4 },
  ].map((t) => ({ ...t, gap: t.required - t.assigned }))
  const note =
    hours === 6
      ? 'Provider is short 2 h. Move dependent matching checks to a later window.'
      : hours === 5
        ? 'Each team is short 1 h. Add a qualified reviewer for both gaps.'
        : 'Enrollment is short 2 h. Move its verification window to protect handover checks.'
  return { teams, note }
}
