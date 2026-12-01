# ProofWatch

Buyer checks data authenticity against an explicit trusted seller key and order freshness before proposing payment.

HSK Seoul 2026, Track 2 Payments. Local decision spike only: not a production service, not live payment/trading. Run `node --test core.test.mjs`. See run card, concept comparison, capability ledger and evidence. Local signed synthetic report tests only. Source provenance beyond trusted key, real data, agents, HSP and HSK registry pending.

## Interactive local demo (December 2)

Run `node interactive.mjs` and open the loopback URL printed in your terminal. Select a scenario and press **Run scenario**. The server runs the existing local workflow again on every request; the result is not a prerecorded HTML snapshot. Inputs are controlled fixtures, not wallet or live transaction inputs. ActionPay reads local filesystem capacity only. No HSP, actual payment, wallet, AI inference or deployment is claimed by this demo.

Run the full local suite with `node --test --test-reporter=tap *.test.mjs`. Prior live-read evidence is under `evidence/`; its observations are timestamped, not current live prices. The four contest projects use a common contest-authored presentation and loopback transport pattern; business logic and test scenarios are separate. Eligibility of common helper code remains to be confirmed.

## Additional local proof (December 2, 06:00)

Exact feed/chain/block request binding in seller-signed report plus independent value verification. `node --test feed-order.test.mjs`; fixture baseline uses signature and freshness only.
