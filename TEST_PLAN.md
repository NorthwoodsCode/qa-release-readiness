# Release verification plan

**Independent simulation · Synthetic data**

Start with processed fixtures, agreed expected answers, an identified build and named owners. Data QA reconciles elections. Application Engineering corrects the lookup rules. The Benefits Specialist checks business results. Operations verifies the recovery plan. The Release Manager decides on rollout.

A critical coverage or identity mismatch, high-severity workflow blocker, failed mandatory test, failed probe, rejected or expired exception or failed confirmation forces HOLD. Incomplete or invalid evidence gives PENDING. Valid low or medium exceptions awaiting owner acceptance give CONDITIONAL. GO requires current evidence and accepted exceptions. Approval remains a separate decision.

## Recorded local checks

Run `npm run package` to reproduce the automated checks and generate `artifacts/verification.md`. The engineering assertions require the deliberate failures in Build A. One test can assert several fields while contributing only one regression outcome.

| ID | Method and observed result |
| --- | --- |
| A01 | Playwright guided touch and keyboard controls passed. Jan 1 has two Active values and a Select Plus / Select mismatch, 123/125, two critical and HOLD. Adjacent days match. |
| A02 | Vitest regression and controls passed. Includes reverse switch after leap day, product ordering, duplicate, wrong person, label, layer, additions, cancellation, renewals, household independence and invalid dates. Playwright locates the API divergence. A server-rendered regression with a correct API and incorrect portal label locates the first mismatch at the portal. Additional checks cover reordered, missing, duplicate, conflicting and unknown labels, plus incorrect portal status. |
| A03 | Vitest and browser checks passed. Only PLAN/M-2048/2027-01-01 and T02 fail. Status gives 19/20, probes 0/4. Repeated probes preserve totals. Inclusive ends, next day, leap day and two-day intervals are covered. |
| A04 | Automatic and manual A probes retained. B passed 125/125 and 4/4 with zero critical, initially PENDING. The comparison shows two changes. |
| A05 | Vitest passed all nine confirmation combinations, stale binding, duplicate/missing cases, invalid results, missing probes, no executions, exceptions and reopened defects. Browser checks passed for failed and withdrawn evidence and fresh runs. |
| A06 | Vitest and Playwright passed. Initially 313/320 with three critical and decisions HOLD, GO, HOLD, CONDITIONAL. After B, 315/320 with one critical. Filters preserve totals. All four detail views and briefs opened. |
| A07 | Vitest and Playwright passed. Assignments 6/2, 5/3, 4/4 leave gaps 0/2, 1/1, 2/0. Brief notes reflect the allocation. Trends and completed outcomes stay fixed. |
| A08 | Browser filters, empty results, both traces, preserved views, comparisons, history, reversible confirmations, reset and parsed JSON export passed. |
| A09 | SQLite and parity checks passed. A matched five of six layer rows and two of three status rows. B matched every row. Each run classified one missing, duplicate, unexpected and null actual. Browser query text matched the files. |
| A10 | Chromium passed both repository-subpath and offline file walkthroughs and reloads. No unexpected requests or console errors. |
| A11 | Touch-emulated Chromium passed at 1440×900, 1280×800, 1024×768, 768×1024 and 390×844. Visual inspection covered reading order and labels. Browser checks cover primary controls, focus, empty results, fit and overflow. No physical tablet was tested. |
| A12 | Chromium produced one Letter page each for A HOLD and confirmed B GO. Playwright also verified a one-page decision recap for PENDING, GO and a failed rollback rehearsal (HOLD). The visual trace follows the API mismatch. Each of the 125 squares corresponds to a regression result. Visual review of rendered samples confirmed legibility, complete text, disclosure and absence of navigation. |
| A13 | Clean npm installation, build, both preview commands and HTML byte comparison passed. The packaging script checked every allowlisted file and opened the extracted site offline. CI configuration checks tracked output freshness. Hosted execution and publication are outside this local run. |

The theme checks cover keyboard selection, fallback to Light for a retired preference, the Evergreen palette, switching during a review, Reset, reload and offline use with storage blocked. The header is checked around layout breakpoints. The print checks start in Dark and Evergreen to verify that the handouts still use light paper.

## Traceability and recovery

| Rule | Reproduction in A | Retest in B |
| --- | --- | --- |
| Exact approved products by person, date and layer | Compare M-2048 on Dec 31, Jan 1 and Jan 2. PLAN/M-2048/2027-01-01 shows supplemental S instead of P. PLAN-01, Critical P1. | Filter records by inclusive interval and reject duplicate active layers. Verify U + P and all unchanged controls. |
| Inclusive first and last eligible day | T02 for M-1042 shows Inactive on Jan 1. Probe all four starts. DATE-01, Critical P1. | Include the start. Verify both adjacent days and all starts plus leap-day and end controls. |

The fixed sample demonstrates the fault mechanism. Estimate real exposure only with a separately authorized population reconciliation. Before any real rollout, add cross-member access isolation checks, peak enrollment workload tests and timeout handling. A timeout must result in an explicit unavailable or unknown answer, never inactive. These proposed checks are outside the 125 tests.

Operations would compare an approved synthetic lookup after rollout. On discrepancy, stop rollout, notify the Release Manager, disable the change or restore ST-26, then recheck. Data QA converts the incident to a minimal synthetic fixture, agrees on its expected answer with the Benefits Specialist, demonstrates the failure and retains the passing retest as a permanent control.
