import test from "node:test";
import assert from "node:assert/strict";
import { toStroops7, sorobanPayrollConfig, simulateSorobanPayroll, authorizeAndSubmitSorobanPayroll } from "../soroban.js";

test("converts USDC decimal strings to exact 7-decimal token units", () => {
  assert.equal(toStroops7("1"), 10_000_000n);
  assert.equal(toStroops7("12.34"), 123_400_000n);
  assert.equal(toStroops7("0.0000001"), 1n);
  assert.equal(toStroops7("100.1234567"), 1_001_234_567n);
});

test("rejects zero, negative, malformed and over-precision token amounts", () => {
  for (const value of ["0", "0.0000000", "-1", "1.00000001", "1e3", "", "NaN"]) {
    assert.throws(() => toStroops7(value));
  }
});

test("pins frontend simulation to the deployed Testnet contract and trusted Circle USDC SAC", () => {
  assert.equal(sorobanPayrollConfig.contractId, "CDPGBDOQ23AC2AESKA2YY4DENB4LLFZ5AMZR4FK32LZ4DKTZZMF2BYMD");
  assert.equal(sorobanPayrollConfig.trustedTokenId, "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA");
  assert.equal(sorobanPayrollConfig.trustedTokenIssuer, "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
  assert.equal(sorobanPayrollConfig.networkPassphrase, "Test SDF Network ; September 2015");
});

test("exposes separate simulation and explicit authorization entry points", () => {
  assert.equal(typeof simulateSorobanPayroll, "function");
  assert.equal(typeof authorizeAndSubmitSorobanPayroll, "function");
});
