# ProofWatch

Check the same signed report against the requested feed and independent value evidence before a mock reservation.

HSK Chain Horizon Hackathon Seoul 2026 · Payments · Team Krako.

**Start here:** Node.js 26, `node preview.mjs` → open the printed loopback URL. This is a fixture-only preview that runs real local project code, not a live transaction. Previously verified public HSK data reads; HSP QA connectivity/schema evidence is historical, not settlement. Current sheet match unavailable. No real HSP payment.

- [Judge preview](PREVIEW.md) — isolated scenario execution
- [Submission preparation](SUBMISSION_DRAFT.md) — entry draft, evidence limits and approval gates
- [Current evidence](CURRENT_STATUS.md) — reproducible checks and current blockers
- [Private preview export](JUDGE_BUNDLE.md) — portable allowlisted fixture candidate

<br />

## Development history (dated checkpoints)


Buyer checks data authenticity against an explicit trusted seller key and order freshness before proposing payment.

HSK Seoul 2026, Track 2 Payments. Local decision spike only: not a production service, not live payment/trading. Run `node --test core.test.mjs`. See run card, concept comparison, capability ledger and evidence. Local signed synthetic report tests only. Source provenance beyond trusted key, real data, agents, HSP and HSK registry pending.

## Interactive local demo (December 2)

Run `node interactive.mjs` and open the loopback URL printed in your terminal. Select a scenario and press **Run scenario**. The server runs the existing local workflow again on every request; the result is not a prerecorded HTML snapshot. Inputs are controlled fixtures, not wallet or live transaction inputs. ActionPay reads local filesystem capacity only. No HSP, actual payment, wallet, AI inference or deployment is claimed by this demo.

Run the full local suite with `node --test --test-reporter=tap *.test.mjs`. Prior live-read evidence is under `evidence/`; its observations are timestamped, not current live prices. The four contest projects use a common contest-authored presentation and loopback transport pattern; business logic and test scenarios are separate. Eligibility of common helper code remains to be confirmed.

## Additional local proof (December 2, 06:00)

Exact feed/chain/block request binding in seller-signed report plus independent value verification. `node --test feed-order.test.mjs`; fixture baseline uses signature and freshness only.

## Additional interactive proof cases

Run the loopback demo with `node interactive.mjs`. The new scenarios exercise the latest proof module through the actual HTTP endpoint, not prerecorded outcomes. All trading inputs here are synthetic; no wallet or transaction. Payment examples use local mock receipts or signed fixtures, not HSP. ActionPay reads only the fixed contest artifact and each scenario uses an isolated order. See `evidence/browser-07.json` and `evidence/tests-07.log`.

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

See [submission draft and video outline](SUBMISSION_DRAFT.md). Initial submission testnet and later mainnet requirements are separate. No actual transaction or payment is claimed.

HSP read-only schema validation rejects duplicate names and malformed required fields. Current live QA access is held pending approval-sheet reconciliation.


## 22:00 KST checkpoint

HSP live configuration checks are disabled by default. Only a local operator who has verified the official QA allowlist and matching egress may enable read-only calls using HSP_QA_READ_ONLY_CONFIRMED=1. This switch is not approval for an order, wallet use, signing or payment. Local fixtures remain available.

<br />

## Judge walkthrough (December 2, 23:00 KST)

Run `node interactive.mjs` and select the scenarios shown in the recorded walkthrough. The app runs actual local code for each click. The comparison uses controlled inputs; it is not evidence of an on-chain swap or HSP payment. The silent browser recording is `evidence/judge-2300.mp4` and the checked scenario outcomes are `evidence/judge-2300.json`. Reproduce the recording with `CAPTURE_DIR=/path/to/empty/folder node judge-record.mjs` (Chrome and Node 26). No final public video URL is claimed.

<br />

## Isolated judge preview

Run `node preview.mjs` for a fixture-only, loopback demo with operator routes removed. See [preview architecture and limits](PREVIEW.md). No external deployment or settlement is claimed.
