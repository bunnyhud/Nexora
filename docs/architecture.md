# NEXORA BOT architecture

## Product scope

NEXORA BOT supports Minecraft Java Edition only. Bedrock Edition is not part of the product, Android interface, runtime, protocol contract or release plan.

The Android app is the operator console. The Node.js bot runtime owns the Minecraft Java protocol connection and emits normalized state updates. The Android app embeds an authenticated WebView for the Java Edition 3D viewer.

```text
Minecraft Java server <-> Mineflayer adapter <-> Bot runtime
                                                   |
                                      Authenticated WebSocket
                                                   |
                                              Android app
                                                   |
                                      Authenticated 3D viewer
```

## Main modules

### Android app
- Connection manager and pairing.
- Java Edition server address, port, account profile and optional game version.
- Manual controls: forward/back/left/right, jump, sneak, sprint and camera look.
- Autonomous task controls: follow player, move to coordinates and stop.
- HUD: health, food, inventory, coordinates, dimension, chat and connection status.
- Embedded live 3D world viewer.
- Connection diagnostics and explicit disconnect control.

### Bot runtime
- One active Java Edition bot session.
- Mineflayer adapter for connection lifecycle, player state, inventory and chat.
- Pathfinder integration for supported autonomous movement tasks.
- Authenticated WebSocket API with pairing secret, bounded message sizes and heartbeat.
- Authenticated viewer server for real-time world rendering.
- Validation before replacing an existing active session.

### Java Edition adapter
- Uses Mineflayer and its ecosystem rather than hand-crafted protocol packets.
- Uses supported Microsoft account authentication where required.
- Normalizes player state and inventory for the Android client.
- Exposes manual movement, camera look, chat and supported pathfinder tasks.
- Must verify Minecraft-version compatibility before a version is considered supported.

## Continuous bot viewpoint

The bot is not a normal graphical Minecraft client, so it does not automatically produce a pixel video feed. The current viewer reconstructs a live 3D scene from world data received by the bot. It is not a literal camera video stream. Unloaded or unavailable world areas must not be presented as known terrain.

## Runtime placement

The initial runtime is a separately started Node.js process, including local development in Termux. The Android app currently acts as its operator console and does not yet supervise or launch the runtime itself. On-device process lifecycle, memory, battery and Android background-execution behavior require separate engineering and device testing.

## Security and fair play

- Use legitimate Microsoft/Xbox/Minecraft authentication where required.
- Do not implement account theft, token extraction, cracked access, anti-cheat evasion, packet exploits or server-rule bypass.
- Pair devices explicitly and keep control endpoints LAN-only by default.
- Remote access requires authenticated TLS.
- Provide a visible stop/disconnect control and task cancellation.
- Use only accounts and servers the operator is authorized to access.
