import { randomBytes } from "node:crypto";
import { createBotServer } from "./server.js";

if (!process.env.NEXORA_PAIR_TOKEN) {
  process.env.NEXORA_PAIR_TOKEN = randomBytes(24).toString("base64url");
  console.log("Generated one-time pairing token for this run:");
  console.log(process.env.NEXORA_PAIR_TOKEN);
}

const server = createBotServer();
console.log("NEXORA BOT engine listening on the configured local interface.");

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close();
    process.exit(0);
  });
}
