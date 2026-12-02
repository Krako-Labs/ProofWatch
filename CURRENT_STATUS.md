# ProofWatch — current evidence, December 3, 2026

The verified data purchase workflow and operator CLI are implemented. Local protocol tests and actual read-only service checks passed. No live order, wallet signature or payment has been executed.

## Navigation

- [Verification](#verification) — results and raw evidence
- [Run](#run) — reproduce the local checks
- [Scope](#scope) — implemented behavior and limits
- [Submission](#submission) — remaining publication and entry work

<br />

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| Full regression | 59/59 PASS | [Raw test output](evidence/tests-purchase-20261203.tap) |
| Chrome lifecycle scenarios | 6/6 PASS at 1200px and 390px; no horizontal overflow | [Browser results](evidence/browser-purchase-20261203.json) |
| AI and dual HSK RPC read | PASS at 08:30:52 KST; local USD offer verified | [Read-only data evidence](evidence/live-usd-quote-20261203.json) |
| New HSP transport | PASS at 08:32:10 KST; initialization, tool schemas and chain configuration | [Read-only HSP evidence](evidence/hsp-purchase-readonly-20261203.json) |
| Live orders, wallet signatures, payments | 0 | [Validation scope](evidence/purchase-validation-20261203.json) |

The browser renders the fixture label explicitly. See the [desktop](assets/purchase-lifecycle-1200.png) and [mobile](assets/purchase-lifecycle-390.png) captures.

<br />

## Run

```sh
node --test --test-reporter=tap *.test.mjs
node interactive.mjs
node qa-purchase-browser.mjs
```

Use Node.js 26. Chrome is required only for the browser check. For the actual operator commands, read [HSP purchase steps](HSP_PURCHASE.md).

<br />

## Scope

The buyer rechecks the source signature, requested feed and block, reference value and freshness. A new local seller offer binds an explicit USD price and the actual recipient. The local seller is part of the demonstration, not an independent commercial service.

SQLite saves the order, approvals and payment stages. The code preserves the gateway's EIP-712 request and final mandate bytes. Lost responses recover by querying the same payment. A finalized result must match the merchant, all relevant IDs, payer, recipient, chain, token, locked amount and transaction proof. A transaction cannot finalize two purchases.

The live workflow currently supports QA chain 133 with USDC/EIP-3009. Data reads can use HSK chain 177; they are distinct from the payment network. The browser exposes fixtures only. Actual payment still needs confirmed addresses, an approved price and token budget, a wallet signature and separate submission approval.

<br />

## Submission

The repository remains private. The entry form, public demo/video links and final submission status have not been verified. Initial testnet submission and the later mainnet requirement for selected teams are separate, as recorded in the organizer guidance. See [submission draft](SUBMISSION_DRAFT.md).

Shared contest-authored transport and presentation code is disclosed. Shared-helper eligibility and license selection remain entry review items. Final video production remains outside this development task under the recorded founder direction.
