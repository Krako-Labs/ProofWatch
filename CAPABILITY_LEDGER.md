# Capability and evidence ledger

| Operation | Runtime | State / evidence |
|---|---|---|
| Deterministic decision core | Node built-ins | Run node --test, see evidence/local-tests.log |
| AI planner and independent agents | TBD | Not implemented |
| HSK chain / DEX / registry | Official SDK/RPC, read-only initially | Target execution unverified; mainnet explicit approval |
| HSP if required | Official QA MCP after IP approval | Status blank, endpoint access forbidden |
| Wallet and settlement | User-authorized only | No wallet, funds, signatures or transfers |
| Browser demo/video | Actual runtime | Not yet built |

## 08:00 checkpoint (supersedes outdated local spike statuses)

| Operation | Evidence / gate |
|---|---|
| Deterministic core | Local fixtures; tests-08.log |
| Actual read-only observations | Actual read-only RPC comparison: evidence/live-run-03b.json; signed local fixtures and mock reservations only. |
| AI agent | No inference evidence; prior tool refusal respected |
| HSP | Krako row 48 Status blank at 08:00 check; no endpoint access |
| Wallet / settlement / mainnet | Not performed; explicit authorization required |
| Interactive demo | Loopback HTTP + Chrome; browser-08.json; demo-08.mp4 edited internal capture |
| Release / submission | HOLD; multi-award eligibility and public links unresolved |

## 09:00 checkpoint

Added bound-live.mjs, regression test, actual execution evidence. No actual trade/payment or AI inference.

- 10:00: separate buyer/seller process, synthetic fixture data and mock reservation only.

- 11:00: Separate seller process reads public HSK RPC; buyer reads a second RPC and verifies identical block; signed fixture reports, mock reservation only. See evidence/tests-11.log.

## 12:00 AI diagnostic checkpoint

Local inference selects bounded fixture scenario; output enum checked, unknown rejected. See evidence/ai-12.json and tests-12.log. No AI authorization or live wallet/settlement.

## 13:00 bounded workflow

Run: `node intent-purchase.mjs`. See evidence/run-13.json and .exit; no wallet, HSP or real settlement. Browser QA is existing UI, not the new CLI.

## 14:00 current evidence UI

POST /current-evidence uses fixed Node child command intent-purchase.mjs, single in-flight request, loopback origin checks, bounded output and time. No real transaction. QA evidence recorded separately.

## 15:08 current workflow update

Separate local seller subprocess now performs its own bounded AI inference before reading a supported feed. Buyer still verifies and reserves mock only. No independent model host.

- HSP QA live read-only schema and chain config adapter implemented; payment remains gated.


## 20:00 KST regression checkpoint

Reject future QA configuration, invalid clock, and ambiguous token configuration; local preview only. Reproduce with node --test *.test.mjs. Evidence: evidence/tests-2000.tap. No wallet use, order, signing, submission or settlement.

## 2026-12-03 01:00 current preview

Scenario response binding and stale result clearing; current evidence in CURRENT_STATUS.md. Previously verified public HSK data reads; HSP QA connectivity/schema evidence is historical, not settlement. Current sheet match unavailable. No real HSP payment.

## 02:00 portable preview

Allowlisted source copied to clean temporary directory; fixture-only preview and negative permission checks executed under Node 26. No credentials, wallet, HSP endpoint, public deployment or final video. See evidence/portable-preview-0200.json.
