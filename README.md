# ProofWatch

**Verify the data an agent requested before it pays.**

**[Watch the demo](https://youtu.be/s0TfNauagGA) · [DoraHacks entry](https://dorahacks.io/build/53063) · [Run locally](#run-locally)**

A fresh, correctly signed report can still answer the wrong question. An agent may request **HSK/USD** and receive **USDC/USD** with the same numeric value. If a later payment response disappears, retrying the purchase can create a second payment.

ProofWatch checks the report against the buyer's exact request and saves each payment step in its HashKey Settlement Platform (HSP) workflow. It recovers an uncertain response by querying the same payment. Built by **Team Krako** for the **Agent Payments & A2A Settlement** track of HSK Chain Horizon Hackathon · Seoul 2026.

**Demo scope:** Controlled signed reports and simulated HSP payments run through the actual application code.

<br />

## Contents

- [What the demo shows](#what-the-demo-shows) — reject the wrong report and recover a lost response
- [Run locally](#run-locally) — start the app and repeat both examples
- [Implementation and evidence](#implementation-and-evidence) — built behavior, verification and limits
- [Source map and docs](#source-map-and-docs) — code, operator guide and historical records

<br />

## What the demo shows

| Scenario | What to observe |
| --- | --- |
| **Wrong feed same value** | The buyer requests HSK/USD; the signed report contains USDC/USD. Signature-and-freshness checks show `ALLOW`. ProofWatch returns `REJECT` with reason `request-binding`. |
| **Lost submit response and recovery** | The local workflow moves through `SUBMISSION_UNKNOWN` → `PAYMENT_TIMEOUT` → `FINALIZED`. SQLite state survives a restart, and the fixture records **one submission**. |

Expand **Inspect actual result and input** or **Inspect lifecycle evidence** to see the recorded inputs, states and checks.

<br />

## Run locally

You need **Git and Node.js 26**. The demo uses Node's built-in modules; no package installation is needed.

```sh
git clone https://github.com/Krako-Labs/ProofWatch.git
cd ProofWatch
node interactive.mjs
```

Open the `http://127.0.0.1:…` URL printed in the terminal.

1. Under **Data purchase**, select **Wrong feed same value** and click **Run scenario**. Expect `REJECT` and `request-binding` while the baseline shows `ALLOW`.
2. Under **Fixture payment lifecycle**, select **Lost submit response and recovery** and click **Run payment walkthrough**. Expect `FINALIZED · 1 submission · FIXTURE ONLY · NO REAL PAYMENT`. Expand the lifecycle evidence to inspect the intermediate states.

These two examples need no wallet, HSP account or local AI model. Stop the server with **Ctrl+C**. For a smaller report-only demo with operator and network routes removed, run `node preview.mjs`; see the [isolated preview guide](PREVIEW.md).

<br />

## Implementation and evidence

- **Buyer verification:** check the seller signature, requested feed, chain and block, reference value, freshness, signed USD price and recipient before creating a purchase.
- **Durable HSP workflow:** save order, preparation, signing handoff, finalization, submission and recovery stages in SQLite. Recipient, payer, signing and submission have separate approval steps.
- **Payment checks:** verify the confirmed payer's balance at the exact QA token contract before exporting signing data. Accept finality only when the receipt matches the stored payment terms and transaction proof. Recover lost responses by querying the existing payment.

| Verification | Recorded result |
| --- | --- |
| Local regression tests | **111/111 passed** after the HSP rules review. [Test output](evidence/tests-rules-20261203.tap) · [Scope and source hashes](evidence/rule-compliance-20261203.json) |
| Chrome lifecycle checks | **6/6 passed** at 1200px and 390px at the earlier checkpoint. Browser checks were not rerun for the current backend/CLI update. [Results](evidence/browser-purchase-20261203.json) |
| Actual read-only integrations | Local AI and two HSK RPC reads, plus HSP tool-schema and chain-configuration reads. [Data evidence](evidence/live-usd-quote-20261203.json) · [HSP evidence](evidence/hsp-purchase-readonly-20261203.json) |

**Current scope:** The payment lifecycle and token-balance safeguards are verified with fixtures. No live HSP order, wallet signature, payment or mainnet deployment has been executed. The local seller is part of the controlled demo; agreement between two RPC endpoints does not by itself prove an independent data source is truthful.

The entry is submitted; judging and selection are pending. See [current status and evidence](CURRENT_STATUS.md) for dates, test commands and the full implementation scope.

<br />

## Source map and docs

- [feed-order.mjs](feed-order.mjs) and [workflow.mjs](workflow.mjs) — request binding, signature checks and buyer decisions
- [hsp-purchase.mjs](hsp-purchase.mjs) and [qa-token-balance.mjs](qa-token-balance.mjs) — durable payment state, receipt checks and balance preflight
- [purchase-operator.mjs](purchase-operator.mjs) — operator CLI and approval handoffs
- [interactive.mjs](interactive.mjs) and [preview.mjs](preview.mjs) — local app and isolated report preview

Read the [HSP operator guide](HSP_PURCHASE.md) for the complete service sequence and recovery rules, and the [rules and implementation review](RULE_COMPLIANCE.md) for current requirements and limits. The [submission preparation record](SUBMISSION_DRAFT.md) preserves the original entry evidence and shared-code disclosure. Earlier dated updates are kept in [README history](docs/README_HISTORY.md).
