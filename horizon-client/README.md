# NEXORA Client — Horizon

An initial WebAssembly client-side HUD mod for Horizon Android 0.7.8.

## Current features
- NEXORA branded HUD panel.
- Live FPS counter.
- Configurable HUD visibility.
- Four configurable screen corners.
- In-game menu opened with Right Shift (touch-friendly buttons included).
- Visual, HUD, Render, and Settings navigation pages.
- Session-level HUD label/FPS toggles and a lightweight glass-style panel highlight.
- Uses Horizon's supported mod API and WebAssembly runtime.

## Build
Install Rust and the Horizon mod tool, then run:

```sh
cargo install --locked --git https://github.com/horizon-rust/horizon cargo-horizon-mod
cd horizon-client
cargo horizon-mod build --wasm
```

The package is written to `target/horizon-mod/nexora_client.hmod`.

## Install
Import the generated `.hmod` through Horizon's Mods screen. The mod loads at game startup. Settings are available through the game's Mods options page.

This first build intentionally uses the WebAssembly route for Android. It does not contain native code. The in-game menu and HUD are an early foundation: FlostVisual feature parity, searchable modules, draggable HUD elements, and exportable CFG profiles are not implemented yet. Runtime testing on a device is still required.
