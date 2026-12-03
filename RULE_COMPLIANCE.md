# ProofWatch rule conformance review

**Code safeguards reviewed on December 3, 2026. Real HSP settlement remains unexecuted.** This record covers the payment integration and its failure paths. It does not claim a live receipt, mainnet deployment, selection or prize eligibility.

## Navigation

- [Sources](#sources) — official guidance used for this review
- [Event conditions](#event-conditions) — submission and later-stage requirements
- [Code checks](#code-checks) — requirements and implemented behavior
- [Quote rejection](#quote-rejection) — exact error classification and recovery
- [Verification](#verification) — reproducible local evidence
- [Real execution](#real-execution) — remaining evidence and approvals

<br />

## Sources

- [Official Agentic Payment Guide](https://dorahacks.io/hackathon/hskchainseoul/agentic-payment-guide), revision October 30, 2026; reread December 3. It defines the eight tools, wallet handoff, approvals, fee rules, quote expiry and polling behavior.
- [Official Gateway appendix](https://github.com/hashkey-merchant/hashkey-merchant.github.io/blob/page/docs/en/appendix.md), file blob `8d2f40af8650280a0598c873bdf18e9c77e50e6f`. It defines the numeric `code`, English `msg` and `data` response envelope.
- Actual HSP QA `tools/list` and `get_chain_config` were captured on December 3. The `submit_payment` output schema identifies its `data` member as the Gateway submission result. [Earlier read-only connection evidence](evidence/hsp-purchase-readonly-20261203.json) is distinct from settlement evidence.
- [Official Q&A](https://dorahacks.io/hackathon/hskchainseoul/q%26a), including Q13, Q18 and Q31, reread December 3.
- [Official track page](https://dorahacks.io/hackathon/hskchainseoul/tracks) and [event details](https://dorahacks.io/hackathon/hskchainseoul/detail) remain the sources for contest eligibility. The code review below does not replace the organizer's evaluation.

<br />

## Event conditions

| Official condition | Current status |
| --- | --- |
| Q18 permits an initial testnet submission. Q31 asks for Git, demo and basic project information; a separate slide deck is not required. | The initial Build, public Git repository and demo video are linked from the README. Actual QA settlement remains unexecuted. |
| Selected Demo Day teams and the prize stage require mainnet deployment. | No mainnet deployment is claimed by this review. It is a separate later execution milestone. |
| Submission deadline: December 3, 13:00 KST. | This code update is after the deadline. Whether judges will use these later commits is unconfirmed. |
| Q13 expects roadmap, website and social progress. | The roadmap is the staged execution plan below. External website and social progress have not been verified. |

<br />

## Code checks

| Requirement | Implemented behavior | Evidence |
| --- | --- | --- |
| Use the official HSP flow | The fixed QA transport checks all eight tools and their required schema. It calls create, read, prepare, finalize, submit and query in their corresponding stages. | [Purchase implementation](hsp-purchase.mjs) |
| Confirm merchant, recipient and payer | Merchant is the user-confirmed Krako. Recipient and payer are separate values. Approval digests bind the current terms. | [Purchase tests](hsp-purchase.test.mjs) |
| Read the same order | The stored cart contents, merchant, USD price, selected token and recipient must match. A fresh read immediately before prepare must still say payment-required. Any payment progress returns to query-only handling. | [Rule tests](hsp-rule-compliance.test.mjs), [rejection tests](hsp-quote-recovery.test.mjs) |
| Explain who pays gas | The selected network's gas_fee_advanced and base fee appear in approval reviews. True means platform-paid gas; false means the payer's locked authorization includes the fee. The app preserves the server total. | [Rule tests](hsp-rule-compliance.test.mjs) |
| Check actual token funds before signing | The fixed QA RPC checks the exact configured token contract, confirmed payer and integer raw balance. This is separate from the caller's maximum budget. | [Balance reader](qa-token-balance.mjs) |
| Preserve server signing data | This QA path accepts the documented TransferWithAuthorization type, preserves EIP-712, sends the signature to finalize_payment and forwards the returned mandate string unchanged. The app does not construct the live JWT or payment hashes. | [Purchase tests](hsp-purchase.test.mjs) |
| Require separate sign and submit approvals | New preparation clears previous SIGN/SUBMIT approvals. A signature handoff and a submission each require their own current approval. | [Purchase tests](hsp-purchase.test.mjs) |
| Respect the real quote deadline | Preparation checks quote expiry using the time after RPC completion. Signing rechecks expiry after the balance read. Data and cart expiry also hold the workflow. | [Clock regressions](hsp-rule-compliance.test.mjs) |
| Reconcile uncertain submission | Lost responses, HTTP/tool failures, unclassified errors and generic JSON-RPC codes remain query-only. They do not create a second order or authorize another submission. | [Purchase tests](hsp-purchase.test.mjs), [rejection tests](hsp-quote-recovery.test.mjs) |
| Poll every 15 seconds | The watch command queries the saved payment ID. At ten minutes it reports Pending confirmation with both IDs and continues. An explicit session limit may pause and preserve those IDs. | [Polling tests](hsp-payment-poll.test.mjs) |
| Distinguish safe, finalized and failed | Watch stops at those three statuses. Only a fully matched finalized receipt grants fulfillment. Timeout and included keep polling. Failure reasons come from payment.status_reason. | [Rule tests](hsp-rule-compliance.test.mjs) |
| Report unknown states honestly | Unknown status or query failure reports the actual safe status/error and retains IDs. It does not synthesize successful or failed settlement. | [Rule tests](hsp-rule-compliance.test.mjs) |
| Separate approved terms from observed payment fields | Reports contain authorizedTerms and observedPayment separately. Missing observed network, payer, recipient or transaction hash is unavailable. A raw observed amount is derived only with matching chain/token metadata. | [Rule tests](hsp-rule-compliance.test.mjs) |
| Verify attribution and exact final payment | Fulfillment requires merchant attribution, all payment/order IDs, chain, token, payer, recipient, raw amount, fee mode and transaction evidence to match. Reusing one transaction for another purchase is rejected. | [Purchase tests](hsp-purchase.test.mjs) |
| Resume old saved state safely | Old records without a fee snapshot cannot reach signing. A pre-submit read-order refresh discards old quotes and approvals before new review. | [Legacy state regression](hsp-rule-compliance.test.mjs) |

No new browser surface or automatic wallet approval was added.

<br />

## Quote rejection

The adapter recognizes an explicit Gateway rejection only at the documented-forwarding path:

```json
{"data":{"code":30043,"msg":"Quote expired","data":null}}
```

This example is a **fixture of a documentation-based adapter**, not an observed live response. The outer data member comes from the captured HSP tool schema; the inner envelope comes from the official Gateway appendix. Connecting those two layers is an explicit implementation inference. Unknown nesting, extra envelope fields, string codes, tool text and generic JSON-RPC code 30043 do not grant retry permission.

After an exact Gateway 30043, the ledger saves the rejection and old preparation identity. It must query the same payment ID and verify attribution, the same flow, payment-required, no transaction evidence and the unchanged stored cart. The order readback must also remain payment-required. Only then does it remove the old prepared payload, finalized mandate and SIGN/SUBMIT approvals.

The caller must explicitly request a fresh prepare. The server must return a different payment_details_id. Signing and submission require new separate approvals. A final unpaid check runs immediately before that prepare call. Payment progress at either read keeps the workflow query-only. No recovery branch automatically signs, submits or creates another order.

<br />

## Verification

**111/111 full regression tests passed.** Independent review also passed the final 19 changed-scope tests after the timing and unpaid-order guards. Earlier broader review passed 61 selected tests before those final changes.

- [Full test output](evidence/tests-rules-20261203.tap)
- [Scope and source hashes](evidence/rule-compliance-20261203.json)
- [Operator commands](HSP_PURCHASE.md)

Tests use protocol-shaped fixtures, including simulated Gateway errors, timed polling, restart recovery and competing payment progress. No live order, wallet signature, payment, deployment or live 30043 response was created for this review. Browser layout was unchanged; earlier browser captures are historical evidence.

<br />

## Real execution

The public repository and initial Build are already registered; use the [README](README.md) for the current submission and video links. [SUBMISSION_DRAFT.md](SUBMISSION_DRAFT.md) preserves the earlier preparation history.

An actual QA purchase still needs confirmed recipient and payer addresses, an approved price/budget, a wallet signature and separate submission approval. The merchant remains Krako. HSP QA payment and any later required mainnet deployment are different operations. They were not executed by this code-conformance task.

The next delivery milestones are:

1. Complete one approved QA purchase and publish its verified attribution and transaction evidence.
2. Demonstrate the same purchase boundary with a separately operated data seller.
3. Complete the organizer's required mainnet work if selected for the later stage.

Common protocol parsing and polling helpers are shared with ActionPay. These are contest-authored integration helpers; the verified-data purchase logic and project evidence remain separate.
