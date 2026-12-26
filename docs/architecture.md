# NEXORA BOT architecture

## Product shape

The Android app is the operator console. The bot runtime owns the Minecraft protocol connection and emits normalized state updates. The Android app embeds an authenticated WebView for the Java Edition 3D viewer. The bot runtime supplies the live world and entity updates to that viewer.

```text
Minecraft Java server  <->  Java protocol adapter  \
                                                  Bot runtime <-> Secure local WebSocket <-> Android app
Minecraft Bedrock server <-> Bedrock protocol adapter /
```

## Main modules

### Android app
- Connection manager and pairing.
- Manual controls: forward/back/left/right, jump, sneak, sprint, interact and camera look.
- Autonomous task editor and execution status.
- HUD: health, food, armor, selected slot, inventory, coordinates, dimension and chat.
- World-view renderer fed by normalized chunk, block, entity and player-state events.
- Local command history and connection diagnostics.

### Bot runtime
- One active protocol adapter per bot session.
- Adapter contract normalizes connection lifecycle, player state, inventory, chat, entities, chunks and block updates.
- Command queue with cancellation and explicit task state.
- Navigation and task planner isolated from protocol-specific packet handling.
- WebSocket API with pairing secret, session authorization, bounded message sizes and heartbeat.

### Protocol adapters
- Java Edition: evaluate Mineflayer and its ecosystem; verify supported Minecraft versions and authentication flow before selecting a pinned version.
- Bedrock Edition: evaluate bedrock-protocol and its ecosystem; verify version coverage and supported authentication before selecting a pinned version.
- Never assume the two editions share packet formats or authentication.

## Continuous bot viewpoint

The bot is not a normal graphical Minecraft client, so it does not automatically produce a pixel video feed. The planned view is a real-time 3D scene reconstructed from world/chunk/entity data received by the bot. It must clearly show unavailable or unloaded areas rather than inventing terrain. A later optional camera mode may use a real game client, if licensing and server rules permit it.

## Runtime placement

Initial development uses a separately started runtime on the same trusted LAN. This avoids pretending that a Node.js bot engine is already embedded in Android. A later on-device runtime can be evaluated against memory, battery, Android background-execution and ABI constraints. Remote hosting is not required for the initial design.

## Security and fair play

- Use legitimate Microsoft/Xbox/Minecraft authentication where required.
- Do not implement account theft, token extraction, cracked access, anti-cheat evasion, packet exploits or server-rule bypass.
- Pair devices explicitly and keep control endpoints LAN-only by default.
- Provide a visible stop/disconnect control and task cancellation.
