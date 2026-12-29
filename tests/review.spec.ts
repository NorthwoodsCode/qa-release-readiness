import { test, expect, type Page, type Locator } from '@playwright/test'
import { readFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const offline = pathToFileURL(resolve('artifacts/Eligibility_Release_Review_Offline.html')).href
const tagline = "When passing tests don't tell the whole story."
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const main = (page: Page) => page.getByRole('main')
const decision = (page: Page) => page.getByRole('region', { name: 'Release decision' })
const theme = (page: Page) => page.getByRole('combobox', { name: 'Theme' })
const open = (page: Page) => page.goto('./')
const problems = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page, baseURL }) => {
  const errors: string[] = []
  problems.set(page, errors)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => {
    if (![baseURL, offline].includes(req.url())) errors.push('Unexpected request ' + req.url())
  })
  page.on('requestfailed', (req) => errors.push('Failed ' + req.url()))
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push('HTTP ' + res.status())
  })
})
test.afterEach(async ({ page }) => {
  expect(problems.get(page)).toEqual([])
})

async function layout(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  const small = await page
    .locator('button:visible,select:visible,summary:visible,label:visible,input[type=search]:visible')
    .evaluateAll((nodes) =>
      nodes
        .filter((n) => {
          const r = n.getBoundingClientRect()
          return r.width < 44 || r.height < 44
        })
        .map((n) => n.textContent),
    )
  expect(small).toEqual([])
}
async function initial(page: Page) {
  await expect(page.getByRole('banner').getByText(tagline)).toBeInViewport({ ratio: 1 })
  await expect(main(page).getByRole('heading', { name: 'Open Enrollment · Build A' })).toBeVisible()
  await expect(theme(page)).toBeInViewport({ ratio: 1 })
  for (const text of ['QA recommendation', 'Decision owner · Release Manager', 'Next · Application Engineering', 'HOLD', '123/125', '98.4%', '2Open critical'])
    await expect(decision(page)).toContainText(text)
  await expect(main(page).getByText('Active', { exact: true })).toHaveCount(2)
  await expect(main(page).getByText('Select Plus', { exact: true })).toBeInViewport({ ratio: 1 })
  await expect(main(page).getByText('Select', { exact: true })).toBeInViewport({ ratio: 1 })
  await expect(main(page)).toContainText('M-2048')
  await expect(button(page, 'Jan 1, 2027')).toHaveAttribute('aria-pressed', 'true')
}
for (const [width, height, local] of [
  [1024, 768, true],
  [1280, 800, false],
  [1440, 900, false],
  [768, 1024, true],
  [390, 844, true],
] as const) {
  test(
    'A01–04 A10–11 guided touch ' + width + ' × ' + height + (local ? ' offline' : ' subpath'),
    async ({ page, context }) => {
      await page.setViewportSize({ width, height })
      await context.setOffline(local)
      await page.goto(local ? offline : './')
      await initial(page)
      const tap = async (el: Locator) => {
        await layout(page)
        if (width >= 1024) await expect(el).toBeInViewport({ ratio: 1 })
        await el.tap()
      }
      await tap(button(page, 'Trace plan'))
      await expect(main(page).getByText('First mismatch')).toBeVisible()
      await expect(main(page).getByText('Eligibility API').locator('..').locator('..')).toContainText(
        'First mismatch',
      )
      await tap(button(page, 'Next defect'))
      await expect(main(page)).toContainText('19/20 passed · 95.0%')
      await expect(main(page)).toContainText('Inactive')
      await tap(button(page, 'Test all 4 start dates'))
      await expect(main(page)).toContainText('0/4 starts passed')
      await expect(page.getByRole('cell', { name: 'DATE-01' })).toHaveCount(4)
      await expect(decision(page)).toContainText('123/125')
      await tap(button(page, 'Run corrected build'))
      for (const text of ['125/125', 'PENDING', '0Open critical'])
        await expect(decision(page)).toContainText(text)
      await expect(main(page)).toContainText('Probes 4/4')
      await tap(page.getByText('Business verified', { exact: true }))
      await expect(decision(page)).toContainText('PENDING')
      await expect(decision(page)).toContainText('Rollback rehearsal required.')
      await expect(decision(page)).toContainText('Next · Operations')
      await expect(decision(page)).not.toContainText('Business verification required.')
      await tap(page.getByText('Rollback rehearsed', { exact: true }))
      await expect(decision(page)).toContainText('GO')
      await tap(page.getByRole('navigation').getByRole('button', { name: 'All releases' }))
      await expect(main(page)).toContainText('315/320')
      await expect(main(page).getByRole('button', { name: /Provider Integration/ })).toContainText('HOLD')
      await expect(main(page).getByRole('button', { name: /Member Portal Update/ })).toContainText('GO')
      await layout(page)
      await page.reload()
      await initial(page)
    },
  )
}
test('A01–03 A08 controls and keyboard focus', async ({ page }) => {
  await open(page)
  for (const label of ['Dec 31, 2026', 'Jan 2, 2027']) {
    await button(page, label).click()
    await expect(main(page)).toContainText('Exact plan · Pass')
  }
  await button(page, 'Trace plan').focus()
  await page.keyboard.press('Enter')
  await expect(main(page)).toBeFocused()
  await expect(main(page)).toContainText('Select Plus (P)')
  await button(page, 'Dec 31, 2026').click()
  await expect(main(page)).not.toContainText('First mismatch')
  await button(page, 'Next defect').click()
  await button(page, 'Dec 31, 2026').click()
  await expect(main(page).getByText('Inactive', { exact: true })).toHaveCount(2)
  await button(page, 'Jan 2, 2027').click()
  await expect(main(page).getByText('Active', { exact: true })).toHaveCount(2)
  await button(page, 'Show guidance').click()
  await expect(main(page)).toContainText('Test every sample')
  await button(page, 'Capacity').click()
  await button(page, 'Review').click()
  await expect(button(page, 'Jan 2, 2027')).toHaveAttribute('aria-pressed', 'true')
})
test('A04–05 A08 retained evidence, automatic probes, withdrawals, failures, rerun and export', async ({
  page,
}) => {
  await open(page)
  await button(page, 'Run corrected build').dblclick()
  await page.getByText('Business verified', { exact: true }).click()
  await page.getByText('Rollback rehearsed', { exact: true }).click()
  await expect(decision(page)).toContainText('GO')
  await button(page, 'Compare A/B').click()
  await expect(main(page)).toContainText('2 changed cases')
  await expect(main(page)).toContainText('automatic')
  await expect(page.getByRole('cell', { name: 'Verified fixed in B' })).toHaveCount(2)
  await button(page, 'Inspect Build A').click()
  await expect(page.getByRole('status')).toContainText('RUN-001 · HOLD')
  await initial(page)
  await button(page, 'Release brief').click()
  await expect(page.getByRole('article')).toContainText('HOLD')
  await button(page, 'All releases').click()
  await expect(page.getByRole('button', { name: /Open Enrollment/ })).toContainText('GO')
  await button(page, 'Review').click()
  await button(page, 'Return to Build B').click()
  await page.getByText('Rollback rehearsed', { exact: true }).click()
  await expect(decision(page)).toContainText('PENDING')
  await button(page, 'Evidence').click()
  await button(page, 'Checks').click()
  await button(page, 'Simulate failure · Business verification').click()
  await button(page, 'Review').click()
  await expect(decision(page)).toContainText('HOLD')
  await button(page, 'Review failure').click()
  await button(page, 'Clear failure · Business verification').click()
  await button(page, 'Review').click()
  await expect(decision(page)).toContainText('PENDING')
  await page.getByText('Business verified', { exact: true }).click()
  await page.getByText('Rollback rehearsed', { exact: true }).click()
  await button(page, 'Run corrected build').click()
  await expect(decision(page)).toContainText('PENDING')
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0)
  await button(page, 'Capacity').click()
  await button(page, '4 / 4').click()
  await button(page, 'Evidence').click()
  await button(page, 'History').click()
  await expect(main(page)).toContainText('RUN-003')
  const download = page.waitForEvent('download')
  await button(page, 'Export JSON').click()
  const record = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  expect(record.runs).toHaveLength(3)
  expect(record.runs[0].initial.execution.probes).toBeNull()
  expect(record.runs[0].current.execution.probes).toHaveLength(4)
  expect(record.runs[0].current.recommendation.decision).toBe('HOLD')
  expect(record.runs[1].initial.recommendation.decision).toBe('PENDING')
  expect(record.runs[1].current.recommendation.decision).toBe('GO')
  expect(record.runs[1].current.execution.results).toHaveLength(125)
  expect(record.runs[1].changes).toHaveLength(2)
  expect(record.runs[2].current.proof.business).toBe('missing')
  expect(record.staffing.teams[0].gap).toBe(2)
  expect(record.events.some((e: { action: string }) => e.action.includes('failed'))).toBe(true)
  await button(page, 'Reset').click()
  await initial(page)
  await button(page, 'Capacity').click()
  await expect(button(page, '6 / 2')).toHaveAttribute('aria-pressed', 'true')
})
test('A08–09 ledger filters, trace links, SQL, policy and cleared selections', async ({ page }) => {
  await open(page)
  await button(page, 'Evidence').click()
  const rows = page.getByRole('table', { name: 'Regression results' }).locator('tbody tr')
  await expect(rows).toHaveCount(125)
  await button(page, 'Failures only').click()
  await expect(rows).toHaveCount(2)
  await page.getByLabel('Suite', { exact: true }).selectOption('date')
  await expect(rows).toHaveCount(1)
  await page.getByRole('searchbox').fill('q-empty')
  await expect(main(page)).toContainText('No matching cases')
  await button(page, 'Clear filters').click()
  await page.getByRole('searchbox').fill('m-2048')
  await expect(rows).toHaveCount(7)
  await button(page, 'PLAN-01').click()
  await expect(main(page)).toContainText('First mismatch')
  await button(page, 'Evidence').click()
  await expect(rows).toHaveCount(7)
  await button(page, 'Clear filters').click()
  await button(page, 'T02').click()
  await expect(main(page)).toContainText('M-1042')
  await button(page, 'Evidence').click()
  await button(page, 'SQL').click()
  await expect(main(page)).toContainText('Precomputed SQLite examples')
  for (const name of ['plan', 'status', 'quality']) {
    await button(page, name + '.sql').click()
    expect((await page.locator('pre').textContent())?.trim()).toBe(
      readFileSync('sql/' + name + '.sql', 'utf8').trim(),
    )
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(
      name === 'plan' ? 12 : name === 'status' ? 6 : 8,
    )
  }
  await button(page, 'Policy').click()
  await expect(main(page)).toContainText('ST-26')
  await expect(main(page)).toContainText('105 plan cases and 20 eligibility cases')
  await expect(main(page)).toContainText('January 4, 2027 simulation replays eligibility effective January 1, 2027')
  await expect(main(page)).toContainText('1 repeat and 3 additional starts')
  await expect(main(page)).toContainText('4 targeted probes · not yet run')
  const additional = page.getByRole('table', { name: 'Additional checks' })
  await expect(additional.getByText('Not run in this simulation')).toHaveCount(3)
  for (const check of ['Peak enrollment traffic', 'Household access', 'Service timeout'])
    await expect(additional).toContainText(check)
  await button(page, 'Reset').click()
  await button(page, 'Evidence').click()
  await expect(rows).toHaveCount(125)
})
test('A06–07 independent details, filters and planning notes', async ({ page }) => {
  await open(page)
  await button(page, 'All releases').click()
  for (const word of ['313/320', '3 open critical', 'HOLD · 2', 'GO · 1', 'CONDITIONAL · 1'])
    await expect(main(page)).toContainText(word)
  await expect(main(page)).toContainText('Each release is assessed independently')
  const portal = main(page).getByRole('button', { name: /Member Portal Update/ })
  for (const item of ['96.2%', 'GO', 'Spacing', 'EX-11 · accepted']) await expect(portal).toContainText(item)
  const provider = main(page).getByRole('button', { name: /Provider Integration/ })
  for (const item of ['99.1%', 'HOLD', 'Wrong dependent']) await expect(provider).toContainText(item)
  await button(page, 'HOLD · 2').click()
  await expect(main(page)).toContainText('313/320')
  await button(page, 'All · 4').click()
  for (const [release, reason] of [
    ['Open Enrollment', 'PLAN-01'],
    ['Member Portal Update', 'EX-11'],
    ['Provider Integration', 'Provider team'],
    ['Reporting Enhancement', 'EX-24'],
  ]) {
    await main(page)
      .getByRole('button', { name: new RegExp(release) })
      .click()
    await expect(main(page)).toContainText(reason)
    await button(page, 'Release brief').click()
    await expect(page.getByRole('article')).toContainText(release)
    await button(page, 'All releases').click()
  }
  await button(page, 'Capacity').click()
  await expect(main(page)).toContainText('8 hours available · 10 required · 2 uncovered')
  await expect(main(page)).toContainText('Enrollment / Provider Integration')
  for (const [choice, gaps, action] of [
    ['6 / 2', ['0 h', '2 h'], 'Move dependent matching checks'],
    ['4 / 4', ['2 h', '0 h'], 'Move its verification window'],
    ['5 / 3', ['1 h', '1 h'], 'Escalate both gaps'],
  ] as const) {
    await button(page, choice).click()
    await expect(page.locator('tbody td:last-child')).toHaveText([...gaps])
    await expect(main(page)).toContainText(action)
  }
  await button(page, 'Review').click()
  await initial(page)
  await button(page, 'Release brief').click()
  await expect(page.getByRole('article')).toContainText('Each team is short 1 h')
  await expect(button(page, 'Print / Save PDF')).toBeVisible()
})
test('A11 small-screen secondary controls stay contained', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  for (const label of [
    'Evidence',
    'SQL',
    'quality.sql',
    'History',
    'Checks',
    'Policy',
    'Capacity',
    'All releases',
    'Review',
    'Release brief',
  ]) {
    await button(page, label).click()
    await layout(page)
  }
})
test('Theme persists independently of the review and fits at header breakpoints', async ({ page }) => {
  await open(page)
  const picker = theme(page)
  const header = page.getByRole('banner')
  await expect(picker).toHaveValue('light')
  await page.evaluate(() => localStorage.setItem('qa-release-readiness.theme', 'retired'))
  await page.reload()
  await expect(picker).toHaveValue('light')
  await expect(picker.locator('option')).toHaveText(['Light', 'Dark', 'Evergreen'])
  await button(page, 'Run corrected build').first().click()
  await page.getByText('Business verified', { exact: true }).click()
  await picker.focus()
  await page.keyboard.press('ArrowDown')
  await expect(picker).toHaveValue('dark')
  await expect(header).toHaveCSS('background-color', 'rgb(20, 37, 48)')
  await picker.selectOption('evergreen')
  await expect(header).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(header).toHaveCSS('color', 'rgb(0, 73, 137)')
  await expect(decision(page)).toContainText('PENDING')
  await page.getByText('Rollback rehearsed', { exact: true }).click()
  await expect(decision(page)).toContainText('GO')
  await button(page, 'Reset').click()
  await initial(page)
  await expect(picker).toHaveValue('evergreen')
  await page.reload()
  await expect(picker).toHaveValue('evergreen')
  await expect(button(page, 'Trace plan')).toHaveCSS('background-color', 'rgb(0, 136, 62)')
  await expect(button(page, 'Run corrected build').first()).toHaveCSS('border-top-color', 'rgb(115, 192, 84)')
  for (const width of [390, 450, 720, 721, 940, 1001, 1023, 1024, 1131, 1241]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(picker).toBeInViewport({ ratio: 1 })
    await expect(button(page, 'Reset')).toBeInViewport({ ratio: 1 })
    await layout(page)
  }
  await picker.selectOption('light')
  await page.reload()
  await expect(picker).toHaveValue('light')
})

test('Themes work offline when browser storage is blocked', async ({ page, context }) => {
  await context.setOffline(true)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    })
  })
  await page.goto(offline)
  await expect(theme(page)).toHaveValue('light')
  await theme(page).selectOption('dark')
  await button(page, 'Trace plan').click()
  await expect(main(page).getByText('First mismatch')).toBeVisible()
  await expect(theme(page)).toHaveValue('dark')
  await theme(page).selectOption('evergreen')
  await expect(main(page).getByText('First mismatch')).toBeVisible()
  await page.reload()
  await expect(theme(page)).toHaveValue('light')
})

test('A12 single-page US Letter briefs and current decisions', async ({ page }) => {
  await open(page)
  mkdirSync('artifacts', { recursive: true })
  for (const [build, decision] of [
    ['A', 'HOLD'],
    ['B', 'GO'],
  ]) {
    if (build === 'B') {
      await button(page, 'Run corrected build').click()
      await page.getByText('Business verified', { exact: true }).click()
      await page.getByText('Rollback rehearsed', { exact: true }).click()
    }
    await theme(page).selectOption(build === 'A' ? 'dark' : 'evergreen')
    await page.emulateMedia({ media: 'print' })
    const brief = page.getByRole('article')
    await expect(brief).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(brief).toHaveCSS('color', 'rgb(16, 47, 62)')
    await expect(brief).toContainText('QA recommendation')
    await expect(brief).toContainText('Decision owner · Release Manager')
    await expect(brief).toContainText(decision)
    await expect(brief).toContainText('No affiliation')
    await expect(page.getByRole('navigation')).toHaveCount(0)
    const pdf = await page.pdf({
      path: 'artifacts/Release_Brief_' + build + '.pdf',
      preferCSSPageSize: true,
      printBackground: true,
    })
    const data = pdf.toString('latin1')
    expect(data.match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
    expect(data).toMatch(/\/MediaBox\s*\[0 0 612 792\]/)
    await page.emulateMedia({ media: 'screen' })
  }
})

test('Decision recap follows the selected evidence and prints a single Letter page', async ({
  page,
  context,
}) => {
  await context.setOffline(true)
  await page.goto(offline)
  const click = async (name: string) => button(page, name).first().click()
  await click('All releases')
  await expect(button(page, 'Decision recap')).toHaveCount(0)
  await click('Review')
  await click('Run corrected build')
  const recap = page.getByRole('article', { name: 'Open Enrollment decision recap' })
  async function check(decision: string) {
    await click('All releases')
    await click('Decision recap')
    await expect(recap.getByRole('img', { name: /123 passed and 2 failed/ })).toBeVisible()
    await expect(recap.locator('.squares .pass')).toHaveCount(123)
    await expect(recap.locator('.squares .fail')).toHaveCount(2)
    await expect(recap.locator('.flow .diverges')).toContainText('Eligibility API')
    await expect(recap.locator('.path .badge')).toHaveText(['HOLD', 'PENDING', decision])
    await expect(recap.getByText('Verified fixed in B', { exact: true })).toHaveCount(2)
    await expect(recap).toContainText('0/4')
    await expect(recap).toContainText('4/4')
    await theme(page).selectOption(decision === 'HOLD' ? 'evergreen' : 'dark')
    await page.emulateMedia({ media: 'print' })
    await expect(recap).toBeVisible()
    await expect(recap).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(theme(page)).toHaveCount(0)
    await expect(page.getByRole('banner').getByText(tagline)).toBeVisible()
    await expect(button(page, 'Reset')).toHaveCount(0)
    await expect(recap).toContainText('No affiliation')
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await expect(button(page, 'Back to releases')).toHaveCount(0)
    const pdf = await page.pdf({
      path: decision === 'GO' ? 'artifacts/Decision_Recap.pdf' : undefined,
      preferCSSPageSize: true,
      printBackground: true,
    })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
    expect(pdf.toString('latin1')).toMatch(/\/MediaBox\s*\[0 0 612 792\]/)
    await page.emulateMedia({ media: 'screen' })
  }
  await check('PENDING')
  await click('Review')
  await page.getByText('Business verified', { exact: true }).click()
  await page.getByText('Rollback rehearsed', { exact: true }).click()
  await check('GO')
  await expect(recap).toContainText('Next · Release Manager')
  for (const [width, height] of [
    [1280, 800],
    [1024, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await layout(page)
  }
  await click('Back to releases')
  await click('Evidence')
  await click('Checks')
  await click('Simulate failure · Rollback rehearsal')
  await click('Review')
  for (const text of ['125/125', 'HOLD', 'Rollback rehearsal failed.', 'Next · Operations'])
    await expect(decision(page)).toContainText(text)
  await check('HOLD')
  await expect(recap).toContainText('Rollback rehearsal · failed')
  await click('Evidence')
  await click('Checks')
  await click('Clear failure · Rollback rehearsal')
  await click('Review')
  await expect(decision(page)).toContainText('PENDING')
  await expect(decision(page)).toContainText('Rollback rehearsal required.')
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(1)
  await click('Reset')
  await initial(page)
})
