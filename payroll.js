export function calculatePayroll(employees) {
  if (!Array.isArray(employees)) return 0;

  return employees.reduce((total, employee) => {
    if (!employee || typeof employee !== "object" || employee.active === false) return total;
    const salary = Number(employee.salary);
    return total + (Number.isFinite(salary) && salary > 0 ? salary : 0);
  }, 0);
}

export function formatNaira(amount) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2
  }).format(Number(amount) || 0);
}


export function validateEmployee(employee) {
  const errors = {};
  const name = String(employee.name ?? "").trim();
  const email = String(employee.email ?? "").trim();
  const role = String(employee.role ?? "").trim();
  const salary = Number(employee.salary);
  const wallet = String(employee.wallet ?? "").trim().toUpperCase();

  if (!name) errors.name = "Enter the employee's full name.";
  else if (name.length > 80) errors.name = "Name must be 80 characters or fewer.";
  if (!email) errors.email = "Enter an email address.";
  else if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (!role) errors.role = "Enter the employee's job title.";
  else if (role.length > 80) errors.role = "Job title must be 80 characters or fewer.";
  if (!Number.isFinite(salary) || salary <= 0 || salary > 100000000000) errors.salary = "Enter a salary greater than ₦0 and no more than ₦100 billion.";
  if (wallet && !/^G[A-Z2-7]{55}$/.test(wallet)) errors.wallet = "Enter a valid Stellar G… public address, or leave this field empty.";
  return errors;
}

export function createPaymentLock() {
  const inFlight = new Set();
  return {
    tryAcquire(key) {
      if (inFlight.has(key)) return false;
      inFlight.add(key);
      return true;
    },
    release(key) { inFlight.delete(key); }
  };
}

export function isStellarTestnet(networkInfo, expectedPassphrase) {
  if (!networkInfo || networkInfo.error) return false;
  return networkInfo.network === "TESTNET"
    && typeof networkInfo.networkPassphrase === "string"
    && networkInfo.networkPassphrase === expectedPassphrase;
}

export async function checkRecipientAssetTrustline(server, recipientAddress, assetCode, issuer) {
  const code = String(assetCode || "").trim().toUpperCase();
  if (code === "XLM") return { ok: true, skipped: true };
  if (!code || !issuer) throw new Error("A credit asset code and issuer are required for a trustline check.");

  let account;
  try {
    account = await server.loadAccount(recipientAddress);
  } catch (error) {
    const status = error?.response?.status ?? error?.status;
    if (status === 404) return { ok: false, reason: "recipient_account_missing" };
    throw error;
  }

  const hasTrustline = Array.isArray(account?.balances) && account.balances.some(balance =>
    balance.asset_code === code && balance.asset_issuer === issuer
  );
  return hasTrustline
    ? { ok: true, skipped: false }
    : { ok: false, reason: "recipient_trustline_missing" };
}

export function toCsv(rows) {
  return rows.map(row => row.map(value => {
    const text = String(value ?? "");
    return '"' + text.replace(/"/g, '""') + '"';
  }).join(",")).join("\n");
}

export function getPaymentErrorInfo(error) {
  const response = error?.response?.data ?? {};
  const resultCodes = response?.extras?.result_codes ?? error?.extras?.result_codes ?? {};
  const operationCodes = Array.isArray(resultCodes.operations) ? resultCodes.operations.filter(Boolean) : [];
  const transactionCode = resultCodes.transaction || "";
  const rawMessage = typeof error === "string" ? error : String(error?.message || error?.error?.message || "");
  const searchable = [transactionCode, ...operationCodes, rawMessage].join(" ").toLowerCase();
  const code = operationCodes[0] || transactionCode || "unknown";

  if (error?.code === "recipient_account_missing") {
    return { code: "recipient_account_missing", message: "The employee's Stellar Testnet account does not exist yet. Ask them to activate it on Testnet, then retry." };
  }
  if (error?.code === "recipient_trustline_missing") {
    return { code: "recipient_trustline_missing", message: "The employee's wallet does not have a trustline for this exact asset and issuer. Ask them to add it on Stellar Testnet, then retry." };
  }
  if (/reject|declin|user cancel|cancelled|canceled|denied/.test(searchable)) {
    return { code: code === "unknown" ? "user_rejected" : code, message: "You cancelled the wallet request. No payment was sent. Try again when you are ready." };
  }
  if (/freighter.*(not installed|unavailable)|wallet.*(not available|not installed)|wallet api did not load|wallet signing api is unavailable/.test(searchable)) {
    return { code: code === "unknown" ? "wallet_unavailable" : code, message: "Freighter is unavailable. Install or unlock the wallet extension, refresh WageBridge, and reconnect." };
  }
  if (searchable.includes("op_no_trust")) {
    return { code, message: "The employee's wallet has not added a trustline for this asset. Add the asset trustline on Stellar Testnet, then retry." };
  }
  if (searchable.includes("op_line_full")) {
    return { code, message: "The employee's asset balance limit has been reached. Ask them to increase the trustline limit before retrying." };
  }
  if (searchable.includes("op_no_destination")) {
    return { code, message: "The employee's Stellar Testnet account does not exist yet. Activate the account on Testnet, then retry." };
  }
  if (searchable.includes("tx_insufficient_balance") || searchable.includes("op_underfunded")) {
    return { code, message: "The connected wallet does not have enough funds for this payment and its network fee. Fund it on Testnet, then retry." };
  }
  if (searchable.includes("tx_bad_auth")) {
    return { code, message: "The wallet did not authorize this transaction. Reconnect Freighter and approve the payment when prompted." };
  }
  if (searchable.includes("tx_bad_seq")) {
    return { code, message: "The wallet sequence changed, possibly because another transaction was submitted. Reconnect the wallet and retry." };
  }
  if (searchable.includes("tx_insufficient_fee")) {
    return { code, message: "The network fee was too low. Wait briefly and retry the payment." };
  }
  if (searchable.includes("tx_too_late") || searchable.includes("tx_too_early")) {
    return { code, message: "The transaction expired before it could be submitted. Start a new payment attempt." };
  }
  if (searchable.includes("tx_failed")) {
    return { code, message: "Stellar rejected one of the payment operations. Check the employee's account, asset trustline and available balance, then retry." };
  }
  if (/asset|issuer|trustline/.test(searchable)) {
    return { code: code === "unknown" ? "asset_configuration" : code, message: "The asset settings may be incorrect. Check the asset code and Testnet issuer in Settings, then retry." };
  }
  if (/network|fetch|timeout|horizon|connection|temporar/.test(searchable)) {
    return { code: code === "unknown" ? "network_error" : code, message: "Could not reach Stellar Testnet. Check your internet connection and try again in a moment." };
  }
  return { code, message: "The payment could not be submitted. Check the wallet connection, employee address and Testnet asset settings, then try again." };
}

export function getEmployeeSearchState(totalEmployees, matchingEmployees, query) {
  if (totalEmployees === 0) return "empty";
  if (matchingEmployees === 0 && String(query ?? "").trim()) return "no-results";
  return "results";
}


export function createPendingPayments(employees, batch) {
  const rate = Number(batch.exchangeRate);
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error("A valid NGN-per-asset conversion rate is required.");
  }
  return employees.map(employee => {
    const amount = (Number(employee.salary) / rate).toFixed(7);
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      throw new Error("The converted payment amount must be greater than zero.");
    }
    return {
      id: batch.id + ":" + employee.id,
      employeeId: employee.id,
      batchId: batch.id,
      employeeName: employee.name,
      amount,
      assetCode: batch.assetCode,
      status: "PENDING",
      txHash: "",
      createdAt: batch.createdAt,
      batchPeriod: batch.period,
      error: "",
      errorCode: ""
    };
  });
}
