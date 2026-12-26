import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { JavaAdapter } from "../src/adapters/java.js";
import { BedrockAdapter } from "../src/adapters/bedrock.js";

test("Java adapter can be constructed without connecting", () => {
  const adapter = new JavaAdapter(() => {}, {});
  assert.equal(adapter.connected, false);
  assert.equal(adapter.bot, null);
});

test("Bedrock adapter normalizes player movement, health and inventory", async () => {
  const client = new EventEmitter();
  let closeCalled = false;
  client.close = () => {
    closeCalled = true;
    client.emit("close");
  };

  const events = [];
  let clientOptions;
  const adapter = new BedrockAdapter(
    (type, payload) => events.push({ type, payload }),
    options => {
      clientOptions = options;
      return client;
    }
  );

  await adapter.connect({
    edition: "bedrock",
    host: "127.0.0.1",
    port: 19132,
    username: "test-profile"
  });

  assert.equal(clientOptions.offline, false);
  assert.equal(typeof clientOptions.onMsaCode, "function");

  client.emit("start_game", {
    runtime_entity_id: 55n,
    player_position: { x: 1, y: 64, z: 2 },
    rotation: { x: 5, y: 90 },
    dimension: "overworld"
  });
  client.emit("spawn");
  client.emit("move_player", {
    runtime_id: 55n,
    position: { x: 4, y: 65, z: 6 },
    yaw: 120,
    pitch: 10
  });
  client.emit("set_health", { health: 18 });
  client.emit("inventory_content", {
    window_id: 0,
    input: [{ name: "minecraft:stone", count: 32 }]
  });

  const states = events.filter(event => event.type === "player_state");
  assert.equal(states.at(-1).payload.x, 4);
  assert.equal(states.at(-1).payload.y, 65);
  assert.equal(states.at(-1).payload.z, 6);
  assert.equal(states.at(-1).payload.health, 18);

  const inventory = events.find(event => event.type === "inventory");
  assert.equal(inventory.payload.items[0].name, "minecraft:stone");
  assert.equal(inventory.payload.items[0].count, 32);

  adapter.disconnect();
  assert.equal(closeCalled, true);
});

test("Bedrock adapter ignores movement updates for other entities", async () => {
  const client = new EventEmitter();
  client.close = () => client.emit("close");
  const events = [];
  const adapter = new BedrockAdapter(
    (type, payload) => events.push({ type, payload }),
    () => client
  );

  await adapter.connect({
    edition: "bedrock",
    host: "127.0.0.1",
    port: 19132,
    username: "test-profile"
  });

  client.emit("start_game", {
    runtime_entity_id: 55n,
    player_position: { x: 1, y: 64, z: 2 },
    rotation: { x: 0, y: 0 },
    dimension: "overworld"
  });
  client.emit("move_player", {
    runtime_id: 99n,
    position: { x: 100, y: 70, z: 100 },
    yaw: 90,
    pitch: 0
  });

  const states = events.filter(event => event.type === "player_state");
  assert.equal(states.at(-1).payload.x, 1);
  assert.equal(states.at(-1).payload.z, 2);
  adapter.disconnect();
});


test("Bedrock adapter sends chat through the protocol client", async () => {
  const client = new EventEmitter();
  const queued = [];
  client.username = "test";
  client.queue = (name, packet) => queued.push({ name, packet });
  client.close = () => client.emit("close");
  const adapter = new BedrockAdapter(() => {}, () => client);
  await adapter.connect({ host: "127.0.0.1", port: 19132, username: "test" });
  client.emit("spawn");
  adapter.sendChat("hello world");
  assert.equal(queued.length, 1);
  assert.equal(queued[0].name, "text");
  assert.equal(queued[0].packet.message, "hello world");
  assert.equal(queued[0].packet.type, "chat");
  assert.equal(queued[0].packet.category, "authored");
  assert.equal(queued[0].packet.chat, "chat");
  assert.equal(queued[0].packet.whisper, "whisper");
  assert.equal(queued[0].packet.announcement, "announcement");
  assert.equal(queued[0].packet.has_filtered_message, false);
  adapter.disconnect();
});
