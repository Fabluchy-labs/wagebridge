export function calculatePayroll(employees) {
  return employees
    .filter(employee => employee.active !== false)
    .reduce((total, employee) => total + Math.max(0, Number(employee.salary) || 0), 0);
}

export function formatNaira(amount) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2
  }).format(Number(amount) || 0);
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
