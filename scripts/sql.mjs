import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
import { python } from './platform.mjs'

export async function reconcile() {
  const bundle = await build({
    entryPoints: ['src/domain/engine.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  })
  const { execute } = await import(
    'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
  )
  const input = Object.fromEntries(
    ['A', 'B'].map((build) => [
      build,
      execute(build, 'SQL').results.filter((x) => ['M-2048', 'M-1042'].includes(x.person)),
    ]),
  )
  return JSON.parse(python(['tests/reconcile.py', '--engine', JSON.stringify(input)]))
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const examples = await reconcile()
  for (const [name, { rows }] of Object.entries(examples))
    console.table(rows.map((row) => ({ example: name, ...row })))
}
