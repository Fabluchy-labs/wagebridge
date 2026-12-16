# WageBridge Soroban Payroll Contract

A Rust smart contract for employer-authorized batch payouts using Stellar's standard token interface (SEP-41 / Stellar Asset Contracts).

## Current scope

- Employer authorization is required for each payroll batch.
- Batch size is limited to 1–50 payments.
- Amounts must be positive.
- Duplicate recipients and paying the employer as a recipient are rejected.
- A batch ID can only be processed once per employer while its replay marker is available. The marker is extended to the network maximum TTL; after expiry, it may need restoration from the Soroban Expired State Stack before replay checks can recognize it.
- Each successful payment emits a `PayrollPayment` event.
- Soroban transaction atomicity means a failed transfer reverts the whole batch.

## Important boundaries

This is an experimental Testnet contract, not production payroll infrastructure. It does not implement NGN conversion, an offramp, employee identity/KYC, tax deductions, payroll scheduling, or a production backend. The token address is supplied by the caller and must be independently verified. The contract has not been audited.

The employer must authorize the contract invocation and the nested token transfers with a Soroban-compatible wallet flow. The existing WageBridge Freighter/Horizon payment flow does not automatically call this contract; frontend integration is a separate step.

## Build and test

Use Rust 1.84 or later and the Stellar CLI version compatible with the SDK:

```sh
rustup target add wasm32v1-none
cargo test -p wagebridge-payroll
stellar contract build --package wagebridge-payroll
```

The current unit tests cover successful transfers, replay rejection, missing employer authorization, zero amounts, and duplicate recipients. Insufficient-balance rollback, maximum-batch boundaries, event assertions, and long-term storage-expiry restoration still need dedicated tests.

Run tests before any Testnet deployment. Never use real funds with this experimental contract.
