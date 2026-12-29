# Seven taps to a release recommendation

**Independent simulation · Synthetic data**

Open [the dashboard](docs/index.html) locally in landscape, select **Light** and choose **Reset**. The January 4 review replays eligibility effective January 1. The walkthrough takes 75–90 seconds. Leave the two confirmations unchecked until the corrected build has run.

Start on Review with Build A. At 98.4%, 123 of 125 checks pass. M-2048 is active in both columns. The accepted supplemental election says Select Plus and the portal says Select. Both open defects are critical.

| Tap | Action | What to look for |
| --- | --- | --- |
| 1 | **Trace plan** | December 31 was the last day of Select. The January 1 election and dated records agree on Select Plus. The eligibility API first returns Select and the portal repeats it. |
| 2 | **Next defect** | M-1042 appears inactive on the first eligible day. Only one of 20 original status checks exercised a start. |
| 3 | **Test all 4 start dates** | Every sample start fails. Three additional examples and one repeat show a shared rule. A population query would be needed to estimate exposure. |
| 4 | **Run corrected build** | B passes the original 125 cases and four probes. The recommendation stays PENDING. |
| 5 | **Business verified** | Record the simulated Benefits Specialist review. PENDING now names the missing rollback rehearsal and Operations as the next owner. |
| 6 | **Rollback rehearsed** | Record the Operations check of stable ST-26 and monitoring. QA recommends GO to the Release Manager. |
| 7 | **All releases** | Provider Integration stays on HOLD at 99.1% for a wrong dependent. Member Portal Update gets GO at 96.2% with a tested workaround and accepted exception. |

## Show the evidence behind the recommendation

After the seventh tap, **Decision recap** shows the trace, corrected answers and current recommendation together. **Print / Save PDF** makes a one-page copy. Each square in the grid represents one of the 125 regression cases. The two crosses are the failures in Build A.

![The API is the first point where Select Plus becomes Select.](media/plan-trace.png)

| Follow-up question | Show this in the demo |
| --- | --- |
| How do we know the source was correct? | **Evidence → SQL → plan.sql**. On January 1, only the supplemental product differs. Compare P with S on the same row. |
| What changed in the retest? | **Evidence → Compare A/B**. Check both original defect IDs and the two changed cases. The original HOLD is preserved. |
| What if recovery fails? | **Evidence → Checks → Simulate failure · Rollback rehearsal**. Return to **Review** to see HOLD at 125/125. Choose **Review failure → Clear failure · Rollback rehearsal → Review**. The recommendation is PENDING until Operations verifies the rehearsal again. |
| Who gets the next eight hours? | **Capacity → 4 / 4**. The provider work is covered. Enrollment needs two more hours or a later window. |
| Can the decision be audited? | **Evidence → History** shows the sequence. **Export JSON** preserves the run, observations, roles and decisions. |

## Optional QA lead follow-up

Choose **All releases → Capacity**. One specialist has eight hours for ten hours of work. Start with **6 / 2**, which leaves two hours of dependent matching uncovered. Switch to **4 / 4** to cover Provider Integration. Enrollment now needs two more hours or a later verification window. At **5 / 3** both teams need another hour. Escalate both gaps before promising a date. The staffing split changes future work only.

Save the decision recap or export JSON before resetting. **Reset** restores the opening comparison. A new B run clears prior confirmations. **Release brief** prints a recommendation for a single release. The recap covers the enrollment investigation across builds.

After an authorized rollout, Operations would compare the approved synthetic lookup with the expected result. A discrepancy would stop rollout, trigger Release Manager notification, disable the change or restore ST-26, and require a recheck and a permanent regression case.
