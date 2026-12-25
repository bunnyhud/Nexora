# NEXORA Client — Horizon

An early WebAssembly client-side HUD mod for Horizon Android 0.7.8, targeting the Horizon Rust game runtime.

## Implemented foundation

- NEXORA branded HUD panel.
- Live FPS counter.
- Registered settings for HUD visibility, brand visibility, FPS visibility, and HUD corner.
- Four configurable screen corners.
- In-game menu opened with Right Shift, with touch-friendly buttons.
- Visual, HUD, Render, and Settings navigation pages.
- Session-level brand/FPS toggles and a lightweight glass-style highlight (not a true blur).
- Live filtering of an eight-entry visual-module catalogue using the search field (catalogue entries are currently informational; only implemented HUD controls affect gameplay UI).
- Session-only Local / Multiplayer profile selector with profile labels in Settings. The selector is currently organizational UI; it does not yet change module availability or persist across restarts.
- In-menu HUD corner cycling across all four screen corners, persisted through Horizon's registered mod settings.
- Local / Multiplayer profile choice persisted through Horizon's registered mod settings. The profile currently stores the selection and labels the intended mode; per-profile module sets are not implemented yet.
- WebAssembly packaging through the official Horizon mod build tool.

## Planned work

1. Expand the searchable module catalogue and connect additional entries to real runtime implementations.
2. Add working visual modules and HUD customization, including movable HUD elements where the API permits.
3. Connect the Local / Multiplayer profile selector to per-profile module availability and configuration. Multiplayer mode is intended for compatible visual, HUD, accessibility, and cosmetic features.
4. Add safe local training tools for singleplayer (for example, target-selection practice against mobs or training dummies). No automated attacks against other players or anti-cheat bypass.
5. Implement persistent configuration import/export if supported by the Horizon API.
6. Verify compatibility against the exact Horizon 0.7.8 and Minecraft 26.3 runtime, then test on-device.

## Build

Install Rust and the Horizon mod tool, then run:

```sh
cargo install --locked --git https://github.com/horizon-rust/horizon cargo-horizon-mod
cd horizon-client
cargo horizon-mod build --wasm
```

The package is written to `target/horizon-mod/nexora_client.hmod`.

## Install

Import the generated `.hmod` through Horizon's Mods screen. The mod loads at game startup. Registered settings are available through the game's Mods options page.

## Current limitations

This is a prototype, not a finished client. The menu pages are still mostly scaffolding; module search is not yet a real filter, HUD dragging and exportable CFG profiles are not implemented, and runtime testing on a device is still required. A successful CI build verifies packaging/compilation only; it does not prove in-game behavior.
