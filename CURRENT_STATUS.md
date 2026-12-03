# ProofWatch — current evidence, December 3, 2026

## Rules review — December 3, 2026

**111/111 full regression tests passed.** Independent review passed 61 focused tests, then 19 tests covering the final changes; those focused counts overlap. The reviewed implementation is [2568c5d](https://github.com/Krako-Labs/ProofWatch/commit/2568c5d958d5cd8c39ad1ef7f01a95cc9ae16b60).

The operator now follows the 15-second polling and ten-minute Pending notice rules, preserves actual status and failure reasons, binds the selected network's fee policy to approval, and checks quote expiry after asynchronous responses. Strict documented Gateway 30043 recovery retains the same order and requires fresh signing and submission approvals. The live 30043 response format and actual settlement remain unobserved.

[Rules and implementation review](RULE_COMPLIANCE.md) · [Operator commands](HSP_PURCHASE.md) · [Full test output](evidence/tests-rules-20261203.tap) · [Source hashes and verification scope](evidence/rule-compliance-20261203.json)

These checks used fixtures and local databases. No live order, signature, payment or deployment ran. Initial testnet submission and selected-team/mainnet requirements are separate; use the rules review for the official stage distinction. Treatment of commits after the 13:00 KST submission cutoff is unconfirmed. Earlier browser and network evidence below remains historical.

<br />

## Submission and source update - 2026-12-03 12:34 KST

- **Initial submission completed:** [Build 53063](https://dorahacks.io/build/53063); saved entry and track rechecked in DoraHacks at 12:11-12:15 KST.
- **Track:** Agent Payments & A2A Settlement (HSP: HashKey Settlement Platform).
- **Current demo video:** https://youtu.be/s0TfNauagGA
- Judging and selection results are not confirmed.
- **Source: PUBLIC.** Anonymous requests without authentication or cookies returned HTTP 200 for repository metadata, [README.md](README.md), and [core.mjs](core.mjs); metadata confirms public visibility.
- Initial implementation evidence remains pinned to [`0bc6957`](https://github.com/Krako-Labs/ProofWatch/commit/0bc69572764e0cbe112db9da725a1b3b2d66d379). No live HSP order, wallet signature or payment has been executed.

<br />

The verified data purchase workflow and operator CLI are implemented. Local protocol tests and actual read-only service checks passed. No live order, wallet signature or payment has been executed.

## Navigation

- [Verification](#verification) — results and raw evidence
- [Run](#run) — reproduce the local checks
- [Scope](#scope) — implemented behavior and limits
- [Submission](#submission) — entry status and public source access

<br />

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| Current rules regression | 111/111 PASS | [Full test output](evidence/tests-rules-20261203.tap) · [Scope and source hashes](evidence/rule-compliance-20261203.json) |
| Earlier post-submission regression | 78/78 PASS | [Raw test output](evidence/tests-postsubmission-20261203.tap) · [Scope and source hashes](evidence/code-safeguards-20261203.json) |
| Earlier Chrome lifecycle scenarios | 6/6 PASS at 1200px and 390px; no horizontal overflow. Not rerun for this backend/CLI update. | [Browser results](evidence/browser-purchase-20261203.json) |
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

The signing preflight reads the confirmed payer's balance at the exact configured USDC contract on QA chain 133. It compares integer raw units against token_total_raw and blocks missing funds, wrong-chain data, stale blocks, quote expiry and approval changes during the read. This update's RPC checks use fixtures; no live balance observation is claimed.

SQLite saves the order, approvals and payment stages. The code preserves the gateway's EIP-712 request and final mandate bytes. Lost responses recover by querying the same payment. A finalized result must match the merchant, all relevant IDs, payer, recipient, chain, token, locked amount and transaction proof. A transaction cannot finalize two purchases.

The status and review commands read saved private state without contacting HSP. The shared MCP parser handles JSON and SSE batches, notifications and independent server request IDs.

The live workflow currently supports QA chain 133 with USDC/EIP-3009. Data reads can use HSK chain 177; they are distinct from the payment network. The browser exposes fixtures only. Actual payment still needs confirmed addresses, an approved price and token budget, a wallet signature and separate submission approval.

<br />

## Submission

**Historical, before initial submission:** At the December 3 implementation checkpoint, the entry form, demo/video links and submission status had not yet been verified. Initial submission is now complete and the current video is linked above. The repository is now public, and anonymous metadata, README and source-file access have been verified. Initial testnet submission and the later mainnet requirement for selected teams remain separate. See [submission draft](SUBMISSION_DRAFT.md) for the preserved preparation record.

Shared contest-authored transport and presentation code is disclosed. Shared-helper eligibility and license selection remain entry review items. Video production was outside that earlier code-development task; the completed current demo is linked above.
