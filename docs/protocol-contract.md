# Bot runtime protocol contract (draft)

Transport: WebSocket over a trusted local network. Pairing and authenticated session setup are required before control messages are accepted.

Every message is JSON with:
- `type`: message kind;
- `requestId`: client-generated identifier for commands;
- `timestamp`: sender timestamp in milliseconds;
- `payload`: message-specific object.

## Client to runtime

- `pair`: one-time pairing proof.
- `connect`: edition, host, port, account-flow reference and requested Minecraft version.
- `disconnect`: stop the active game session.
- `control`: bounded movement/look/button state.
- `command`: allowlisted user-level action.
- `cancel_task`: cancel current autonomous task.
- `ping`: heartbeat.

## Runtime to client

- `paired`, `connection_state`, `command_result`, `task_state`.
- `player_state`: position, rotation, health, food, selected slot and dimension.
- `inventory`: normalized inventory slots.
- `chat`: server chat events.
- `chunk_data`, `block_update`, `entity_update`, `entity_remove`.
- `pong`, `error`.

## Initial control limits

Movement and look input must be clamped to documented ranges. Control state expires if heartbeats stop. Disconnect and stop commands take priority over queued movement. The server validates message sizes and rejects unknown message types.

This is a draft contract, not an implemented or deployed API.
