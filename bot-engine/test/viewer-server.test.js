import test from "node:test";
import assert from "node:assert/strict";
import { createViewerServer } from "../src/viewer-server.js";

test("viewer rejects missing or short authentication tokens", () => {
  assert.throws(
    () => createViewerServer({}, { token: "short" }),
    /at least 24 characters/
  );
  assert.throws(
    () => createViewerServer({}, { token: "" }),
    /at least 24 characters/
  );
});

test("viewer rejects invalid ports before opening a listener", () => {
  assert.throws(
    () => createViewerServer({}, { token: "a".repeat(32), port: 65_536 }),
    /port is invalid/
  );
  assert.throws(
    () => createViewerServer({}, { token: "a".repeat(32), port: -1 }),
    /port is invalid/
  );
});

test("viewer requires TLS credentials for remote bind addresses", () => {
  assert.throws(
    () => createViewerServer({}, {
      host: "0.0.0.0",
      token: "a".repeat(32)
    }),
    /requires HTTPS/
  );
});

test("viewer requires a reachable public host for wildcard binds", () => {
  assert.throws(
    () => createViewerServer({}, {
      host: "0.0.0.0",
      token: "a".repeat(32),
      certFile: "/missing/cert.pem",
      keyFile: "/missing/key.pem",
      publicHost: ""
    }),
    /NEXORA_PUBLIC_HOST/
  );
});
