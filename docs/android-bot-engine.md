# Running NEXORA BOT engine

The Android app is the operator console. The Node.js engine currently runs as a separate process.

## Local development on one Android device

1. Install Termux from its official F-Droid or GitHub distribution.
2. Install Node.js LTS in Termux.
3. Clone this repository and enter `bot-engine/`.
4. Run `npm install`.
5. Start with `NEXORA_HOST=127.0.0.1 npm start`.
6. Copy the generated pairing token from the Termux terminal into the app.
7. Use `ws://127.0.0.1:8765` as the engine URL.

The engine prints a fresh pairing token at startup when none is configured. Keep it private. Do not share it in screenshots or chats.

## Important limitations

- The Android app does not yet start or supervise the Node.js engine itself.
- The current Bedrock adapter can initiate the authenticated protocol connection and receive basic events, but manual movement, player-state normalization and autonomous navigation are not implemented for Bedrock.
- The Java adapter currently has the first manual movement and pathfinder commands.
- Java Edition now starts an authenticated Prismarine 3D viewer after spawn and sends its URL to the Android WebView. The viewer is protected by a short-lived HttpOnly cookie and uses HTTPS for remote binding. Bedrock world rendering is not implemented yet.
- LAN access from another device requires a TLS certificate and key configured on the engine. Do not expose a plain WebSocket listener to an untrusted network.
- Use only accounts and servers you are authorized to access. Authentication must follow the official Microsoft/Xbox/Minecraft flow.
