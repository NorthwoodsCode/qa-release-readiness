# Release Readiness

### *When passing tests don't tell the whole story.*

This dashboard helps QA teams decide whether to recommend a release by showing what failed, who could be affected, and what evidence is still missing.

**2027 Dental Open Enrollment · Independent simulation · Synthetic data**

[Open the live demo](https://northwoodscode.github.io/qa-release-readiness/) · [Follow the 90-second walkthrough](DEMO.md) · [Inspect the test plan](TEST_PLAN.md)

For an offline demo, download the raw [HTML file](docs/index.html) and open it in a browser. The demo runs without installation or Wi-Fi.

![Build A passes 123 of 125 checks. The accepted election and dated records say Select Plus. The API first returns Select and the member portal repeats it.](media/plan-trace.png)

**I would hold the enrollment change.** A member could rely on an old plan. Another member could see an inactive status on their first eligible day. Both failures change what a person is told about their coverage.

## How I would investigate

1. **Find the first wrong answer.** Select **Trace plan** and switch between December 31, January 1 and January 2. Only the handover date fails. The [SQLite comparison](sql/plan.sql) joins on person, date and coverage layer so the expected `P` and actual `S` appear together.
2. **Challenge the test coverage.** The status suite passed 19 of 20 cases, but only one exercised a first day. Select **Next defect → Test all 4 start dates**. All four fail. One repeats the original failure, so the probes stay outside the 125-case denominator. Estimating exposure would require a population query.
3. **Retest against the same expectations.** Select **Run corrected build**. Only two regression results change. Record **Business verified** and **Rollback rehearsed** to reach GO. Withdraw either confirmation to return to PENDING.

![Select changes to Select Plus and Inactive changes to Active. QA moves from HOLD to PENDING after retest and to GO after business verification and rollback rehearsal.](media/retest.png)

The **Release Manager** owns the rollout decision. After a retest, **All releases → Decision recap** gives a printable one-page account of the investigation, the evidence still missing and the recovery trigger.

## Which release can go independently?

| Simulated release | Tests passed | QA recommendation | Deciding evidence |
| --- | ---: | --- | --- |
| Provider Integration | 110/111 · 99.1% | **HOLD** | A subscriber was matched to the wrong dependent. The provider team must fix and retest. |
| Member Portal Update | 25/26 · 96.2% | **GO** | The only issue is spacing. The owner accepted EX-11 with a tested workaround. |
| Reporting Enhancement | 55/58 · 94.8% | **CONDITIONAL** | A verified internal view is available. The reporting owner still needs to accept EX-24. |

**Try the staffing decision.** In **Capacity**, give Provider Integration its full four hours. Enrollment now lacks two hours. The planning note changes while completed results stay intact.

[Case-level A/B comparison](media/comparison.png) · [Four-release portfolio](media/portfolio.png)

## Dashboard themes

Use the selector next to **Reset** to switch between [Light](media/opening.png), [Dark](media/opening-dark.png) and [Aspirus](media/opening-aspirus.png) during a review. Light is the default. The browser remembers the theme when local storage is available. Reset clears the review and keeps your theme. Printed briefs and recaps always use the light palette.

The Aspirus theme uses the two greens, blue and white from [Aspirus Health’s public logo](https://www.aspirus.org/Uploads/Public/Images/Design/Aspirus_Logo2021_Hrz_rgb.svg). Pale backgrounds and darker green text improve readability. This independent demo has no affiliation with Aspirus Health.

## Reproduce the evidence

The [expected plan matrix](src/fixtures/expected.json) is independent of the [dated records](src/fixtures/source.ts). The [regression tests](tests/domain.test.ts) require the exact two failures in A. The [browser tests](tests/review.spec.ts) repeat the walkthrough offline and under a repository path, verify exported JSON and check the printed recommendations.

For a quick local check with Python 3 and SQLite, run `python3 tests/reconcile.py`. For the full workflow, use the setup below and run `npm run verify`.

<details>
<summary><strong>Developer setup, verification commands and generated files</strong></summary>

### Run locally

The generated page needs no installation, server or network. For development use Node 24.24.0 (pinned in `.nvmrc`), npm 11.21.3 and Python 3.12.3 with SQLite. These versions were exercised on Linux. With nvm, use `nvm install` and `nvm use` here. On Windows select the same Node version and make Python available via `py -3`, `python` or `python3`. Linux uses `python3` or `python`. Keep Python assertions enabled.

```sh
npm ci
npx playwright install chromium
npm run dev
```

Open [the loopback preview](http://127.0.0.1:4173/qa-release-readiness/). Development recompiles on page load. Stop it with Ctrl+C. Browser installation requires access to the download host and a writable browser cache. Minimal Linux hosts may need `npx playwright install --with-deps chromium` with permission to install system libraries. The Windows path is provided for portability and was not tested on Windows.

| Command | Result |
| --- | --- |
| `npm run typecheck` | Strict TypeScript for the application and tests |
| `npm test` | Vitest model, policy and state assertions |
| `npm run test:sql` | SQLite queries, anomaly assertions and TypeScript parity |
| `npm run build` | Identical Pages and offline files, including tested SQL results |
| `npm run preview` | Serve the built page at the same loopback URL until Ctrl+C |
| `npm run test:e2e` | Test the built files in Chromium. A temporary server uses 127.0.0.1 port 4282 |
| `npm run verify` | Type check, domain tests, SQLite, rebuild, artifact checks, browser tests and report |
| `npm run package` | Full verification plus README visuals, screenshots, ZIP, extraction and offline smoke test |

Run all commands from the repository root. `npm run package` produces the following deliverables. The generated `artifacts/` directory stays local.

| File | Purpose |
| --- | --- |
| `docs/index.html`, `docs/.nojekyll` | Ready-to-serve static site |
| `artifacts/Eligibility_Release_Review_Offline.html` | Open directly with Wi-Fi disabled |
| `artifacts/Release_Brief_A.pdf`, `artifacts/Release_Brief_B.pdf` | US Letter handout and confirmed retest example |
| `artifacts/Decision_Recap.pdf` | Visual case study with the original trace, retest and confirmed decision |
| `artifacts/verification.md` | Results from the last local verification |
| `artifacts/Release_Readiness_Source.zip` | Allowlisted source, lockfile, Pages output, tests, screenshots, docs and CI |

</details>

<details>
<summary><strong>Architecture, evidence and decision rules</strong></summary>

- **Model.** [Dated records](src/fixtures/source.ts) are authored independently of the [expected products](src/fixtures/expected.json). [Boundary cases](src/fixtures/boundary.json) exercise a separate status-only service. The [engine](src/domain/engine.ts) validates calendar dates without local time conversions, keeps raw rows for duplicate detection and compares person, date, layer, exact product and label. Each case contributes one outcome.
- **Reproduction.** A selects the outgoing supplemental product on an adjacent switch and excludes the start in the status service. B uses current segments and includes both endpoints. Four focused probes repeat T02 and add three start dates. They never change the 125-case denominator. The examples show reproducibility. They cannot estimate production exposure.
- **Evidence.** [Read-only SQLite](sql/) compares person, date and layer before comparing actual and expected values. Run `python3 tests/reconcile.py` for SQLite alone. The npm runner also checks the engine for both builds. The browser shows those precomputed outputs and never connects to a database.
- **Decisions.** [One policy](src/domain/decision.ts) evaluates blockers, incomplete evidence, pending exceptions and readiness in that order. A recommendation applies only to the affected scope. Historical snapshots are fixed inputs. Executed equals pass plus fail. Planned adds blocked and unrun. Portfolio rates divide total passes by total executions, and open issues count distinct IDs.
- **Session.** [Reducer state](src/state/session.ts) retains initial and current run records, role evidence and ordered events in memory. Each new run needs fresh confirmations. Refresh or Reset clears the session. Use Evidence → Export JSON to preserve the record or Release brief → Print / Save PDF for a one-page summary. On restricted tablets the brief can be read on screen.
- **Build.** React renders a local UI. esbuild inlines the production JavaScript, styles, SVG and fixtures as one classic script and stylesheet. The same UTF-8 page works under a project subpath and via a file URL.

</details>

## Assumptions and limits

No affiliation with or endorsement by Delta Dental of Wisconsin. All records, defects, systems, metrics and release decisions are fictional.

The fictional review date is January 4, 2027. Processing is complete for the selected date. M-2048 submitted October 14 and the simulated load completed December 10. Household suffixes link subscriber and dependent IDs without merging records. The short test intervals are deliberate boundary examples. The independent comparison releases need no extra probes. Reporting groups three failures under one issue. Deadlines are inclusive. Eight specialist hours apply only to the next verification window.

ST-26 is the separate prior stable build. Recovery, business checks, approvals and staffing are exercises. No button deploys code. This project has no authentication, external data, analytics, clinical logic, claims processing or live insurer integration. It provides no insurance advice.

## Public context

| Public source | Relevance to the scenario |
| --- | --- |
| [Wisconsin 2027 open enrollment](https://dpm.wi.gov/Pages/HR_Admin/OE.aspx) | The October 5–30, 2026 state enrollment window and January 1, 2027 effective date inform the supplemental and dependent examples. |
| [Supplemental dental plans](https://www4.deltadentalwi.com/state-of-wi/major-coverage) | Select, Select Plus, renewal and combined basic and supplemental elections motivate the product matrix. |
| [Wisconsin ETF effective dates](https://etf.wi.gov/insurance/dental-insurance/enroll-or-make-changes-dental-vision-and-accident-plan) | Annual enrollment, hiring and life events can have different effective dates. |
| [Employer tools](https://www4.deltadentalwi.com/employer/registration) and [member eligibility](https://deltadentalwiblog.com/managing-your-dental-benefits-in-5-minutes/) | The public endpoints of the scenario motivate the workflow. The services connecting them are invented. |

These links are for readers. The application makes no requests to these sites.

## GitHub Pages

The checked-in site is ready for branch-based publication. After an authorized push, use **Settings → Pages → Deploy from a branch → master → /docs → Save**. This working repository uses `master`. Choose the actual publishing branch if renamed, for example `main`. See [GitHub’s publishing-source instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

The read-only [CI workflow](.github/workflows/ci.yml) verifies pushes and pull requests, then compares the tracked site with a clean rebuild. Regenerate and include the Pages files with source changes. CI has no publishing step. Local results do not establish a live URL.
