# WageBridge

**Live demo:** [https://wagebridge-chi.vercel.app/](https://wagebridge-chi.vercel.app/)

**Payments-first payroll for remote and distributed teams, with Stellar Testnet support.**

WageBridge is an open-source payroll workspace for teams that pay and manage people across borders. It helps operators organise employee records, calculate payroll in NGN, prepare Stellar-based digital payments and review each payment's status. The current demo is intentionally Testnet-only and does not provide NGN cash-out or an offramp.

## Technology stack

- **Frontend:** JavaScript / TypeScript tooling, HTML and CSS.
- **Smart contracts:** Rust with the Soroban SDK (workspace at `Cargo.toml`; contract at `contracts/payroll/`).
- **Stellar integration:** Stellar SDK, Freighter wallet and Horizon Testnet.
- **Testing and CI:** Node.js tests plus Rust `cargo test` and Soroban contract build in GitHub Actions.

The Rust/Soroban payroll contract is a separate on-chain component. It supports employer-authorized batches of up to 50 token transfers, validates recipients and positive amounts, blocks replayed batch IDs, and emits a compact payroll batch event. Its unit tests cover authorization, duplicate recipients, invalid amounts, replay protection, insufficient-balance rollback and batch-size boundaries.

**Contract status:** The Soroban payroll contract is deployed to Stellar Testnet. Its on-chain instance storage was inspected and confirms the expected Circle USDC Testnet Stellar Asset Contract as the immutable `TrustedToken`. The browser includes a Soroban RPC simulation preview and a separate employer review/authorization path using Freighter transaction signing (and authorization-entry signing where required). The authorization path is Testnet-only and presents an explicit batch confirmation before requesting wallet approval. It has not yet been verified by a complete live payroll transaction; do not use it with real funds. The older per-employee Horizon payment flow remains available separately.

## Current MVP

- Public landing page with a one-click, clearly labelled sample workspace.
- Employee directory: add, edit, search and remove employees.
- Monthly payroll preview and salary totals in NGN.
- Payroll batch recording with duplicate-period protection.
- Payment history with CSV export.
- Local browser persistence for demo workspace data.
- Stellar Testnet payment flow using Freighter for transaction signing.
- Configurable asset code and issuer; no unverified USDC issuer is hard-coded.
- Explicit manual NGN-to-asset conversion rate before a payment is prepared.

## Try the demo

Open the [live demo](https://wagebridge-chi.vercel.app/) and choose **Explore the sample workspace** to see a populated payroll dashboard. The sample employees and payment rows are fictional; their wallet addresses are intentionally blank and sample payment rows cannot be submitted. Choose **Open dashboard** to start with an empty workspace. Demo records are stored only in your browser.

## Run locally

Serve the repository directory over HTTP (do not open `index.html` as a `file://` URL):

```bash
npx serve .
```

Run the unit tests with Node.js 20 or later:

```bash
npm test
```

To work on the Soroban contract, use Rust/Cargo (Rust 1.84 or later) from the repository root:

```bash
cargo test -p wagebridge-payroll
stellar contract build --package wagebridge-payroll
```

A compatible browser wallet extension such as Freighter is required for the current browser-based Testnet signing flow.

## Stellar Testnet payment setup

1. Create or use an employer account on Stellar Testnet and fund it with test XLM.
2. Install and unlock Freighter, then connect the wallet in WageBridge.
3. For a non-native asset such as USDC, verify the asset code and issuer from a trusted source and enter the issuer under **Settings**. WageBridge deliberately does not guess an issuer.
4. Add each employee's Stellar public address (G…).
5. Enter a verified manual NGN-per-token conversion rate on the Payroll screen. This is an operator-provided rate, not a live FX quote.
6. Record the payroll batch and choose **Pay on Testnet** for each employee. Review and approve each transaction in Freighter.

The current browser integration targets Stellar Testnet. It builds a Stellar payment operation, asks Freighter to sign it, and submits the signed transaction to the public Testnet Horizon endpoint. Recipients must have the relevant asset trustline. Native XLM payments do not require an asset issuer.

For a complete step-by-step test using Freighter and Testnet XLM, see the [Stellar Testnet payment walkthrough](./TESTNET_PAYMENT_WALKTHROUGH.md).

## Important limitations

This is an early-stage MVP, not production payroll infrastructure. Employee records, payroll batches and payment history are stored in the current browser's local storage; there is no backend, multi-user authentication, server-side database, role-based access control, automated tax/pension deductions, live foreign-exchange feed, or production payment support. Local storage is not a secure system of record. Do not enter sensitive employee information or use real funds.

Verify the asset issuer, conversion rate, destination address, amount and network before signing. WageBridge never asks users for secret keys or recovery phrases.

## Project direction

See [ROADMAP.md](./ROADMAP.md) for planned backend, security, compliance and production-readiness work. See [CONTRIBUTING.md](./CONTRIBUTING.md) for contribution guidance.

## Contributing

Contributions are welcome! You can help improve WageBridge through bug fixes, testing, accessibility improvements, documentation and new features.

- [Browse open issues](https://github.com/Fabluchy-labs/wagebridge/issues)
- [Read the contribution guide](./CONTRIBUTING.md)
- [Review the project roadmap](./ROADMAP.md)

Please read the contribution guide before submitting a pull request.

## License

Apache License 2.0. See [LICENSE](./LICENSE).
