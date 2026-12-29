import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { offline, site } from './build.mjs'
import { python } from './platform.mjs'
function run(...args) {
  const r = spawnSync(process.execPath, [process.env.npm_execpath, 'run', ...args], { stdio: 'inherit' })
  if (r.status !== 0) throw r.error ?? new Error('Failed npm run ' + args[0])
}
mkdirSync('artifacts', { recursive: true })
const file = 'artifacts/verification.md'
writeFileSync(file, '# Verification incomplete\n\nSee the command output for details.\n')
run('typecheck')
run('test', '--', '--reporter=json', '--outputFile=artifacts/unit-results.json')
const unit = JSON.parse(readFileSync('artifacts/unit-results.json', 'utf8'))
assert(unit.numPassedTests > 0 && unit.numTotalTests === unit.numPassedTests)
run('test:sql')
run('build')
const html = readFileSync(site, 'utf8')
assert.equal(html, readFileSync(offline, 'utf8'))
assert.deepEqual(readdirSync('docs').sort(), ['.nojekyll', 'index.html'])
python(['tests/artifact.py'])
assert(!/sourceMappingURL|BUILD_SPEC|recruiting\./i.test(html))
run('test:e2e')
const { stats } = JSON.parse(readFileSync('artifacts/browser-results.json', 'utf8'))
assert(stats.expected > 0 && !stats.unexpected && !stats.flaky && !stats.skipped)
const report = [
  '# Release Readiness verification',
  '',
  'Local checks passed with Node ' +
    process.version +
    ', ' +
    python(['--version']).trim() +
    ' and Chromium via Playwright ' +
    JSON.parse(readFileSync('node_modules/playwright/package.json', 'utf8')).version +
    '.',
  '',
  '- Strict TypeScript check passed.',
  '- ' + unit.numPassedTests + ' domain and state tests passed.',
  '- SQLite agreed with both builds for six layer comparisons and three status checks per build. All four anomalies were detected per build.',
  '- ' +
    stats.expected +
    ' Chromium tests passed. No skips or retries. Touch layouts covered 1440×900, 1280×800, 1024×768, 768×1024 and 390×844.',
  '- Repository subpath and disconnected file walkthroughs passed. Both release briefs and the decision recap fit on one Letter page each. The recap was tested with PENDING, GO and HOLD.',
  '- Site and offline HTML are byte-identical. SHA-256 ' +
    createHash('sha256').update(html).digest('hex') +
    '.',
  '',
  'These checks use synthetic data and browser emulation. Physical tablet, deployment and hosted CI are outside the local results.',
  '',
].join('\n')
writeFileSync(file, report)
console.log(report)
