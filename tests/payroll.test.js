import test from "node:test";
import assert from "node:assert/strict";
import { calculatePayroll, toCsv } from "../payroll.js";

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


test("CSV export safely escapes commas, quotes and line breaks", () => {
  assert.equal(toCsv([["Name","Note"],["Ada, Okafor",'Said "hello"',"line 1\\nline 2"]]), '"Name","Note"\\n"Ada, Okafor","Said ""hello""","line 1\\nline 2"');
});

test("CSV export preserves ordinary values and empty cells", () => {
  assert.equal(toCsv([["Date","Amount"],["2026-12-11",250000],["",null]]), '"Date","Amount"\\n"2026-12-11","250000"\\n"",""');
});
