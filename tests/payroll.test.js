import test from "node:test";
import assert from "node:assert/strict";
import { calculatePayroll, validateEmployee } from "../payroll.js";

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
