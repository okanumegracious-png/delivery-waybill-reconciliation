import test from "node:test";
import assert from "node:assert/strict";
import { clearLoginFailures, loginIsRateLimited, recordLoginFailure } from "../lib/login-rate-limit";

test("login throttles repeated failures for an email and IP", () => {
  const ip = "test-ip-security-suite";
  const email = "rate-limit-security-suite@example.invalid";
  clearLoginFailures(ip, email);
  assert.equal(loginIsRateLimited(ip, email), 0);
  for (let i = 0; i < 4; i++) {
    recordLoginFailure(ip, email);
    assert.equal(loginIsRateLimited(ip, email), 0);
  }
  recordLoginFailure(ip, email);
  assert.ok(loginIsRateLimited(ip, email) > 0);
  clearLoginFailures(ip, email);
  assert.equal(loginIsRateLimited(ip, email), 0);
});
