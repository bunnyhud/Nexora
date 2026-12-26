export const MESSAGE_TYPES = Object.freeze({
  PAIR: "pair",
  PAIRED: "paired",
  CONNECT: "connect",
  DISCONNECT: "disconnect",
  CONTROL: "control",
  COMMAND: "command",
  CANCEL_TASK: "cancel_task",
  PING: "ping",
  PONG: "pong",
  CONNECTION_STATE: "connection_state",
  PLAYER_STATE: "player_state",
  CHAT: "chat",
  TASK_STATE: "task_state",
  ERROR: "error"
});

const EDITIONS = new Set(["java"]);
const CONTROL_KEYS = new Set([
  "forward",
  "back",
  "left",
  "right",
  "jump",
  "sneak",
  "sprint"
]);

const LOOK_KEYS = new Set(["lookYaw", "lookPitch"]);

export function parseMessage(raw) {
  if (typeof raw !== "string" || raw.length > 16_384) {
    throw new Error("Message is invalid or too large");
  }

  let message;
  try {
    message = JSON.parse(raw);
  } catch {
    throw new Error("Message must be valid JSON");
  }

  if (!message || typeof message !== "object" || Array.isArray(message)) {
    throw new Error("Message must be an object");
  }

  if (typeof message.type !== "string") {
    throw new Error("Message type is required");
  }

  return message;
}

export function validateConnect(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Connection settings are missing");
  }

  if (!EDITIONS.has(payload.edition)) {
    throw new Error("NEXORA BOT supports Minecraft Java Edition only");
  }

  if (typeof payload.host !== "string" || payload.host.length < 1 || payload.host.length > 253) {
    throw new Error("Server address is invalid");
  }

  const port = Number(payload.port);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("Server port is invalid");
  }

  if (typeof payload.username !== "string" || payload.username.trim().length < 1 || payload.username.length > 128) {
    throw new Error("Microsoft account profile name is required");
  }

  return {
    edition: payload.edition,
    host: payload.host.trim(),
    port,
    username: payload.username.trim(),
    version: typeof payload.version === "string" ? payload.version : undefined
  };
}

export function validateControl(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Control state is invalid");
  }

  const controls = {};
  for (const key of CONTROL_KEYS) {
    if (key in payload) {
      if (typeof payload[key] !== "boolean") {
        throw new Error(`Control '${key}' must be boolean`);
      }
      controls[key] = payload[key];
    }
  }

  for (const key of LOOK_KEYS) {
    if (key in payload) {
      const value = payload[key];
      if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 30) {
        throw new Error(`Control '${key}' must be a finite number between -30 and 30`);
      }
      controls[key] = value;
    }
  }

  return controls;
}

export function validateChat(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Chat payload is invalid");
  }

  if (typeof payload.message !== "string") {
    throw new Error("Chat message must be text");
  }

  const message = payload.message.trim();
  if (!message || message.length > 256) {
    throw new Error("Chat message must contain 1 to 256 characters");
  }

  return { message };
}

export function validateCommand(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Command is invalid");
  }

  if (payload.name === "stop") {
    return { name: "stop" };
  }

  if (payload.name === "follow_player") {
    if (typeof payload.player !== "string" || payload.player.length > 64) {
      throw new Error("Player name is invalid");
    }
    return { name: "follow_player", player: payload.player };
  }

  if (payload.name === "move_to") {
    const coordinates = [payload.x, payload.y, payload.z];
    if (!coordinates.every(value => typeof value === "number" && Number.isFinite(value)) || coordinates.some(value => Math.abs(value) > 30_000_000)) {
      throw new Error("Coordinates are invalid");
    }
    return { name: "move_to", x: coordinates[0], y: coordinates[1], z: coordinates[2] };
  }

  throw new Error("Unknown autonomous command");
}
