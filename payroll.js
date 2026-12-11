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

export function toCsv(rows) {
  return rows.map(row => row.map(value => {
    const text = String(value ?? "");
    return '"' + text.replace(/"/g, '""') + '"';
  }).join(",")).join("\n");
}
