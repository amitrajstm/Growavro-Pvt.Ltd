import assert from "node:assert/strict";

import {
  assertValidCspNonce,
  buildContentSecurityPolicy,
  buildSecurityHeaders,
} from "../../src/server/security/headers.ts";

const nonce = "abcDEF012+/=";

function scriptDirective(csp: string): string {
  const directive = csp
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("script-src "));
  assert.ok(directive, "Missing script-src directive.");
  return directive;
}

function directiveNames(csp: string): string[] {
  return csp
    .split(";")
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean);
}

function testCspScriptNonce(): void {
  const csp = buildContentSecurityPolicy({
    nonce,
    appUrl: new URL("https://example.com"),
    googleEnabled: false,
    linkedinEnabled: false,
    razorpayEnabled: false,
  });
  const scriptSrc = scriptDirective(csp);
  assert.match(scriptSrc, /script-src 'self'/);
  assert.ok(scriptSrc.includes(`'nonce-${nonce}'`));
  assert.equal(scriptSrc.includes("'unsafe-inline'"), false);
  assert.equal(scriptSrc.includes("'nonce-'"), false);
}

function testMalformedNonceRejected(): void {
  assert.throws(() => assertValidCspNonce(""), /non-empty base64/);
  assert.throws(
    () =>
      buildContentSecurityPolicy({
        nonce: "abc' http://evil.example",
        appUrl: new URL("https://example.com"),
        googleEnabled: false,
        linkedinEnabled: false,
        razorpayEnabled: false,
      }),
    /non-empty base64/,
  );
}

function testHstsByEnvironment(): void {
  const httpsHeaders = buildSecurityHeaders({
    nonce,
    appUrl: new URL("https://example.com"),
    googleEnabled: false,
    linkedinEnabled: false,
    razorpayEnabled: false,
    isProduction: true,
  });
  assert.equal(
    httpsHeaders.get("Strict-Transport-Security"),
    "max-age=31536000; includeSubDomains; preload",
  );

  const localHeaders = buildSecurityHeaders({
    nonce,
    appUrl: new URL("http://localhost:3000"),
    googleEnabled: false,
    linkedinEnabled: false,
    razorpayEnabled: false,
    isProduction: true,
  });
  assert.equal(localHeaders.has("Strict-Transport-Security"), false);
}

function testProviderSources(): void {
  const disabled = buildContentSecurityPolicy({
    nonce,
    appUrl: new URL("https://example.com"),
    googleEnabled: false,
    linkedinEnabled: false,
    razorpayEnabled: false,
  });
  assert.equal(disabled.includes("https://accounts.google.com"), false);
  assert.equal(disabled.includes("https://www.linkedin.com"), false);
  assert.equal(disabled.includes("https://checkout.razorpay.com"), false);
  assert.equal(disabled.includes("https://api.razorpay.com"), false);

  const enabled = buildContentSecurityPolicy({
    nonce,
    appUrl: new URL("https://example.com"),
    googleEnabled: true,
    linkedinEnabled: true,
    razorpayEnabled: true,
  });
  assert.ok(enabled.includes("https://accounts.google.com"));
  assert.ok(enabled.includes("https://www.linkedin.com"));
  assert.ok(enabled.includes("https://checkout.razorpay.com"));
  assert.ok(enabled.includes("https://api.razorpay.com"));
}

function testNoDuplicateDirectives(): void {
  const csp = buildContentSecurityPolicy({
    nonce,
    appUrl: new URL("https://example.com"),
    googleEnabled: true,
    linkedinEnabled: true,
    razorpayEnabled: true,
  });
  const names = directiveNames(csp);
  assert.equal(new Set(names).size, names.length);
}

testCspScriptNonce();
testMalformedNonceRejected();
testHstsByEnvironment();
testProviderSources();
testNoDuplicateDirectives();

console.log("csp security header tests passed");
