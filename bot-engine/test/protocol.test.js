import test from "node:test";
import assert from "node:assert/strict";
import {
  parseMessage,
  validateCommand,
  validateConnect,
  validateControl,
  validateChat
} from "../src/protocol.js";

test("parses valid JSON messages", () => {
  assert.deepEqual(parseMessage('{"type":"ping"}'), { type: "ping" });
});

test("rejects oversized messages", () => {
  assert.throws(() => parseMessage("x".repeat(16_385)), /too large/);
});

test("validates Java Edition connection settings", () => {
  assert.deepEqual(validateConnect({
    edition: "java",
    host: "localhost",
    port: "25565",
    username: "test@example.com"
  }), {
    edition: "java",
    host: "localhost",
    port: 25565,
    username: "test@example.com",
    version: undefined
  });
});

test("rejects Bedrock, missing edition and invalid ports", () => {
  assert.throws(() => validateConnect({
    edition: "bedrock",
    host: "localhost",
    port: 25565,
    username: "test"
  }));
  assert.throws(() => validateConnect({
    host: "localhost",
    port: 25565,
    username: "test"
  }));
  assert.throws(() => validateConnect({
    edition: "java",
    host: "localhost",
    port: 70_000,
    username: "test"
  }));
});

test("accepts only bounded control states", () => {
  assert.deepEqual(validateControl({ forward: true, jump: false }), {
    forward: true,
    jump: false
  });
  assert.throws(() => validateControl({ forward: "yes" }));
});

test("validates only supported autonomous commands", () => {
  assert.deepEqual(validateCommand({ name: "follow_player", player: "Alex" }), {
    name: "follow_player",
    player: "Alex"
  });
  assert.throws(() => validateCommand({ name: "move_to", x: "NaN", y: 0, z: 0 }));
  assert.throws(() => validateCommand({ name: "unknown" }));
});

test("accepts bounded camera look deltas", () => {
  assert.deepEqual(validateControl({ lookYaw: 15, lookPitch: -12 }), {
    lookYaw: 15,
    lookPitch: -12
  });
  assert.throws(() => validateControl({ lookYaw: 31 }));
  assert.throws(() => validateControl({ lookPitch: "Infinity" }));
  assert.throws(() => validateControl({ lookYaw: "15" }));
  assert.throws(() => validateControl({ lookPitch: null }));
});

test("rejects non-numeric autonomous movement coordinates", () => {
  assert.throws(() => validateCommand({ name: "move_to", x: "12", y: 64, z: 8 }));
  assert.throws(() => validateCommand({ name: "move_to", x: null, y: 64, z: 8 }));
  assert.deepEqual(validateCommand({ name: "move_to", x: 12, y: 64, z: 8 }), {
    name: "move_to",
    x: 12,
    y: 64,
    z: 8
  });
});


test("validates bounded outbound chat messages", () => {
  assert.deepEqual(validateChat({ message: " hello " }), { message: "hello" });
  assert.throws(() => validateChat({ message: "" }));
  assert.throws(() => validateChat({ message: "x".repeat(257) }));
  assert.throws(() => validateChat({ message: 123 }));
});
