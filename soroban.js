const CONTRACT_ID = "CDPGBDOQ23AC2AESKA2YY4DENB4LLFZ5AMZR4FK32LZ4DKTZZMF2BYMD";
const TRUSTED_TOKEN_ID = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const TRUSTED_TOKEN_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const RPC_URL = "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

export function toStroops7(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+(?:\.\d{1,7})?$/.test(text)) {
    throw new Error("Payment amount must be a positive decimal with no more than 7 places.");
  }
  const [whole, fraction = ""] = text.split(".");
  const amount = BigInt(whole) * 10_000_000n + BigInt((fraction + "0000000").slice(0, 7));
  if (amount <= 0n) throw new Error("Payment amount must be greater than zero.");
  return amount;
}

export async function simulateSorobanPayroll({ employer, batchId, payments }) {
  if (!/^G[A-Z2-7]{55}$/.test(String(employer || ""))) {
    throw new Error("Connect a valid Stellar Testnet employer wallet first.");
  }
  if (!batchId || String(batchId).length > 64) {
    throw new Error("The payroll batch ID is missing or too long.");
  }
  if (!Array.isArray(payments) || payments.length < 1 || payments.length > 50) {
    throw new Error("Soroban payroll batches must contain between 1 and 50 payments.");
  }

  const normalizedPayments = payments.map((payment) => {
    if (!/^G[A-Z2-7]{55}$/.test(String(payment.recipient || ""))) {
      throw new Error("Every employee must have a valid Stellar public address.");
    }
    if (payment.recipient === employer) {
      throw new Error("The employer wallet cannot also be a payroll recipient.");
    }
    return { recipient: payment.recipient, amount: toStroops7(payment.amount) };
  });
  const recipients = normalizedPayments.map((payment) => payment.recipient);
  if (new Set(recipients).size !== recipients.length) {
    throw new Error("A payroll batch cannot contain duplicate recipient wallets.");
  }

  const { contract, Networks } = await import("https://esm.sh/@stellar/stellar-sdk@16.4.1?bundle&target=es2022");
  const client = await contract.Client.from({
    contractId: CONTRACT_ID,
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    publicKey: employer
  });

  // Calling the generated-on-the-fly contract method simulates the invocation.
  // This function deliberately does not sign, submit, or send a transaction.
  const preview = await client.execute_payroll({
    employer,
    token: TRUSTED_TOKEN_ID,
    batch_id: String(batchId),
    payments: normalizedPayments
  });

  return {
    contractId: CONTRACT_ID,
    tokenId: TRUSTED_TOKEN_ID,
    network: Networks.TESTNET,
    paymentCount: normalizedPayments.length,
    simulated: true,
    readOnly: false,
    result: preview.result,
    simulation: preview.simulation
  };
}

export const sorobanPayrollConfig = Object.freeze({
  contractId: CONTRACT_ID,
  trustedTokenId: TRUSTED_TOKEN_ID,
  trustedTokenIssuer: TRUSTED_TOKEN_ISSUER,
  rpcUrl: RPC_URL,
  networkPassphrase: NETWORK_PASSPHRASE
});
