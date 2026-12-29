export type Build = 'A' | 'B'
export type Product = 'U' | 'S' | 'P' | 'V'
export type Layer = 'basic' | 'supplemental'
export interface Segment {
  person: string
  layer: Layer
  product: Product
  start: string
  end: string
}
export type Outcome = 'pass' | 'fail' | 'blocked' | 'unrun'
interface Result {
  caseId: string
  person: string
  asOf: string
  expected: string
  api: string
  portal: string
  outcome: Outcome
  defectIds: string[]
  traceId: string
  assertions: Record<string, boolean>
}
export interface PlanResult extends Result {
  suite: 'plan'
  apiActive: boolean
  portalObservation: { active: boolean; labels: readonly string[] }
}
export type CaseResult = PlanResult | (Result & { suite: 'date' | 'probe' })
export interface Run {
  id: string
  build: Build
  results: readonly CaseResult[]
  probes: readonly CaseResult[] | null
}
export type Gate = 'business' | 'operations'
export type Status = 'missing' | 'verified' | 'failed'
export type Binding = { release: string; build: string; runId: string }
export type Proof = Binding & Record<Gate, Status>
export type Decision = 'HOLD' | 'PENDING' | 'CONDITIONAL' | 'GO'
export type Recommendation = {
  decision: Decision
  reasons: string[]
  scope: string
  nextAction: string
  nextOwner: string
}
export interface Issue {
  id: string
  severity: 'Critical' | 'High' | 'Medium' | 'Low'
  priority: string
  blocking: boolean
  summary: string
  owner: string
  action: string
  exception?: {
    id: string
    owner: string
    deadline: string
    workaround: string
    tested: boolean
    status: 'accepted' | 'pending' | 'rejected'
  }
}
export type Counts = Record<Outcome, number>
export interface Release extends Binding {
  scope: string
  counts: Counts
  issues: Issue[]
  proof: Proof
  mandatoryFailed: boolean
  failedByIssue: string[]
  execution?: Run
}
