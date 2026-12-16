# WageBridge Soroban Payroll Contract

This crate is the first Rust/Soroban component for WageBridge. It is a **Testnet-first batch payout contract**, not a production payroll or NGN offramp.

## What it does

- Accepts a payroll batch with a unique 32-byte batch ID.
- Pays up to 50 distinct recipient addresses in one atomic contract invocation.
- Requires the employer to authorize the batch.
- Uses the standard Soroban token interface, so a Stellar Asset Contract (SAC) can be supplied as the token.
- Rejects empty batches, mismatched arrays, non-positive amounts, duplicate recipients and previously processed batch IDs.
- Emits a `PayrollBatchPaid` event after successful transfers.

If any token transfer fails, Soroban transaction atomicity means the whole invocation fails; the processed marker is not committed.

## Important design boundaries

- The contract transfers tokens directly from the employer's balance; it does not custody deposits or implement escrow.
- The employer must authorize the contract invocation and the nested token transfers in the Soroban authorization tree.
- The contract does not choose or verify an asset issuer. The calling application must display and verify the token contract address and network before the employer signs.
- Amounts are token base units, not NGN values. The frontend must convert decimal token amounts to the token's integer precision correctly.
- The replay-protection record is persistent contract storage and is subject to Soroban storage rent/TTL rules. A production release needs a deliberate retention/extension policy and operational monitoring.
- This contract does not provide FX conversion, KYC, compliance, fiat settlement or NGN cash-out.

## Build and test

Use Rust 1.84 or later and a Stellar CLI version compatible with the Soroban SDK.

```bash
stellar contract build
cargo test
```

The contract has not been deployed. Do not use it with real funds. The next integration step is a reviewed test suite, Testnet deployment, and a frontend invocation flow that lets the employer inspect and authorize the complete batch.
