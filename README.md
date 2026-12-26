# NEXORA BOT

NEXORA BOT is an Android companion for controlling Minecraft Java Edition and Bedrock Edition bots.

The product goal is a single mobile control center with:
- manual movement and camera controls;
- autonomous, user-configured tasks;
- a continuous first-person world view reconstructed from bot world data;
- inventory, health, position, chat and connection status;
- separate protocol adapters for Java and Bedrock.

## Development status

The repository now contains an early Android control app and Node.js bot runtime. Java Edition has a first Mineflayer connection path, manual movement, basic pathfinder tasks and an authenticated live 3D viewer. Bedrock has a separate authenticated protocol connection path, but manual control, state normalization and world rendering are still incomplete. The complete system has not yet been validated against a live server or physical Android device.

## Architecture

- `android-app/`: Android control application.
- `bot-engine/`: planned bot runtime and protocol adapters.
- `docs/`: architecture, safety boundaries and implementation milestones.

The Android app will communicate with the bot runtime through an authenticated local WebSocket connection. The first implementation target is a user-started bot runtime on the same local network; embedding the runtime directly on Android is a later engineering decision.

## Important boundaries

- Online-mode authentication must use supported account sign-in. No cracked/offline identity or authentication bypass.
- The bot only connects to servers the user is authorized to access and must respect server rules.
- The world view is planned as a live 3D reconstruction from block/entity/chunk data, not a fabricated screenshot stream.
- Never expose the bot control endpoint to the public internet without secure authentication and transport.

## Build

Open `android-app/` in Android Studio or build it with the Gradle wrapper once the wrapper is added.
