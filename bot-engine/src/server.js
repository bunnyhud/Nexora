import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { readFileSync } from "node:fs";
import { isIP } from "node:net";
import { WebSocketServer, WebSocket } from "ws";
import { JavaAdapter } from "./adapters/java.js";
import { BedrockAdapter } from "./adapters/bedrock.js";
import {
  MESSAGE_TYPES,
  parseMessage,
  validateCommand,
  validateConnect,
  validateControl,
  validateChat
} from "./protocol.js";

function isLoopback(host) {
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export function createBotServer({
  host = process.env.NEXORA_HOST ?? "127.0.0.1",
  port = Number(process.env.NEXORA_PORT ?? 8765),
  token = process.env.NEXORA_PAIR_TOKEN,
  certFile = process.env.NEXORA_TLS_CERT,
  keyFile = process.env.NEXORA_TLS_KEY
} = {}) {
  if (!token || token.length < 24) {
    throw new Error("Set NEXORA_PAIR_TOKEN to a random secret of at least 24 characters");
  }

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("NEXORA_PORT is invalid");
  }

  const loopback = isLoopback(host) || (isIP(host) === 4 && host.startsWith("127."));
  if (!loopback && (!certFile || !keyFile)) {
    throw new Error("Remote LAN access requires TLS certificate and key. The default listener is loopback-only.");
  }

  const httpServer = certFile && keyFile
    ? createHttpsServer({
        cert: readFileSync(certFile),
        key: readFileSync(keyFile)
      })
    : createHttpServer();

  const webSocketServer = new WebSocketServer({
    server: httpServer,
    maxPayload: 16_384
  });

  let pairedClient = null;
  let adapter = null;

  function send(client, type, payload = {}) {
    if (client?.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({ type, payload, timestamp: Date.now() }));
    }
  }

  function emit(type, payload) {
    send(pairedClient, type, payload);
  }

  function disconnectActive() {
    adapter?.disconnect();
    adapter = null;
  }

  webSocketServer.on("connection", client => {
    if (pairedClient && pairedClient.readyState === WebSocket.OPEN) {
      client.close(1008, "An operator is already paired");
      return;
    }

    client.on("message", async raw => {
      try {
        const message = parseMessage(raw.toString());

        if (!pairedClient) {
          if (message.type !== MESSAGE_TYPES.PAIR || message.token !== token) {
            client.close(1008, "Pairing required");
            return;
          }
          pairedClient = client;
          send(client, MESSAGE_TYPES.PAIRED, { ok: true });
          return;
        }

        if (client !== pairedClient) return;

        if (message.type === MESSAGE_TYPES.CONNECT) {
          const settings = validateConnect(message.payload);
          disconnectActive();
          adapter = settings.edition === "java"
            ? new JavaAdapter(emit, {
                host,
                port: Number(process.env.NEXORA_VIEWER_PORT ?? 3007),
                token,
                publicHost: process.env.NEXORA_PUBLIC_HOST ?? (host === "0.0.0.0" ? "" : host),
                certFile,
                keyFile
              })
            : new BedrockAdapter(emit);
          await adapter.connect(settings);
          return;
        }

        if (message.type === MESSAGE_TYPES.DISCONNECT) {
          disconnectActive();
          emit(MESSAGE_TYPES.CONNECTION_STATE, { state: "disconnected" });
          return;
        }

        if (message.type === MESSAGE_TYPES.CONTROL) {
          if (!adapter) throw new Error("Connect a bot first");
          adapter.setControls(validateControl(message.payload));
          return;
        }

        if (message.type === MESSAGE_TYPES.CHAT) {
          if (!adapter) throw new Error("Connect a bot first");
          adapter.sendChat(validateChat(message.payload).message);
          return;
        }

        if (message.type === MESSAGE_TYPES.COMMAND) {
          if (!adapter) throw new Error("Connect a bot first");
          await adapter.runCommand(validateCommand(message.payload));
          return;
        }

        if (message.type === MESSAGE_TYPES.CANCEL_TASK) {
          if (!adapter) throw new Error("Connect a bot first");
          await adapter.runCommand({ name: "stop" });
          return;
        }

        if (message.type === MESSAGE_TYPES.PING) {
          send(client, MESSAGE_TYPES.PONG, {});
          return;
        }

        throw new Error("Unknown message type");
      } catch (error) {
        send(client, MESSAGE_TYPES.ERROR, { message: error.message });
      }
    });

    client.on("close", () => {
      if (pairedClient === client) {
        disconnectActive();
        pairedClient = null;
      }
    });
  });

  httpServer.listen(port, host);

  return {
    close() {
      disconnectActive();
      webSocketServer.close();
      httpServer.close();
    }
  };
}
