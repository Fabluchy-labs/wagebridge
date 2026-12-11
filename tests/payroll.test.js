import test from "node:test";
import assert from "node:assert/strict";
import { calculatePayroll } from "../payroll.js";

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
