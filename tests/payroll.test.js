import test from "node:test";
import assert from "node:assert/strict";
import { calculatePayroll, createPaymentLock } from "../payroll.js";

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


test("payment lock blocks concurrent attempts and allows a deliberate retry", () => {
  const lock = createPaymentLock();
  assert.equal(lock.tryAcquire("batch-1:employee-1"), true);
  assert.equal(lock.tryAcquire("batch-1:employee-1"), false);
  lock.release("batch-1:employee-1");
  assert.equal(lock.tryAcquire("batch-1:employee-1"), true);
});

test("payment locks are independent for different employees", () => {
  const lock = createPaymentLock();
  assert.equal(lock.tryAcquire("batch-1:employee-1"), true);
  assert.equal(lock.tryAcquire("batch-1:employee-2"), true);
});

test("accepts only the expected Stellar Testnet network and passphrase", async () => {
  const { isStellarTestnet } = await import("../payroll.js");
  assert.equal(isStellarTestnet({network:"TESTNET",networkPassphrase:"Test SDF Network ; September 2015"},"Test SDF Network ; September 2015"), true);
});

test("rejects Mainnet, other networks and a mismatched passphrase", async () => {
  const { isStellarTestnet } = await import("../payroll.js");
  const expected = "Test SDF Network ; September 2015";
  assert.equal(isStellarTestnet({network:"PUBLIC",networkPassphrase:"Public Global Stellar Network ; September 2015"},expected), false);
  assert.equal(isStellarTestnet({network:"FUTURENET",networkPassphrase:"Test SDF Future Network ; October 2022"},expected), false);
  assert.equal(isStellarTestnet({network:"TESTNET",networkPassphrase:"wrong"},expected), false);
});

test("fails closed when wallet network details are missing or unavailable", async () => {
  const { isStellarTestnet } = await import("../payroll.js");
  const expected = "Test SDF Network ; September 2015";
  assert.equal(isStellarTestnet(undefined, expected), false);
  assert.equal(isStellarTestnet({error:{message:"Wallet unavailable"}}, expected), false);
  assert.equal(isStellarTestnet({network:"TESTNET"}, expected), false);
});
