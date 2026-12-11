import test from "node:test";
import assert from "node:assert/strict";
import { validateEmployee } from "../employee-validation.js";

const validEmployee = {
  name: "Ada Okafor",
  email: "ada@example.com",
  role: "Product Designer",
  salary: 250000
};

test("accepts a valid employee record", () => {
  assert.deepEqual(validateEmployee(validEmployee), {});
});

test("requires a name, email, role and positive salary", () => {
  const errors = validateEmployee({name:" ",email:"",role:"",salary:0});
  assert.ok(errors.name);
  assert.ok(errors.email);
  assert.ok(errors.role);
  assert.ok(errors.salary);
});

test("rejects malformed email addresses", () => {
  assert.match(validateEmployee({...validEmployee,email:"ada.example.com"}).email, /valid email/);
});

test("rejects non-finite, negative and excessive salaries", () => {
  for (const salary of [NaN, Infinity, -1, 100000000001]) {
    assert.ok(validateEmployee({...validEmployee,salary}).salary);
  }
});

test("enforces name and role length limits", () => {
  const errors = validateEmployee({...validEmployee,name:"a".repeat(81),role:"b".repeat(81)});
  assert.match(errors.name, /80 characters/);
  assert.match(errors.role, /80 characters/);
});
