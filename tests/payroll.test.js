import test from "node:test";
import assert from "node:assert/strict";
import { calculatePayroll, validateEmployee, toCsv, checkRecipientAssetTrustline } from "../payroll.js";

test("calculates the total for active employee salaries", () => {
  assert.equal(calculatePayroll([{salary:100000},{salary:250000},{salary:50000}]), 400000);
});

test("excludes inactive employees", () => {
  assert.equal(calculatePayroll([{salary:100000},{salary:250000,active:false}]), 100000);
});

test("handles empty and invalid salary values safely", () => {
  assert.equal(calculatePayroll([]), 0);
  assert.equal(calculatePayroll([{salary:"not-a-number"},{salary:-500}]), 0);
});

test("supports decimal salary amounts", () => {
  assert.equal(calculatePayroll([{salary:100.25},{salary:50.5}]), 150.75);
});


test("accepts a complete employee record with an optional empty wallet", () => {
  assert.deepEqual(validateEmployee({name:"Ada Okafor",email:"ada@example.com",role:"Designer",salary:250000,wallet:""}), {});
});

test("rejects missing name, invalid email, missing role and invalid salary", () => {
  const errors = validateEmployee({name:" ",email:"not-an-email",role:"",salary:0,wallet:""});
  assert.deepEqual(Object.keys(errors), ["name","email","role","salary"]);
});

test("rejects malformed Stellar public wallet addresses", () => {
  assert.equal(validateEmployee({name:"Ada",email:"ada@example.com",role:"Designer",salary:100,wallet:"not-a-wallet"}).wallet !== undefined, true);
});

test("accepts a correctly shaped Stellar public wallet address", () => {
  assert.equal(validateEmployee({name:"Ada",email:"ada@example.com",role:"Designer",salary:100,wallet:"G"+"A".repeat(55)}).wallet, undefined);
});

test("ignores inactive employees with invalid salary values", () => {
  assert.equal(calculatePayroll([{salary:500,active:false},{salary:100,active:true}]), 100);
});

test("does not mutate the employee list while calculating payroll", () => {
  const employees = [{salary:100,active:true},{salary:200,active:false}];
  const snapshot = structuredClone(employees);
  calculatePayroll(employees);
  assert.deepEqual(employees, snapshot);
});

test("handles numeric strings and zero without producing NaN", () => {
  assert.equal(calculatePayroll([{salary:"1250.50"},{salary:0}]), 1250.5);
});

test("payment lock blocks concurrent attempts and permits retry after release", async () => {
  const { createPaymentLock } = await import("../payroll.js");
  const lock = createPaymentLock();
  assert.equal(lock.tryAcquire("batch-1:employee-1"), true);
  assert.equal(lock.tryAcquire("batch-1:employee-1"), false);
  lock.release("batch-1:employee-1");
  assert.equal(lock.tryAcquire("batch-1:employee-1"), true);
});

test("payment locks are independent for different employees", async () => {
  const { createPaymentLock } = await import("../payroll.js");
  const lock = createPaymentLock();
  assert.equal(lock.tryAcquire("batch-1:employee-1"), true);
  assert.equal(lock.tryAcquire("batch-1:employee-2"), true);
});

test("accepts only the expected Stellar Testnet network and passphrase", async () => {
  const { isStellarTestnet } = await import("../payroll.js");
  const expected = "Test SDF Network ; September 2015";
  assert.equal(isStellarTestnet({network:"TESTNET",networkPassphrase:expected},expected), true);
});

test("rejects Mainnet, other networks, mismatched passphrase and missing network details", async () => {
  const { isStellarTestnet } = await import("../payroll.js");
  const expected = "Test SDF Network ; September 2015";
  assert.equal(isStellarTestnet({network:"PUBLIC",networkPassphrase:"Public Global Stellar Network ; September 2015"},expected), false);
  assert.equal(isStellarTestnet({network:"FUTURENET",networkPassphrase:"Test SDF Future Network ; October 2022"},expected), false);
  assert.equal(isStellarTestnet({network:"TESTNET",networkPassphrase:"wrong"},expected), false);
  assert.equal(isStellarTestnet(undefined,expected), false);
  assert.equal(isStellarTestnet({error:{message:"Wallet unavailable"}},expected), false);
});

test("CSV export safely handles commas, quotes, LF and CRLF inside cells", () => {
  const csv = toCsv([
    ["Name", "Note", "Comment"],
    ["Ada, Okafor", 'Said "hello"', "First line\nSecond line"],
    ["Grace", "Windows line\r\nbreak", ""]
  ]);
  assert.equal(csv, [
    '"Name","Note","Comment"',
    '"Ada, Okafor","Said ""hello""","First line\nSecond line"',
    '"Grace","Windows line\r\nbreak",""'
  ].join("\n"));
});

test("CSV export preserves ordinary values and converts null cells to empty strings", () => {
  assert.equal(
    toCsv([["Date", "Amount"], ["2026-12-11", 250000], ["", null]]),
    '"Date","Amount"\n"2026-12-11","250000"\n"",""'
  );
});


test("explains a missing recipient trustline without exposing technical errors", async () => {
  const { getPaymentErrorInfo } = await import("../payroll.js");
  assert.deepEqual(
    getPaymentErrorInfo({ response: { data: { extras: { result_codes: { transaction: "tx_failed", operations: ["op_no_trust"] } } } } }),
    { code: "op_no_trust", message: "The employee's wallet has not added a trustline for this asset. Add the asset trustline on Stellar Testnet, then retry." }
  );
});

test("explains insufficient balance and missing Testnet destination", async () => {
  const { getPaymentErrorInfo } = await import("../payroll.js");
  assert.match(getPaymentErrorInfo({ message: "tx_insufficient_balance" }).message, /does not have enough funds/);
  assert.match(getPaymentErrorInfo({ message: "op_no_destination" }).message, /account does not exist yet/);
});

test("recognizes wallet rejection, unavailable wallet and network failures", async () => {
  const { getPaymentErrorInfo } = await import("../payroll.js");
  assert.equal(getPaymentErrorInfo(new Error("User declined access")).code, "user_rejected");
  assert.match(getPaymentErrorInfo(new Error("Freighter is not installed")).message, /Install or unlock/);
  assert.match(getPaymentErrorInfo(new Error("Failed to fetch Horizon")).message, /internet connection/);
});

test("uses a safe generic message for unknown payment errors", async () => {
  const { getPaymentErrorInfo } = await import("../payroll.js");
  const result = getPaymentErrorInfo(new Error("sensitive internal detail"));
  assert.match(result.message, /payment could not be submitted/);
  assert.doesNotMatch(result.message, /sensitive internal detail/);
});


test("distinguishes an empty employee directory from a search with no matches", async () => {
  const { getEmployeeSearchState } = await import("../payroll.js");
  assert.equal(getEmployeeSearchState(0, 0, ""), "empty");
  assert.equal(getEmployeeSearchState(0, 0, "Ada"), "empty");
  assert.equal(getEmployeeSearchState(4, 0, "missing"), "no-results");
  assert.equal(getEmployeeSearchState(4, 4, ""), "results");
  assert.equal(getEmployeeSearchState(4, 2, "ada"), "results");
});


test("creates one pending payment per active payroll employee using the batch conversion rate", async () => {
  const { createPendingPayments } = await import("../payroll.js");
  const batch = { id:"batch-1", period:"2026-12", assetCode:"XLM", exchangeRate:1500, createdAt:"2026-12-11T10:00:00.000Z" };
  const employees = [
    { id:"employee-1", name:"Ada", salary:150000, active:true },
    { id:"employee-2", name:"Grace", salary:75000, active:true }
  ];
  const payments = createPendingPayments(employees, batch);
  assert.equal(payments.length, 2);
  assert.equal(payments[0].amount, "100.0000000");
  assert.equal(payments[1].amount, "50.0000000");
  assert.equal(payments[0].status, "PENDING");
  assert.equal(payments[0].assetCode, "XLM");
  assert.equal(payments[0].batchId, "batch-1");
  assert.equal(payments[1].employeeId, "employee-2");
});

test("rejects missing or invalid conversion rates when preparing payroll payments", async () => {
  const { createPendingPayments } = await import("../payroll.js");
  assert.throws(() => createPendingPayments([{id:"e1",name:"Ada",salary:100}], {id:"b1",assetCode:"XLM"}), /conversion rate/);
  assert.throws(() => createPendingPayments([{id:"e1",name:"Ada",salary:100}], {id:"b1",assetCode:"XLM",exchangeRate:0}), /conversion rate/);
});



test("trustline preflight accepts a matching asset code and issuer", async () => {
  const issuerA = "G" + "A".repeat(55);
  const issuerB = "G" + "B".repeat(55);
  const recipient = "G" + "C".repeat(55);
  const server = { loadAccount: async () => ({ balances: [
    { asset_code: "USDC", asset_issuer: issuerA },
    { asset_code: "EURC", asset_issuer: issuerB }
  ] }) };
  const result = await checkRecipientAssetTrustline(server, recipient, "USDC", issuerA);
  assert.deepEqual(result, { ok: true, skipped: false });
});

test("trustline preflight rejects a missing exact asset trustline", async () => {
  const issuerA = "G" + "A".repeat(55);
  const issuerB = "G" + "B".repeat(55);
  const recipient = "G" + "C".repeat(55);
  const server = { loadAccount: async () => ({ balances: [
    { asset_code: "USDC", asset_issuer: issuerB }
  ] }) };
  const result = await checkRecipientAssetTrustline(server, recipient, "USDC", issuerA);
  assert.deepEqual(result, { ok: false, reason: "recipient_trustline_missing" });
});

test("trustline preflight skips native XLM without making a Horizon request", async () => {
  const server = { loadAccount: async () => { throw new Error("Should not be called"); } };
  const result = await checkRecipientAssetTrustline(server, "G" + "C".repeat(55), "XLM", "");
  assert.deepEqual(result, { ok: true, skipped: true });
});

test("trustline preflight identifies a recipient account that does not exist", async () => {
  const server = { loadAccount: async () => { const error = new Error("Not Found"); error.response = { status: 404 }; throw error; } };
  const result = await checkRecipientAssetTrustline(server, "G" + "C".repeat(55), "USDC", "G" + "A".repeat(55));
  assert.deepEqual(result, { ok: false, reason: "recipient_account_missing" });
});

test("trustline preflight propagates Horizon/network errors", async () => {
  const server = { loadAccount: async () => { throw new Error("Failed to fetch"); } };
  await assert.rejects(
    checkRecipientAssetTrustline(server, "G" + "C".repeat(55), "USDC", "G" + "A".repeat(55)),
    /Failed to fetch/
  );
});

test("payment errors explain missing recipient account and trustline", async () => {
  const { getPaymentErrorInfo } = await import("../payroll.js");
  assert.match(getPaymentErrorInfo(Object.assign(new Error("missing"), { code: "recipient_account_missing" })).message, /does not exist yet/);
  assert.match(getPaymentErrorInfo(Object.assign(new Error("missing"), { code: "recipient_trustline_missing" })).message, /does not have a trustline/);
});


test("handles missing, null, string, zero and negative salaries", () => {
  assert.equal(calculatePayroll([
    {},
    { salary: null },
    { salary: "1250.50" },
    { salary: 0 },
    { salary: -500 },
    { salary: "not-a-number" }
  ]), 1250.5);
});

test("includes only active employees in a mixed active and inactive list", () => {
  assert.equal(calculatePayroll([
    { salary: 100, active: true },
    { salary: 200, active: false },
    { salary: 300 },
    { salary: 400, active: false }
  ]), 400);
});

test("handles decimal salary precision using an explicit tolerance", () => {
  const total = calculatePayroll([{ salary: 0.1 }, { salary: 0.2 }, { salary: 0.3 }]);
  assert.ok(Math.abs(total - 0.6) < Number.EPSILON * 4);
});

test("sums large salary totals without truncating valid numbers", () => {
  assert.equal(calculatePayroll([
    { salary: 100_000_000_000 },
    { salary: "250000000000" },
    { salary: 0.5 }
  ]), 350_000_000_000.5);
});

test("ignores malformed employee entries and non-finite salaries", () => {
  assert.equal(calculatePayroll([
    null,
    undefined,
    "not-an-employee",
    42,
    { salary: Infinity },
    { salary: -Infinity },
    { salary: NaN },
    { salary: 75 }
  ]), 75);
});

test("returns zero when the employee collection is missing or not an array", () => {
  assert.equal(calculatePayroll(undefined), 0);
  assert.equal(calculatePayroll(null), 0);
  assert.equal(calculatePayroll("employees"), 0);
  assert.equal(calculatePayroll({ length: 1 }), 0);
});
