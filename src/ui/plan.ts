import { labels, productForLabel, productLayer, records } from '../domain/engine'
import type { Layer, PlanResult, Product } from '../domain/types'
import { segments } from '../fixtures/source'

interface Field {
  name: string
  expected: string
  source: string
  api: string
  portal: string
}

const status = (active: boolean) => active ? 'Active' : 'Inactive'
const products = (value: string) => value === '-' ? [] : ([...value] as Product[])
function productName(values: Product[], layer: Layer, empty: string) {
  const names = values.filter((code) => productLayer(code) === layer).map((code) => labels[code])
  if (names.length < 2) return names[0] ?? empty
  const problem = new Set(names).size === 1 ? 'Duplicate' : 'Conflicting'
  return problem + ' · ' + names.join(' + ')
}

// Compare one field through all four stages. A label with no known layer stays unclassified.
export function planEvidence(item: PlanResult) {
  const expected = products(item.expected)
  const source = records(segments, item.person, item.asOf).map((row) => row.product)
  const api = products(item.api)
  const observed: Product[] = []
  const unknown: string[] = []
  for (const name of item.portalObservation.labels) {
    const code = productForLabel(name)
    if (code) observed.push(code)
    else unknown.push(name || '(blank)')
  }
  const layerField = (layer: Layer, name: string): Field => {
    const wanted = productName(expected, layer, 'None')
    const empty = wanted === 'None' ? 'None' : 'Missing'
    return {
      name,
      expected: wanted,
      source: productName(source, layer, empty),
      api: productName(api, layer, empty),
      portal: productName(observed, layer, empty),
    }
  }
  const active: Field = {
    name: 'Status',
    expected: status(expected.length > 0),
    source: status(source.length > 0),
    api: status(item.apiActive),
    portal: status(item.portalObservation.active),
  }
  const basic = layerField('basic', 'Basic')
  const supplemental = layerField('supplemental', 'Supplemental')
  const fields = [active, basic, supplemental]
  if (unknown.length) {
    fields.push({ name: 'Unknown label', expected: 'None', source: 'None', api: 'None', portal: unknown.join(' + ') })
  }
  const mismatch = (f: Field) => [f.source, f.api, f.portal].some((v) => v !== f.expected)
  const focus = mismatch(supplemental) ? supplemental : fields.find(mismatch) ?? supplemental
  return { fields, focus, supplemental, unknown }
}

export function traceExplanation(item: PlanResult) {
  const { focus, unknown } = planEvidence(item)
  const { expected, source, api, portal } = focus
  if (unknown.length) return 'Unrecognized portal label · ' + unknown.join(' + ') + '. Check the coverage layer.'
  if (source !== expected) return 'The dated records differ from the accepted election.'
  if (portal === 'Missing') return 'The portal has no observed value for this field.'
  if (portal !== api) return 'The API returned ' + api + '. The portal displayed ' + portal + '.'
  if (api !== expected) return 'The API returned ' + api + ' instead of ' + expected + '. The portal repeated the error.'
  return 'The approved plan, dated records, API and portal agree on this date.'
}
