import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { timingSafeEqual } from "node:crypto";
import express from "express";
import compression from "compression";
import { Server as SocketServer } from "socket.io";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const viewerRoot = join(dirname(fileURLToPath(import.meta.url)), "../node_modules/prismarine-viewer");
const publicRoot = join(viewerRoot, "public");
const { WorldView } = require("prismarine-viewer/viewer/lib/worldView");

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function readCookie(header, name) {
  const entry = String(header ?? "")
    .split(";")
    .map(value => value.trim())
    .find(value => value.startsWith(name + "="));
  if (!entry) return "";
  try {
    return decodeURIComponent(entry.slice(name.length + 1));
  } catch {
    return "";
  }
}

export function createViewerServer(bot, {
  host = "127.0.0.1",
  port = 3007,
  token,
  publicHost = host,
  certFile,
  keyFile,
  viewDistance = 6,
  onError = () => {}
}) {
  if (!token || token.length < 24) {
    throw new Error("Viewer token must contain at least 24 characters");
  }

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("Viewer port is invalid");
  }

  if (host !== "127.0.0.1" && host !== "localhost" && (!certFile || !keyFile)) {
    throw new Error("Remote viewer access requires HTTPS");
  }

  if ((host === "0.0.0.0" || host === "::") && !publicHost) {
    throw new Error("Set NEXORA_PUBLIC_HOST to the reachable viewer host");
  }

  const app = express();
  app.disable("x-powered-by");
  app.use(compression());

  app.get("/auth", (request, response) => {
    const suppliedToken = String(request.query.token ?? "");
    if (!safeEqual(suppliedToken, token)) {
      response.sendStatus(401);
      return;
    }

    const secure = Boolean(certFile && keyFile);
    response.setHeader(
      "Set-Cookie",
      `nexora_viewer=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${secure ? "; Secure" : ""}`
    );
    response.redirect(302, "/");
  });

  app.use((request, response, next) => {
    const cookieToken = readCookie(request.headers.cookie, "nexora_viewer");
    if (!safeEqual(cookieToken, token)) {
      response.sendStatus(401);
      return;
    }
    next();
  });

  app.use(express.static(publicRoot, {
    index: "index.html",
    fallthrough: false,
    setHeaders(response) {
      response.setHeader("Cache-Control", "no-store");
      response.setHeader("X-Content-Type-Options", "nosniff");
    }
  }));

  const httpServer = certFile && keyFile
    ? createHttpsServer({
        cert: readFileSync(certFile),
        key: readFileSync(keyFile)
      }, app)
    : createHttpServer(app);

  const io = new SocketServer(httpServer, {
    maxHttpBufferSize: 64 * 1024,
    serveClient: true
  });

  io.use((socket, next) => {
    const cookieToken = readCookie(socket.handshake.headers.cookie, "nexora_viewer");
    if (!safeEqual(cookieToken, token)) {
      next(new Error("Viewer authentication required"));
      return;
    }
    next();
  });

  const sockets = new Set();

  io.on("connection", socket => {
    if (!bot.entity?.position) {
      socket.disconnect(true);
      return;
    }

    sockets.add(socket);
    socket.emit("version", bot.version);

    const worldView = new WorldView(bot.world, viewDistance, bot.entity.position, socket);
    worldView.init(bot.entity.position);

    const updatePosition = () => {
      if (!bot.entity?.position) return;
      socket.emit("position", {
        pos: bot.entity.position,
        yaw: bot.entity.yaw,
        pitch: bot.entity.pitch,
        addMesh: true
      });
      worldView.updatePosition(bot.entity.position);
    };

    bot.on("move", updatePosition);
    worldView.listenToBot(bot);
    updatePosition();

    socket.on("disconnect", () => {
      bot.removeListener("move", updatePosition);
      worldView.removeListenersFromBot(bot);
      sockets.delete(socket);
    });
  });

  let resolveReady;
  let rejectReady;
  const ready = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });

  httpServer.once("error", error => {
    onError(error);
    rejectReady(error);
  });
  httpServer.listen(port, host, resolveReady);

  const scheme = certFile && keyFile ? "https" : "http";
  const formattedHost = publicHost.includes(":") && !publicHost.startsWith("[")
    ? `[${publicHost}]`
    : publicHost;
  const url = `${scheme}://${formattedHost}:${port}/auth?token=${encodeURIComponent(token)}`;

  return {
    url,
    ready,
    close() {
      for (const socket of sockets) socket.disconnect(true);
      io.close();
    }
  };
}
