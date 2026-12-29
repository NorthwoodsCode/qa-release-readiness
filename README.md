# Release Readiness · 2027 Dental Open Enrollment

**Independent simulation · Synthetic data**

No affiliation with or endorsement by Delta Dental of Wisconsin. All records, defects, systems, metrics and release decisions are fictional.

An active member can still be on the wrong plan. On January 1, the accepted supplemental election for M-2048 is Select Plus. Build A shows Select. The same release gives M-1042 an incorrect inactive status on the first eligible day. QA recommends **HOLD** even with 123 of 125 tests passing. The Release Manager owns the rollout decision.

Open [the self-contained page](docs/index.html) locally in a JavaScript-capable browser. Download the file first if a repository viewer shows the HTML source. Try the [seven-tap review](DEMO.md) or inspect the [test plan and recorded checks](TEST_PLAN.md).

[Opening view](media/opening.png) · [A/B comparison](media/comparison.png) · [Portfolio](media/portfolio.png)

![Build A shows both active results and the wrong supplemental plan](media/opening.png)

## Run locally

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
| `npm run package` | Full verification plus screenshots, ZIP, extraction and offline smoke test |

Run all commands from the repository root. `npm run package` produces the following deliverables. The generated `artifacts/` directory stays local.

| File | Purpose |
| --- | --- |
| `docs/index.html`, `docs/.nojekyll` | Ready-to-serve static site |
| `artifacts/Eligibility_Release_Review_Offline.html` | Open directly with Wi-Fi disabled |
| `artifacts/Release_Brief_A.pdf`, `artifacts/Release_Brief_B.pdf` | US Letter handout and confirmed retest example |
| `artifacts/verification.md` | Results from the last local verification |
| `artifacts/Release_Readiness_Source.zip` | Allowlisted source, lockfile, Pages output, tests, screenshots, docs and CI |

## How it works

- **Model.** [Dated records](src/fixtures/source.ts) are authored independently of the [expected products](src/fixtures/expected.json). [Boundary cases](src/fixtures/boundary.json) exercise a separate status-only service. The [engine](src/domain/engine.ts) validates calendar dates without local time conversions, keeps raw rows for duplicate detection and compares person, date, layer, exact product and label. Each case contributes one outcome.
- **Reproduction.** A selects the outgoing supplemental product on an adjacent switch and excludes the start in the status service. B uses current segments and includes both endpoints. Four focused probes repeat T02 and add three start dates. They never change the 125-case denominator. The examples show reproducibility. They cannot estimate production exposure.
- **Evidence.** [Read-only SQLite](sql/) compares person, date and layer before comparing actual and expected values. Run `python3 tests/reconcile.py` for SQLite alone. The npm runner also checks the engine for both builds. The browser shows those precomputed outputs and never connects to a database.
- **Decisions.** [One policy](src/domain/decision.ts) evaluates blockers, incomplete evidence, pending exceptions and readiness in that order. A recommendation applies only to the affected scope. Historical snapshots are fixed inputs. Executed equals pass plus fail. Planned adds blocked and unrun. Portfolio rates divide total passes by total executions, and open issues count distinct IDs.
- **Session.** [Reducer state](src/state/session.ts) retains initial and current run records, role evidence and ordered events in memory. Each new run needs fresh confirmations. Refresh or Reset clears the session. Use Evidence → Export JSON to preserve the record or Release brief → Print / Save PDF for a one-page summary. On restricted tablets the brief can be read on screen.
- **Build.** React renders a local UI. esbuild inlines the production JavaScript, styles, SVG and fixtures as one classic script and stylesheet. The same UTF-8 page works under a project subpath and via a file URL.

## Assumptions and limits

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
