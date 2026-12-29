import { chromium } from 'playwright'
import { appendFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { python } from './platform.mjs'
import { offline } from './build.mjs'

const archive = 'artifacts/Release_Readiness_Source.zip'
const unpacked = await mkdtemp(join(tmpdir(), 'release-check-'))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(5000)
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const save = async (name) => {
    await page.mouse.move(0, 0)
    await page.screenshot({ path: 'media/' + name + '.png', animations: 'disabled' })
  }
  await mkdir('media', { recursive: true })
  await page.goto(pathToFileURL(resolve(offline)).href)
  await page.getByText('Exact plan · Fail').waitFor()
  await save('opening')
  const theme = page.getByRole('combobox', { name: 'Theme' })
  for (const value of ['dark', 'evergreen']) {
    await theme.selectOption(value)
    await save('opening-' + value)
  }
  await theme.selectOption('light')
  for (const label of ['Trace plan', 'Next defect', 'Test all 4 start dates', 'Run corrected build'])
    await click(label)
  await page.getByText('Business verified', { exact: true }).click()
  await page.getByText('Rollback rehearsed', { exact: true }).click()
  await click('Compare A/B')
  await page.getByText(/2 changed cases/).waitFor()
  await save('comparison')
  await click('All releases')
  await page.getByText(/315\/320/).waitFor()
  await save('portfolio')
  await click('Decision recap')
  // Use the real confirmed run for the README, without a second set of fixture values.
  await page.setViewportSize({ width: 1280, height: 1500 })
  await page.locator('.recap-intro').screenshot({ path: 'media/plan-trace.png' })
  await page.locator('.recap-outcome').screenshot({ path: 'media/retest.png' })
  const count = python(['scripts/pack.py', archive, unpacked]).trim()
  await page.goto(pathToFileURL(join(unpacked, 'docs', 'index.html')).href)
  await page.getByText('Exact plan · Fail').waitFor()
  await click('Trace plan')
  await page.getByText('First mismatch').waitFor()
  const summary =
    'Source ZIP verified. All ' +
    count +
    ' allowlisted files matched after extraction. The extracted page opened offline and traced the original discrepancy.'
  await appendFile('artifacts/verification.md', '\n' + summary + '\n')
  console.log(summary)
} finally {
  await browser.close()
  await rm(unpacked, { force: true, recursive: true })
}
