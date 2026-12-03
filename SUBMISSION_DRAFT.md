# ProofWatch — Submission draft

> **Historical preparation draft.** Initial [Build53063](https://dorahacks.io/build/53063) is submitted and the repository is public. Current source/video links are in the [README](README.md). The old private/unsubmitted/video-pending items below describe the earlier checkpoint. See [current rule-conformance checks](RULE_COMPLIANCE.md). Actual HSP settlement remains unexecuted.


HSK Chain Horizon Hackathon Seoul 2026 · Track: Payments · Team Krako

Verify an ordered data report before proposing payment.

## Navigation

- [Problem and solution](#problem-and-solution)
- [Run the demo](#run-the-demo)
- [Evidence and limits](#evidence-and-limits)
- [Video outline](#video-outline)
- [Remaining submission work](#remaining-submission-work)

<br />

## Problem and solution

Verify an ordered data report before proposing payment. The prototype shows the decision, its supporting evidence, and the reason a risky action is blocked.

<br />

## Run the demo

Node.js 26; Chrome for browser QA. Run from the repository root:

```sh
node --test --test-reporter=tap *.test.mjs
node interactive.mjs
```

Open the printed loopback address. Compare the signed-report scenarios, then use the Fixture payment lifecycle panel for success, lost-response recovery and rejected receipt cases. See the README for evidence and requirements.

<br />

## Evidence and limits

The complete HSP purchase workflow now verifies a signed USD data offer, stores the order and approvals, checks payment preparation, preserves the gateway's signing/finalizer data and recovers uncertain submission by querying the same payment. Actual AI/HSK RPC reads and the new HSP read-only transport passed on December 3. See [purchase workflow](HSP_PURCHASE.md).

Full regression: **59/59 PASS**. Chrome fixture lifecycle: **6/6 PASS** at desktop and mobile widths. The browser covers success, lost-response recovery and a rejected wrong-amount receipt. The local seller and payment responses are controlled demonstration inputs. No live order, wallet signature or actual settlement has occurred. See [current evidence](CURRENT_STATUS.md).

Private fixture preview export: [instructions](JUDGE_BUNDLE.md). No public deployment.

Separate read-only chain data, synthetic inputs, actual local work, and settlement evidence. The event-authored presentation and transport patterns are shared across the four builds and must be disclosed; shared-helper eligibility remains subject to organizer rules. No copied prior winner implementation is claimed.

<br />

## Video outline

- 0–15s: explain the problem and decision.
- 15–45s: Compare a valid signed report with stale, tampered and wrong-order data.
- 45–60s: show the actual evidence mode and remaining limits.

Use a recording of the running app. Do not depict a mock receipt as a real payment.

<br />

## Remaining submission work

The items below include internal preparation and owner approvals. They are not a verified list of mandatory fields in the event entry form. Confirm the actual form before submitting.

- GitHub repository: private until owner approves public transition.
- Demo URL and video URL: pending verification.
- License: pending explicit selection and third-party review.
- Initial submission: testnet permitted per previously recorded official Q18; mainnet deployment for selected Demo Day teams and prize receipt is separate.
- Any actual transaction, payment, signature, deployment or final submission requires separate approval.
- Check organizer rules and final submission fields before submission.
