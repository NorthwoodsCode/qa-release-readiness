import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { reconcile } from './sql.mjs'

export const site = 'docs/index.html'
export const offline = 'artifacts/Eligibility_Release_Review_Offline.html'
export async function compile() {
  const sql = await reconcile()
  const common = { bundle: true, minify: true, write: false, legalComments: 'inline', target: 'es2020' }
  const [js, css] = await Promise.all([
    build({
      ...common,
      entryPoints: ['src/ui/main.tsx'],
      format: 'iife',
      define: { 'process.env.NODE_ENV': '"production"', SQL_EXAMPLES: JSON.stringify(sql) },
    }),
    build({ ...common, entryPoints: ['src/styles/app.css'] }),
  ])
  const script = js.outputFiles[0].text.replace(/<\/script/gi, (m) => '<\\/' + m.slice(2))
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Release Readiness · 2027 Dental Open Enrollment</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2300685F'/%3E%3Cpath d='M6 15l7 7L26 9' stroke='white' stroke-width='4' fill='none'/%3E%3C/svg%3E">
<style>${css.outputFiles[0].text}</style></head>
<body><div id="root"></div><noscript>Enable JavaScript to review these simulated releases.</noscript>
<script>${script}</script></body></html>
`
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = await compile()
  await Promise.all(['docs', 'artifacts'].map((d) => mkdir(d, { recursive: true })))
  await Promise.all([writeFile(site, html), writeFile(offline, html), writeFile('docs/.nojekyll', '')])
  console.log('Built site and offline copy · ' + Buffer.byteLength(html) + ' bytes each')
}
