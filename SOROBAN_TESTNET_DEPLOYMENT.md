# Soroban Testnet deployment preparation

This guide deploys the experimental WageBridge payroll contract to **Stellar Testnet only**. Deployment publishes code and initializes its immutable trusted-token setting; it does not connect the browser app to the contract or move payroll funds.

## Safety and prerequisites

- Use a dedicated Stellar Testnet account with no real funds.
- Never paste a secret key, recovery phrase or wallet export into GitHub, chat, an issue, a pull request or a browser form.
- Keep the contract marked experimental and unaudited.
- Do not use this contract for real payroll.
- The trusted token contract address is fixed at deployment and cannot be changed through a public method in this contract version. Select and independently verify the exact Testnet token contract and issuer before deployment. Do not assume a token address from a name or ticker.

You need Rust, the `wasm32v1-none` target and the Stellar CLI. The repository's GitHub Actions workflow tests and builds the contract and publishes the WASM file as the short-lived artifact `wagebridge-payroll-wasm` (7-day retention).

## Option A: build locally

From the repository root:

```bash
cargo test -p wagebridge-payroll
stellar contract build --package wagebridge-payroll
```

The expected WASM output is:

```text
target/wasm32v1-none/release/wagebridge_payroll.wasm
```

Do not continue if the tests or build fail.

## Option B: use the GitHub Actions artifact

1. Open the repository's **Actions** tab.
2. Open the successful **Soroban payroll contract** run for this branch.
3. In **Artifacts**, download `wagebridge-payroll-wasm`.
4. Extract the ZIP and confirm it contains `wagebridge_payroll.wasm`.

The artifact is a build output, not a deployment. It expires after 7 days; rerun the workflow to produce a fresh one.

## Generate and fund a Testnet deployer identity

Use the Stellar CLI to create a dedicated Testnet identity and fund it:

```bash
stellar keys generate wagebridge-deployer --network testnet --fund
stellar keys address wagebridge-deployer
```

The address command prints the public `G…` address. Keep the identity's secret material private and local to your trusted environment. Do not share it.

## Deploy the contract

First, independently verify the intended Testnet token contract address (a `C…` address) and its issuer. The contract will accept **only this exact token contract** for all payroll batches. The setting is immutable in this version; choosing the wrong token requires deploying a new contract.

Pass the trusted token address as the constructor argument after `--`:

```bash
stellar contract deploy \
  --wasm target/wasm32v1-none/release/wagebridge_payroll.wasm \
  --source-account wagebridge-deployer \
  --network testnet \
  -- \
  --trusted-token <VERIFIED_TESTNET_TOKEN_CONTRACT_ID>
```

The CLI returns a contract ID beginning with `C`. Save that public contract ID in your project notes. Record the deployment transaction hash as well if the CLI displays it.

**Stop after deployment.** Do not call `execute_payroll` yet. The browser app still uses direct Stellar payment operations; it does not invoke this contract. Token issuer controls, trustlines, wallet authorization and the browser integration still require separate review and Testnet validation.

## Verify the deployed interface

Replace `<CONTRACT_ID>` with the returned public contract ID:

```bash
stellar contract info interface \
  --contract-id <CONTRACT_ID> \
  --network testnet
```

Confirm that the interface includes:

- `execute_payroll(employer, token, batch_id, payments)`
- `is_batch_processed(employer, batch_id)`
- A constructor that accepts `trusted_token: Address`

The `payments` argument is a vector of `Payment` values, each containing a recipient address and a positive integer amount in the token's smallest units. Batch IDs must contain 1–64 bytes.

## What happens next

After deployment is independently verified, the next engineering step is a separate browser integration adapter that:

1. Builds a Soroban invocation for the deployed contract.
2. Uses Freighter to authorize the employer address and sign the transaction.
3. Simulates the invocation before asking for approval.
4. Submits to Soroban RPC and confirms the final on-chain result.
5. Records the contract transaction hash and batch ID without treating a simulation as a completed payment.

The existing direct Horizon payment path should remain available only as a clearly labelled legacy/test path until the Soroban path has passed end-to-end Testnet tests. Do not silently switch existing users or mark a batch paid based only on a successful simulation.
