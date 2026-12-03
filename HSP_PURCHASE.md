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
- Before typed data leaves the CLI, a read-only QA RPC check verifies the confirmed payer's balance at the exact configured token contract. The raw balance must cover token_total_raw, including any token-denominated fee. An unavailable, malformed or mismatched read blocks signing.
- status and review work from saved private state when HSP is unavailable. Their output is labeled SAVED_LOCAL_STATE and does not refresh payment status.

## Operator sequence

1. Verify official QA approval and the registered egress. Enable the existing local read-only confirmation flag and call openQaGateway.
2. Open PurchaseLedger in an operator-owned directory with mode 0700. Database and WAL files use mode 0600.
3. Supply the signed USD seller report, requested order, independent reference and trusted seller public key. Supply actual recipient, logged-in payer and a maximum raw token budget.
4. Review and confirm RECIPIENT. Create one order. Read it back with get_order.
5. Review and confirm PAYER. Call prepare.
6. Review SIGN: recipient, payer, token_total_raw and expiry. Obtain explicit user approval. Call signing-request. It reads the exact QA token balance, then checks that the quote and approval are still current before returning the unchanged EIP-712 object for the user's wallet.
7. Pass the wallet signature and unchanged preparation objects to finalize_payment. The CLI rechecks balance and the same approval before finalization.
8. Review SUBMIT separately and obtain explicit user approval. Send the exact returned payment_mandate_json once.
9. Recover using query_payment for the same ID, or run watch for 15-second polling. A timeout remains uncertain. payment-safe is distinct from payment-finalized.

The library never signs, constructs JWTs or automatically retries a write. Its confirmation methods are trusted local operator APIs; the browser exposes only fixtures, never live approvals or supplied receipt JSON.

## Recovery

SQLite reserves each write before contacting HSP. Concurrent callers cannot submit twice. A lost submission response permits query-only recovery. Failed preparation or finalization requires payment-required and exact order readback before a new quote; that new quote clears prior sign/submission approvals.

Finality requires matching merchant attribution, order, payment ID, submission ID, payer, recipient, token, chain, exact amount and transaction proof. Missing critical fields hold the purchase. One transaction cannot finalize two purchases.

Query recovery remains possible after data or quote expiry. New signing or submission stops when either expires.

The query command performs one read. The watch command polls the saved payment every 15 seconds. It stops on payment-safe, payment-finalized or payment-failed; payment-safe is still short of finality. At 10 minutes without one of those states, watch prints Pending confirmation with flow_id and payment_request_id and continues. An explicit --session-minutes limit may pause the client; resume with the same IDs instead of making another order.

An exact documented Gateway 30043 envelope under submit_payment.data enters QUOTE_REJECTED. Query the same payment and read the same unpaid cart before a new preparation is allowed. This removes the old quote, mandate and SIGN/SUBMIT approvals; the new preparation must return a new payment_details_id. Fresh sign and submit approvals are required. Unknown responses, generic JSON-RPC 30043, timeouts or payment-required alone never permit resubmission. The envelope adapter is based on official documents and has not been observed with a live rejection. See [the exact boundary and tests](RULE_COMPLIANCE.md#quote-rejection).

## Source and limits

Protocol source: official HSP QA tools/list and get_chain_config, captured 2026-12-03 08:12 KST. Tool output schemas define common fields. The submit_payment description and payment_mandate_json input description explicitly document the opaque mandate member names inspected here. The application forwards finalizer bytes unchanged.

Guide source: [Agentic Payment Guide, revision 2026-10-30](https://dorahacks.io/hackathon/hskchainseoul/agentic-payment-guide), reread December 3. The token balance check uses the fixed HashKey QA RPC at https://testnet.hsk.xyz. It verifies chain 133, reads token bytecode and balanceOf(payer) at one block, then checks that block's hash again. A local freshness rule rejects a chain head older than 120 seconds or more than 5 seconds ahead of the local clock; the result includes the block time. It does not require a separate native HSK balance and cannot sign or send a transaction.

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
| review | Offline. --id and --stage RECIPIENT, PAYER, SIGN or SUBMIT. Displays saved terms and approval digest; does not contact HSP. |
| confirm | --id, --stage and --approval copied from that review, only after the user's explicit approval. |
| create-order | --id. Requires recorded recipient approval; performs the first HSP write. |
| read-order | --id. Verifies the same stored cart and token. |
| prepare | --id. Requires payer approval; obtains the quote and wallet typed data. |
| signing-request | Online read-only preflight. --id and separate SIGN approval. Reads current exact-token balance and rechecks expiry and approval before returning unchanged EIP-712. |
| finalize | --id and --signature-file. The file must be a private regular file containing the wallet signature. No wallet private key is accepted. |
| submit | --id. Requires separate SUBMIT approval. Forwards the exact finalized bytes once. |
| query | --id. Reconciles the same payment without a second submission. |
| watch | --id. Queries every 15 seconds, reports Pending confirmation at 10 minutes and continues. Optional --session-minutes sets an explicit finite session; IDs remain resumable. |
| status | Offline. --id. Returns saved IDs and state without the signed mandate or user authorization. Use query for a fresh HSP payment observation. |

For commands that create or update state, the directory must exist or have an existing parent; it is created with mode 0700 when absent. Offline status and review require an existing private database and never create an empty state directory. The local data-seller key signs data offers only. It is separate from the payer's wallet and remains in a mode-0600 file. This local seller is part of the controlled demonstration, not an independently operated commercial data provider.

The caller does not have to manufacture a signed USD report. The draft command obtains the existing buyer/seller AI workflow, rechecks its source signature and reference, and creates a new offer that binds the explicitly supplied USD price and recipient. Actual token debit remains the unchanged gateway quote, not a USD conversion calculated by the app.


<br />

## Query and resume examples

These commands only query HSP and update the local observation record. They do not sign, submit or create an order.

```sh
PROOFWATCH_STATE='/path/to/private-state'
PROOFWATCH_PURCHASE='saved-purchase-id'

node purchase-operator.mjs query --state "$PROOFWATCH_STATE" --id "$PROOFWATCH_PURCHASE"
node purchase-operator.mjs watch --state "$PROOFWATCH_STATE" --id "$PROOFWATCH_PURCHASE"
```

For a client that can run for only ten minutes, select that limit explicitly:

```sh
node purchase-operator.mjs watch --state "$PROOFWATCH_STATE" --id "$PROOFWATCH_PURCHASE" --session-minutes 10
node purchase-operator.mjs status --state "$PROOFWATCH_STATE" --id "$PROOFWATCH_PURCHASE"
```

Repeat watch with the same ID to resume. Status and review remain available offline. Reports separate authorizedTerms from observedPayment; missing observed fields are unavailable, and approved token units are not proof of received funds.

A REPREPARATION_REQUIRED result means an exact quote rejection was reconciled. Run prepare explicitly, review the new SIGN terms, obtain that approval, export signing-request and pass the new wallet signature to finalize. Then review and separately approve SUBMIT. An existing finalized mandate is never reused. If data or cart expiry has passed, the purchase remains held.

Old saved records that lack the selected-network fee snapshot are also held before signing. For an unsubmitted, unexpired record, read-order refreshes the fee snapshot and clears the old quote and payer/sign/submission approvals. Review and confirm those terms again.
