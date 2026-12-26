# NEXORA BOT roadmap

Work is focused exclusively on Minecraft Java Edition and is organized into two passes: a functional foundation, then hardening and full integration.

## Pass 1 — functional foundation

1. Android app shell, navigation and settings.
2. Bot runtime protocol contract and local pairing.
3. Java Edition adapter spike and version compatibility checks.
4. Manual control command path and acknowledgement.
6. Normalized player state: position, health, food, inventory and chat.
7. Chunk/block/entity event pipeline.
8. Java Edition authenticated 3D viewer and world-data pipeline.
9. Basic autonomous tasks: follow, stop, move to coordinates and collect a configured block where supported.
10. End-to-end local-network tests and diagnostics.

## Pass 2 — release quality

1. Stable Android lifecycle and reconnect behavior.
2. Secure pairing, session expiry and input validation.
3. Version matrix and adapter regression tests.
4. Navigation obstacle handling and task cancellation.
5. Smooth camera controls and efficient chunk rendering.
6. Inventory interactions and chat UX.
7. Performance, memory and battery profiling on a real Android device.
8. Device/server compatibility tests across supported Java Edition versions.
9. Accessibility, localization and error reporting.
10. Release signing, documentation and a verified 1.0.0 release.

## Current implementation notes

- Java Edition has manual controls, basic pathfinder tasks, inventory/state events, and an authenticated 3D world viewer.
- The Android control panel and runtime now target Java Edition only. Bedrock support has been removed from the active scope.

## Acceptance gates

A feature is not complete because a screen or button exists. It must be connected to a real bot runtime and tested against a compatible Minecraft server. A release requires successful end-to-end tests against supported Java Edition servers and a real Android device test.
