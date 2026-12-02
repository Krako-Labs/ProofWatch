# ProofWatch payment lifecycle

Verified data can now proceed through a durable HSP purchase workflow. The buyer checks the seller signature, requested feed and block, independent value, freshness, signed USD price and recipient before creating a cart.

## Navigation

- [Current result](#current-result) — what has been verified
- [Operator sequence](#operator-sequence) — approvals and service steps
- [Recovery](#recovery) — handle uncertain outcomes
- [Run](#run) — local demonstration
- [Operator CLI](#operator-cli) — exact commands

<br />

## Current result

- Local lifecycle and HTTP tests cover success, rejected data, changed payment terms, separate approvals, restart recovery and uncertain submission.
- The browser walkthrough runs the actual lifecycle and SQLite with signed fixtures and simulated HSP responses. It makes no network request to HSP.
- No live order, wallet signature or real payment has been performed.
- First live payment selection supported here: HashKey QA chain 133, USDC, EIP-3009. Token details come from the current gateway configuration.
- The former MOCK price is never converted into a live quote. A seller must sign a USD-denominated price and the actual recipient.
- prepare_payment.token_total_raw is authoritative. accepted.amount is a quote hint, not the amount to sign.

## Operator sequence

1. Verify official QA approval and the registered egress. Enable the existing local read-only confirmation flag and call openQaGateway.
2. Open PurchaseLedger in an operator-owned directory with mode 0700. Database and WAL files use mode 0600.
3. Supply the signed USD seller report, requested order, independent reference and trusted seller public key. Supply actual recipient, logged-in payer and a maximum raw token budget.
4. Review and confirm RECIPIENT. Create one order. Read it back with get_order.
5. Review and confirm PAYER. Call prepare.
6. Review SIGN: recipient, payer, token_total_raw and expiry. Obtain explicit user approval. Send the unchanged returned EIP-712 object to the user's wallet.
7. Pass the wallet signature and unchanged preparation objects to finalize_payment.
8. Review SUBMIT separately and obtain explicit user approval. Send the exact returned payment_mandate_json once.
9. Recover using query_payment for the same ID. A timeout is uncertain. payment-safe is distinct from payment-finalized.

The library never signs, constructs JWTs or automatically retries a write. Its confirmation methods are trusted local operator APIs; the browser exposes only fixtures, never live approvals or supplied receipt JSON.

## Recovery

SQLite reserves each write before contacting HSP. Concurrent callers cannot submit twice. A lost submission response permits query-only recovery. Failed preparation or finalization requires payment-required and exact order readback before a new quote; that new quote clears prior sign/submission approvals.

Finality requires matching merchant attribution, order, payment ID, submission ID, payer, recipient, token, chain, exact amount and transaction proof. Missing critical fields hold the purchase. One transaction cannot finalize two purchases.

Query recovery remains possible after data or quote expiry. New signing or submission stops when either expires.

## Source and limits

Protocol source: official HSP QA tools/list and get_chain_config, captured 2026-12-03 08:12 KST. Tool output schemas define common fields. The submit_payment description and payment_mandate_json input description explicitly document the opaque mandate member names inspected here. The application forwards finalizer bytes unchanged.

These checks are verified against protocol-shaped fixtures. The first live order and wallet flow still require explicit recipient, payer and payment approvals. No successful live settlement is claimed.

## Run

- node --test hsp-purchase.test.mjs purchase-ui.test.mjs
- node interactive.mjs → Fixture payment lifecycle panel
- node qa-purchase-browser.mjs → desktop and mobile Chrome verification

## Operator CLI

The complete sequence is available through purchase-operator.mjs. All commands use Node.js 26 and the same private --state directory. The CLI keeps signed mandates inside its 0600 SQLite database.

| Command | Required values or action |
| --- | --- |
| draft | --request, --recipient, --payer, --price-usd, --max-token-raw. Reads the current AI/dual-RPC report and creates the local draft. |
| review | --id and --stage RECIPIENT, PAYER, SIGN or SUBMIT. Displays exact current terms and approval digest. |
| confirm | --id, --stage and --approval copied from that review, only after the user's explicit approval. |
| create-order | --id. Requires recorded recipient approval; performs the first HSP write. |
| read-order | --id. Verifies the same stored cart and token. |
| prepare | --id. Requires payer approval; obtains the quote and wallet typed data. |
| signing-request | --id. Requires separate SIGN approval. Returns the unchanged EIP-712 object for the user's wallet. |
| finalize | --id and --signature-file. The file must be a private regular file containing the wallet signature. No wallet private key is accepted. |
| submit | --id. Requires separate SUBMIT approval. Forwards the exact finalized bytes once. |
| query | --id. Reconciles the same payment without a second submission. |
| status | --id. Returns a summary without the signed mandate or user authorization. |

The state directory must exist or have an existing parent; it is created with mode 0700 when absent. The local data-seller key signs data offers only. It is separate from the payer's wallet and remains in a mode-0600 file. This local seller is part of the controlled demonstration, not an independently operated commercial data provider.

The caller does not have to manufacture a signed USD report. The draft command obtains the existing buyer/seller AI workflow, rechecks its source signature and reference, and creates a new offer that binds the explicitly supplied USD price and recipient. Actual token debit remains the unchanged gateway quote, not a USD conversion calculated by the app.
