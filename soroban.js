const CONTRACT_ID = "CDPGBDOQ23AC2AESKA2YY4DENB4LLFZ5AMZR4FK32LZ4DKTZZMF2BYMD";
const TRUSTED_TOKEN_ID = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const TRUSTED_TOKEN_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const RPC_URL = "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

export function toStroops7(value) {
  const text = String(value ?? "").trim();
  if (!/^\\d+(?:\\.\\d{1,7})?$/.test(text)) throw new Error("Payment amount must be a positive decimal with no more than 7 places.");
  const [whole, fraction = ""] = text.split(".");
  const amount = BigInt(whole) * 10_000_000n + BigInt((fraction + "0000000").slice(0, 7));
  if (amount <= 0n) throw new Error("Payment amount must be greater than zero.");
  return amount;
}

function validateBatch({ employer, batchId, payments }) {
  if (!/^G[A-Z2-7]{55}$/.test(String(employer || ""))) throw new Error("Connect a valid Stellar Testnet employer wallet first.");
  if (!batchId || String(batchId).length > 64) throw new Error("The payroll batch ID is missing or too long.");
  if (!Array.isArray(payments) || payments.length < 1 || payments.length > 50) throw new Error("Soroban payroll batches must contain between 1 and 50 payments.");
  const normalized = payments.map(payment => {
    if (!/^G[A-Z2-7]{55}$/.test(String(payment.recipient || ""))) throw new Error("Every employee must have a valid Stellar public address.");
    if (payment.recipient === employer) throw new Error("The employer wallet cannot also be a payroll recipient.");
    return { recipient: payment.recipient, amount: toStroops7(payment.amount) };
  });
  if (new Set(normalized.map(payment => payment.recipient)).size !== normalized.length) throw new Error("A payroll batch cannot contain duplicate recipient wallets.");
  return normalized;
}

function walletCallbacks(Freighter, employer) {
  if (typeof Freighter?.signTransaction !== "function") throw new Error("This Freighter version does not expose signTransaction. Update Freighter and reconnect.");
  const signTransaction = async (xdr, opts = {}) => {
    const response = await Freighter.signTransaction(xdr, {
      address: employer,
      networkPassphrase: NETWORK_PASSPHRASE,
      ...opts
    });
    if (response?.error) throw new Error(response.error.message || "Freighter transaction signing failed.");
    if (!response?.signedTxXdr) throw new Error("Freighter did not return a signed transaction.");
    return response;
  };
  const signAuthEntry = async (authEntry, opts = {}) => {
    if (typeof Freighter.signAuthEntry !== "function") throw new Error("Freighter does not support Soroban authorization-entry signing. Update the wallet.");
    const response = await Freighter.signAuthEntry(authEntry, {
      address: employer,
      networkPassphrase: NETWORK_PASSPHRASE,
      ...opts
    });
    if (response?.error) throw new Error(response.error.message || "Freighter authorization signing failed.");
    if (!response?.signedAuthEntry) throw new Error("Freighter did not return a signed authorization entry.");
    return response;
  };
  return { signTransaction, signAuthEntry };
}

async function makePayrollTransaction({ employer, batchId, payments, Freighter }) {
  const normalizedPayments = validateBatch({ employer, batchId, payments });
  const { contract, Networks } = await import("https://esm.sh/@stellar/stellar-sdk@16.4.1?bundle&target=es2022");
  const callbacks = walletCallbacks(Freighter, employer);
  const client = await contract.Client.from({
    contractId: CONTRACT_ID,
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    publicKey: employer,
    signTransaction: callbacks.signTransaction,
    signAuthEntry: callbacks.signAuthEntry
  });
  const tx = await client.execute_payroll({
    employer,
    token: TRUSTED_TOKEN_ID,
    batch_id: String(batchId),
    payments: normalizedPayments
  });
  return { tx, Networks, normalizedPayments };
}

export async function simulateSorobanPayroll({ employer, batchId, payments, Freighter = window.freighterApi }) {
  const { tx, Networks, normalizedPayments } = await makePayrollTransaction({ employer, batchId, payments, Freighter });
  return {
    contractId: CONTRACT_ID,
    tokenId: TRUSTED_TOKEN_ID,
    network: Networks.TESTNET,
    paymentCount: normalizedPayments.length,
    simulated: true,
    isReadCall: tx.isReadCall,
    result: tx.result,
    simulation: tx.simulation
  };
}

// This is the only function that can submit a payroll contract invocation.
// Call it only after the UI has displayed the complete batch and the employer
// has explicitly confirmed. The wallet then presents its own signing prompt.
export async function authorizeAndSubmitSorobanPayroll({ employer, batchId, payments, Freighter = window.freighterApi }) {
  const { tx, normalizedPayments } = await makePayrollTransaction({ employer, batchId, payments, Freighter });
  if (tx.isReadCall) throw new Error("Unexpected read-only contract call; refusing to submit.");
  const additionalSigners = tx.needsNonInvokerSigningBy();
  if (additionalSigners.length) {
    for (const address of additionalSigners) {
      if (address !== employer) throw new Error("The contract requests authorization from an unexpected account: " + address);
      await tx.signAuthEntries({ address, signAuthEntry: walletCallbacks(Freighter, employer).signAuthEntry });
    }
  }
  const sent = await tx.signAndSend({ signTransaction: walletCallbacks(Freighter, employer).signTransaction });
  const response = sent.getTransactionResponse?.() || sent.sendTransactionResponse || {};
  return {
    paymentCount: normalizedPayments.length,
    transactionHash: response.hash || response.txHash || "",
    result: sent.result,
    response
  };
}

export const sorobanPayrollConfig = Object.freeze({
  contractId: CONTRACT_ID,
  trustedTokenId: TRUSTED_TOKEN_ID,
  trustedTokenIssuer: TRUSTED_TOKEN_ISSUER,
  rpcUrl: RPC_URL,
  networkPassphrase: NETWORK_PASSPHRASE
});
