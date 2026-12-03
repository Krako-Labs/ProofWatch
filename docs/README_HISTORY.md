# ProofWatch README history

This is a historical snapshot of the README before its reader-first rewrite on December 3, 2026. It preserves the dated development and submission record from commit `f084bf784723f69423dffe815e07a0dc88d48a20`. Relative documentation links have been adjusted for this archive directory.

For the current introduction and commands, use the [main README](../README.md). For current implementation evidence, use [CURRENT_STATUS.md](../CURRENT_STATUS.md). Statements about pending submission, private source, QA access or missing features below describe their original checkpoints.

<br />

---

# ProofWatch

Verify a requested data report, then purchase it through a durable HSP workflow.

HSK Chain Horizon Hackathon Seoul 2026 · Payments · Team Krako.

## Submission and source update - 2026-12-03 12:34 KST

- **Initial submission completed:** [Build 53063](https://dorahacks.io/build/53063); saved entry and track rechecked in DoraHacks at 12:11-12:15 KST.
- **Track:** Agent Payments & A2A Settlement (HSP: HashKey Settlement Platform).
- **Current demo video:** https://youtu.be/s0TfNauagGA
- Judging and selection results are not confirmed.
- **Source: PUBLIC.** Anonymous requests without authentication or cookies returned HTTP 200 for repository metadata, [README.md](../README.md), and [core.mjs](../core.mjs); metadata confirms public visibility.
- Initial implementation evidence remains pinned to [`0bc6957`](https://github.com/Krako-Labs/ProofWatch/commit/0bc69572764e0cbe112db9da725a1b3b2d66d379). No live HSP order, wallet signature or payment has been executed.

<br />

## Navigation

- [Current implementation](#current-implementation) — implemented behavior and verification
- [Run the demo](#run-the-demo) — local commands
- [HSP purchase steps](../HSP_PURCHASE.md) — complete operator flow and recovery
- [Submission preparation](../SUBMISSION_DRAFT.md) — entry text, evidence and remaining work
- [Judge preview](../PREVIEW.md) — isolated fixture scenarios
- [Private preview export](../JUDGE_BUNDLE.md) — portable fixture candidate

<br />

## Current implementation

The buyer checks the seller signature, requested feed and block, reference value, freshness, signed USD price and recipient. The purchase workflow then stores each HSP stage, checks the returned payment terms and recovers uncertain responses by querying the same payment.

The operator CLI covers the order, signing handoff, finalization and submission sequence. It verifies the confirmed payer's current balance at the configured QA token contract before exporting typed data. Saved status and approval reviews remain available when HSP is offline. A separate approval binds each recipient, payer, signing request and submission. The browser shows a clearly labeled fixture walkthrough.

- **78/78 regression tests passed** after the post-submission safeguards update, including exact-token balance, asynchronous expiry checks, offline recovery views and batched MCP responses.
- The earlier **6/6 Chrome checks passed** at 1200px and 390px. The post-submission update changes backend and CLI code; browser checks were not rerun.
- Actual AI/HSK RPC reads and a fresh HSP read-only connection passed on December 3.
- Actual HSP orders, wallet signatures and payments remain unexecuted.

See [current results and raw evidence](../CURRENT_STATUS.md).

<br />

## Run the demo

Use Node.js 26 from the repository root:

```sh
node --test --test-reporter=tap *.test.mjs
node interactive.mjs
```

Open the printed loopback URL and use **Fixture payment lifecycle**. The successful, lost-response and rejected-receipt scenarios execute the actual local state machine with simulated payment responses. For an isolated judge preview, run `node preview.mjs`.

For the real operator sequence, read [HSP purchase steps](../HSP_PURCHASE.md). Confirmed addresses, a token budget and wallet approvals are required before any payment.

<br />

## Submission history and scope

**Historical, before initial submission:** At the 2026-12-03 implementation checkpoint, the code and local demos supported a prototype entry, but the entry form, judge-accessible links and submitted-entry status had not yet been verified. No contest submission had been recorded at that stage. The submission update above is current; actual settlement and public deployment remain unexecuted.

The local seller is part of this controlled demonstration. It is not an independently operated commercial data provider. Shared contest-authored protocol and presentation code is disclosed in the submission draft.

<br />

<details>
<summary>Dated development checkpoints</summary>

These entries describe earlier states. The current implementation and evidence above supersede old blockers and feature limits. Submission and video-authorization statements below belong to their dated checkpoints; use the submission update above for current entry and video status.

Buyer checks data authenticity against an explicit trusted seller key and order freshness before proposing payment.

HSK Seoul 2026, Track 2 Payments. Local decision spike only: not a production service, not live payment/trading. Run `node --test core.test.mjs`. See run card, concept comparison, capability ledger and evidence. Local signed synthetic report tests only. Source provenance beyond trusted key, real data, agents, HSP and HSK registry pending.

## Interactive local demo (December 2)

Run `node interactive.mjs` and open the loopback URL printed in your terminal. Select a scenario and press **Run scenario**. The server runs the existing local workflow again on every request; the result is not a prerecorded HTML snapshot. Inputs are controlled fixtures, not wallet or live transaction inputs. No HSP, actual payment, wallet, AI inference or deployment is claimed by this demo.

Run the full local suite with `node --test --test-reporter=tap *.test.mjs`. Prior live-read evidence is under `evidence/`; its observations are timestamped, not current live prices. The four contest projects use a common contest-authored presentation and loopback transport pattern; business logic and test scenarios are separate. Eligibility of common helper code remains to be confirmed.

## Additional local proof (December 2, 06:00)

Exact feed/chain/block request binding in seller-signed report plus independent value verification. `node --test feed-order.test.mjs`; fixture baseline uses signature and freshness only.

## Additional interactive proof cases

Run the loopback demo with `node interactive.mjs`. The new scenarios exercise the latest proof module through the actual HTTP endpoint, not prerecorded outcomes. All trading inputs here are synthetic; no wallet or transaction. Payment examples use local mock receipts or signed fixtures, not HSP. See `evidence/browser-07.json` and `evidence/tests-07.log`.

## Reproduce the browser proof (December 2, 08:00)

Run node qa-browser.mjs with Node 26 and Chrome (standard macOS path or CHROME_BIN). The browser checks all scenarios and verifies visible evidence mode. Actual read-only RPC comparison: evidence/live-run-03b.json; signed local fixtures and mock reservations only.

The internal evidence/demo-08.mp4 is a silent edited slideshow of actual browser captures, not continuous footage or a final submission. See evidence/browser-08.json and evidence/tests-08.log. Common contest-authored UI and QA patterns are disclosed; permission for common helpers remains unconfirmed.

## 09:00 checkpoint

Run `node bound-live.mjs` for the bounded evidence workflow. No wallet or HSP calls. See evidence/run-09.json and stderr; observations may fail closed.

### Separate seller process (Dec 2)

Run `node seller-process.mjs`. Separate local seller process generates fixture reports; buyer checks request and reference. No HSP or autonomous model.

### 12/2 11:00 KST — local integration

Separate seller process reads public HSK RPC; buyer reads a second RPC and verifies identical block; signed fixture reports, mock reservation only. Run `node rpc-seller-buyer.mjs`.

## Local AI scenario inspection (12:00 KST)

Run `node ai-inspect.mjs` with the existing local Ollama gemma3:4b model. The model selects a predefined diagnostic, not a transaction, payment, or device command. Deterministic fixture guards remain authoritative. Evidence: evidence/ai-12.json. Common small local inference adapter; separate scenario logic. Not live autonomous execution.

The initial AI diagnostic benchmark had classification errors. The revised prompt and CLI report a nonzero exit for a wrong fixture selection. The selector is not a verified user intent or decision-maker; manual selection remains the deterministic baseline. No new UI integration. See evidence/ai-12b.json for the revised results.

<br />

## Bounded workflow (local/read-only)

Run `node intent-purchase.mjs` and inspect `evidence/run-13.json` and its exit status. This is not a completed onchain trade or HSP payment.

## Current evidence in the browser (December 2, 14:00)

Run `node interactive.mjs`, open the printed loopback URL, and select **Verify live oracle purchase**. Run local AI intent and compare independent RPC reads with signed test reports. Payment reservation is mock only. The server starts the current workflow on every accepted request, rather than loading an old JSON file. The raw result is shown separately from fixture scenarios. A failed request displays unavailable, not fabricated evidence. Reproduce via `node qa-current.mjs`; no wallet or HSP access.

### Current workflow update (December 2)

Separate local seller subprocess now performs its own bounded AI inference before reading a supported feed. Buyer still verifies and reserves mock only. No independent model host.

## HSP QA readiness (2026-12-02)

Run `node hsp-readiness.mjs` or click Check HSP QA in the local browser. This reads the official live tool schema and testnet configuration. No order, signature, or settlement. Confirm recipient, payer and exact amount separately before live payment. The contest-authored read-only MCP transport pattern is shared with the other Payments build; product workflows are separate.

## 17:00 checkpoint — approval-gated preparation

Run `node cart-preview.mjs` only from the approved QA egress to generate a local preview using current HSP configuration. No merchant mandate or order is created. Recipient, payer and amount are unset; no payment or task is authorized.


## Current verification checkpoint

Run `node qa-cart.mjs` after confirming the authorized QA egress. Browser order previews are local drafts only; no wallet, live order or payment.


## 20:00 KST regression checkpoint

Reject future QA configuration, invalid clock, and ambiguous token configuration; local preview only. Reproduce with node --test *.test.mjs. Evidence: evidence/tests-2000.tap. No wallet use, order, signing, submission or settlement.


## Submission preparation

See [submission draft and video outline](../SUBMISSION_DRAFT.md). Initial submission testnet and later mainnet requirements are separate. No actual transaction or payment is claimed.

HSP read-only schema validation rejects duplicate names and malformed required fields. At this historical checkpoint, QA access was held for approval-sheet reconciliation. That hold was resolved on December 3 at 08:12 KST.


## 22:00 KST checkpoint

HSP live configuration checks are disabled by default. Only a local operator who has verified the official QA allowlist and matching egress may enable read-only calls using HSP_QA_READ_ONLY_CONFIRMED=1. This switch is not approval for an order, wallet use, signing or payment. Local fixtures remain available.

<br />

## Judge walkthrough (December 2, 23:00 KST)

Run `node interactive.mjs` and select the scenarios shown in the recorded walkthrough. The app runs actual local code for each click. The comparison uses controlled inputs; it is not evidence of an on-chain swap or HSP payment. The silent browser recording is `evidence/judge-2300.mp4` and the checked scenario outcomes are `evidence/judge-2300.json`. Reproduce the recording with `CAPTURE_DIR=/path/to/empty/folder node judge-record.mjs` (Chrome and Node 26). No final public video URL is claimed.

<br />

## Isolated judge preview

Run `node preview.mjs` for a fixture-only, loopback demo with operator routes removed. See [preview architecture and limits](../PREVIEW.md). No external deployment or settlement is claimed.

</details>
