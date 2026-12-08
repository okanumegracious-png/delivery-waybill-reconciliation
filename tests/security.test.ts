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

import { checkSignupRateLimit } from "../lib/signup-rate-limit";

test("signup rate limit allows five attempts then blocks until the window expires", () => {
  const ip = "signup-rate-limit-test-ip";
  const start = 1_800_000_000_000;
  for (let i = 0; i < 5; i++) assert.equal(checkSignupRateLimit(ip, start + i), 0);
  assert.ok(checkSignupRateLimit(ip, start + 6) > 0);
  assert.equal(checkSignupRateLimit(ip, start + 15 * 60 * 1000 + 1), 0);
});
