import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { JavaAdapter } from "../src/adapters/java.js";

test("Java adapter can be constructed without connecting", () => {
  const adapter = new JavaAdapter(() => {}, {});
  assert.equal(adapter.connected, false);
  assert.equal(adapter.bot, null);
});
