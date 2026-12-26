# Running NEXORA BOT engine

NEXORA BOT supports Minecraft Java Edition only. The Android app is the operator console; the Node.js engine currently runs as a separate process.

## Local development on one Android device

1. Install Termux from its official F-Droid or GitHub distribution.
2. Install a compatible Node.js runtime in Termux.
3. Clone this repository and enter `bot-engine/`.
4. Run `npm install`.
5. Start with `NEXORA_HOST=127.0.0.1 npm start`.
6. Copy the generated pairing token from the Termux terminal into the app.
7. Use `ws://127.0.0.1:8765` as the engine URL.

The engine prints a fresh pairing token at startup when none is configured. Keep it private. Do not share it in screenshots or chats.

## Connect to a Java server

In the Android app, enter:
- The bot engine WebSocket URL.
- The pairing token printed by the engine.
- The Minecraft Java server address and port (normally 25565).
- The Microsoft account profile name used for the bot.
- An optional Minecraft Java version, if the server requires an explicit version.

The bot runtime uses Mineflayer. Online-mode authentication must follow the supported Microsoft account flow. Keep any account sign-in and device codes private.

## Current limitations

- The Android app does not yet start or supervise the Node.js engine itself.
- Java Edition has the current connection path, manual controls, camera look, chat, player-state and inventory events, basic pathfinder tasks, and an authenticated 3D world viewer.
- The 3D viewer reconstructs the world from bot world data; it is not a real pixel video feed.
- Version compatibility and real-server behavior still require end-to-end testing.
- LAN access from another device requires a TLS certificate and key configured on the engine. Do not expose a plain WebSocket listener to an untrusted network.
- Use only accounts and servers you are authorized to access. Authentication must follow the official Microsoft/Xbox/Minecraft flow.
