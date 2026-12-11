# Stellar Testnet payment walkthrough

This guide walks through a small end-to-end WageBridge payment using **test XLM on Stellar Testnet**. Testnet assets have no real-world value. WageBridge does not support Mainnet payments.

## Before you start

- Open the [WageBridge live demo](https://wagebridge-chi.vercel.app/) in a desktop browser that supports the Freighter browser extension.
- Install Freighter only from its [official website](https://www.freighter.app/).
- Use a wallet created specifically for testing. Do not import a wallet that holds real funds.
- Keep your recovery phrase and secret key private. WageBridge only needs the public wallet address and never asks for a secret key or recovery phrase.

## 1. Set Freighter to Stellar Testnet

1. Open and unlock Freighter.
2. In Freighter's network selector, choose **Stellar Testnet**.
3. Create a new test wallet if you do not already have one.
4. Copy the wallet's **public address**. A Stellar account public address starts with `G`.

Check the network carefully. WageBridge verifies the connected wallet's network and blocks payment signing unless it confirms Stellar Testnet.

## 2. Fund the employer wallet with test XLM

The employer wallet pays the network fee and supplies the XLM payment amount.

1. Copy the employer wallet's public address from Freighter.
2. Open the [Stellar Testnet Friendbot](https://friendbot.stellar.org/).
3. Add your public address as the `addr` query parameter, for example:

   `https://friendbot.stellar.org/?addr=YOUR_PUBLIC_KEY`

4. Replace `YOUR_PUBLIC_KEY` with the public address you copied and open the URL.
5. Wait for Friendbot to confirm that the account has been funded.

Friendbot is a faucet for test networks; it does not provide real XLM. See the [Stellar Friendbot project](https://github.com/stellar/friendbot).

## 3. Prepare a recipient test account

The employee's recipient account must exist on Stellar Testnet.

1. Create a second test wallet in Freighter, or use another test account that you control.
2. Copy its public address.
3. Fund that address with Friendbot using the same process above.
4. Keep the recipient's secret key private. You only need its public address in WageBridge.

Using a second wallet lets you verify that the payment reaches a different account.

## 4. Configure WageBridge for native XLM

For the first test, use native XLM. It does not require an asset issuer or a trustline.

1. In WageBridge, open **Settings**.
2. Set **Asset code** to `XLM`.
3. Leave **Asset issuer public key** empty.
4. Save the configuration.
5. Click **Connect Freighter wallet** and approve the connection.
6. Confirm Freighter is still set to **Stellar Testnet**.

Do not enter a secret key or recovery phrase into any WageBridge field.

## 5. Add an employee

1. Open **Employees** and choose **Add employee**.
2. Enter test information, such as a name, email, job title and a small salary amount in NGN.
3. Paste the recipient wallet's public `G…` address into **Stellar public wallet address**.
4. Save the employee.

Use fictional employee details while testing. WageBridge currently stores workspace information in this browser's local storage.

## 6. Record a small payroll batch

1. Open **Payroll**.
2. Choose a payroll period that has not already been recorded.
3. Select **XLM** as the payment asset.
4. Enter a manual **NGN per asset unit** conversion rate. This is an operator-provided test value, not a live exchange rate. For a small test, choose a rate that converts the salary to a modest XLM amount.
5. Review the employee and total payroll information.
6. Choose **Record payroll batch**.

Recording a batch does not move funds. It creates pending payment records for the employees in the batch.

## 7. Submit and approve the Testnet payment

1. Open **Payment history**.
2. Find the pending employee payment and choose **Pay on Testnet**.
3. Review the transaction request in Freighter, including the destination, asset and amount.
4. Approve it only if the details are correct.
5. Wait for WageBridge to report that the payment was submitted successfully.

WageBridge sends each payment separately. The in-flight payment lock prevents duplicate simultaneous submissions for the same employee and batch. If a payment fails, read the explanation in Payment history, correct the issue, and retry.

**Important:** approving a transaction in Freighter only signs it; it does not prove that the network has accepted and settled the payment. Treat the payment as complete only after WageBridge reports success and the transaction hash opens as successful on the Stellar Testnet explorer.

## 8. Verify the transaction

1. In Payment history, find the successful payment.
2. Choose **View tx**.
3. Confirm that the transaction appears on the [Stellar Testnet explorer](https://stellar.expert/explorer/testnet).

A successful payment should have a transaction hash and a successful status.

## If something goes wrong

- **Wallet unavailable:** install or unlock Freighter, refresh WageBridge and reconnect.
- **Wrong network:** switch Freighter to Stellar Testnet and reconnect.
- **Insufficient funds:** fund the employer test wallet with Friendbot.
- **Recipient account does not exist:** fund the recipient's public address with Friendbot.
- **Missing trustline:** this applies to non-native assets, not native XLM. Add the correct asset trustline to the recipient account before retrying.
- **Payment failed:** use the message shown in Payment history, correct the issue, then retry. Do not repeatedly click while a payment is already processing.

## Safety checklist

- [ ] Freighter is on Stellar Testnet.
- [ ] The employer wallet is a test wallet funded with test XLM.
- [ ] The recipient is a test account that you control.
- [ ] The asset, recipient public address and amount are correct.
- [ ] The manual conversion rate is understood and verified for this test.
- [ ] No secret key or recovery phrase has been shared or entered.
- [ ] The transaction is checked on the Testnet explorer, not Mainnet.

## Current product limitations

WageBridge is an early-stage MVP. Employee records, payroll batches and payment history are stored in the current browser's local storage. The app does not provide a server-side database, multi-user authentication, automated deductions, live FX pricing or production payment support. Do not use it to process real salaries or real funds.
