# WageBridge Roadmap

WageBridge is being developed as a **payments-first payroll workspace** for remote and distributed teams. The near-term goal is a clear, demonstrable Stellar Testnet payroll flow—not an unverified promise of production payments or NGN cash-out.

## Phase 1 — Reviewer-ready product experience
- [x] Public product landing page with clear payments-first positioning.
- [x] One-click sample workspace with fictional, non-payable employee and payment records.
- [x] Empty-workspace path for operators who want to start from scratch.
- [x] Public README, contribution guide, security policy and scoped contributor issues.
- [ ] Add product screenshots and a short demo walkthrough.
- [ ] Validate the live deployment after each release.

## Phase 2 — Safer Stellar payroll payments
- [ ] Add recipient account and asset trustline preflight checks before building a payment.
- [ ] Strengthen duplicate-payment protection with durable idempotency beyond browser memory.
- [ ] Verify submitted transaction results and reconcile batch/payment statuses after network confirmation.
- [ ] Support additional compatible Stellar wallets through a maintained wallet adapter.
- [ ] Add automated end-to-end coverage against Stellar Testnet.
- [ ] Restrict the first documented payroll asset flow to a verified Stellar USDC Testnet asset; keep issuer details configurable and independently verified.

## Phase 3 — Reliable payroll operations
- [ ] Integrate a reputable FX data provider and store the quote, source and timestamp with each payroll batch.
- [ ] Add a backend API and persistent database.
- [ ] Add employer authentication, organisation workspaces and role-based access controls.
- [ ] Add audit logs, approval workflows and secure employee-data handling.
- [ ] Add payroll receipts, payslips and operational reporting.

## Phase 4 — NGN payout partner research
- [ ] Identify and assess licensed payout partners that explicitly support Stellar USDC settlement and NGN disbursement.
- [ ] Validate KYC, liquidity, fees, settlement times, supported corridors and regulatory responsibilities.
- [ ] Integrate cash-out only after a partner agreement and compliance review are in place.

**Offramp status:** Not available in the current MVP. A Stellar USDC payment and a USDC-to-NGN cash-out are separate services; WageBridge does not currently convert or withdraw funds to Nigerian bank accounts.

## Production readiness
- [ ] Independent security review and threat modelling.
- [ ] Monitoring, alerting, backups and incident runbooks.
- [ ] Country-by-country legal and compliance assessment.
- [ ] Production network support behind explicit deployment controls.
- [ ] User research and accessibility review.

Items marked complete describe the current repository experience only. The application remains an early-stage Testnet MVP and must not be used with real funds or sensitive employee information.
