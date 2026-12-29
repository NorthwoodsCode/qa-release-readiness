import type { Segment, Product } from '../domain/types'

// Source records are independent of the test matrix. The suffix groups households.
export const election = {
  person: 'M-2048',
  submitted: '2026-10-14',
  loaded: '2026-12-10',
  status: 'Accepted',
  product: 'P',
  effective: '2027-01-01',
}
function period(person: string, product: Product, from = 2026, through = 2027): Segment {
  return {
    person,
    product,
    layer: product === 'U' || product === 'V' ? 'basic' : 'supplemental',
    start: from + '-01-01',
    end: through + '-12-31',
  }
}
const old = (id: string, p: Product) => period(id, p, 2026, 2026)
const incoming = (id: string, p: Product) => period(id, p, 2027)
export const segments: readonly Segment[] = [
  period('M-2048', 'U'),
  old('M-2048', 'S'),
  incoming('M-2048', 'P'),
  period('M-2110', 'U'),
  old('M-2110', 'S'),
  incoming('M-2110', 'S'),
  period('M-2111', 'U'),
  old('M-2111', 'P'),
  incoming('M-2111', 'P'),
  period('M-2112', 'U'),
  old('M-2113', 'V'),
  incoming('M-2113', 'V'),
  period('M-2114', 'U'),
  incoming('M-2114', 'S'),
  period('M-2115', 'U'),
  incoming('M-2115', 'P'),
  period('M-2116', 'U'),
  old('M-2116', 'S'),
  period('M-2117', 'U'),
  old('M-2117', 'P'),
  incoming('M-2118', 'V'),
  old('M-2119', 'V'),
  period('M-2120', 'U'),
  period('M-2120', 'S'),
  incoming('D-2120', 'U'),
  incoming('D-2120', 'S'),
  period('M-2121', 'U'),
  period('M-2121', 'P'),
  old('D-2121', 'U'),
  old('D-2121', 'P'),
]
