import bedrock from "bedrock-protocol";

export class BedrockAdapter {
  constructor(emit, createClient = bedrock.createClient) {
    this.emit = emit;
    this.createClient = createClient;
    this.client = null;
    this.connected = false;
    this.runtimeEntityId = null;
    this.playerState = null;
  }

  async connect(settings) {
    if (this.client) {
      throw new Error("A bot session is already active");
    }

    const client = this.createClient({
      host: settings.host,
      port: settings.port,
      username: settings.username,
      version: settings.version,
      offline: false,
      raknetBackend: "jsp-raknet",
      profilesFolder: ".nexora-bot/profiles",
      onMsaCode: data => this.emit("auth_code", {
        userCode: data.user_code,
        verificationUri: data.verification_uri,
        expiresIn: data.expires_in
      }),
      conLog: null
    });

    this.client = client;
    this.emit("connection_state", { state: "connecting", edition: "bedrock" });

    client.on("login", () => {
      this.emit("connection_state", { state: "authenticated", edition: "bedrock" });
    });

    client.on("start_game", packet => {
      this.runtimeEntityId = packet.runtime_entity_id ?? packet.entity_id ?? null;
      const position = packet.player_position ?? packet.position;
      if (!position) return;

      this.playerState = {
        x: Number(position.x ?? 0),
        y: Number(position.y ?? 0),
        z: Number(position.z ?? 0),
        yaw: Number(packet.rotation?.y ?? packet.yaw ?? 0),
        pitch: Number(packet.rotation?.x ?? packet.pitch ?? 0),
        health: null,
        food: null,
        dimension: String(packet.dimension ?? "unknown")
      };
      this.publishPlayerState();
    });

    client.on("spawn", () => {
      this.connected = true;
      this.emit("connection_state", { state: "spawned", edition: "bedrock" });
      this.publishPlayerState();
    });

    client.on("move_player", packet => {
      if (
        this.runtimeEntityId !== null &&
        String(packet.runtime_id) !== String(this.runtimeEntityId)
      ) return;

      const position = packet.position;
      if (!position || !this.playerState) return;

      this.playerState = {
        ...this.playerState,
        x: Number(position.x ?? this.playerState.x),
        y: Number(position.y ?? this.playerState.y),
        z: Number(position.z ?? this.playerState.z),
        yaw: Number(packet.yaw ?? this.playerState.yaw),
        pitch: Number(packet.pitch ?? this.playerState.pitch)
      };
      this.publishPlayerState();
    });

    client.on("set_health", packet => {
      if (!this.playerState) return;
      this.playerState.health = Number(packet.health);
      this.publishPlayerState();
    });

    client.on("inventory_content", packet => {
      const items = Array.isArray(packet.input) ? packet.input : packet.items;
      if (!Array.isArray(items)) return;

      this.emit("inventory", {
        windowId: packet.window_id,
        items: items.map((item, slot) => ({
          slot,
          name: String(item?.name ?? item?.network_id ?? "empty"),
          count: Number(item?.count ?? 0)
        }))
      });
    });

    client.on("text", packet => {
      this.emit("chat", {
        username: String(packet.source_name ?? "server").slice(0, 64),
        message: String(packet.message ?? "").slice(0, 2048)
      });
    });

    client.on("kick", reason => {
      this.emit("connection_state", { state: "kicked", reason: String(reason).slice(0, 1024) });
    });

    client.on("error", error => {
      this.emit("error", { message: error.message });
    });

    client.on("close", () => {
      this.connected = false;
      this.client = null;
      this.runtimeEntityId = null;
      this.playerState = null;
      this.emit("connection_state", { state: "disconnected", edition: "bedrock" });
    });
  }

  publishPlayerState() {
    if (!this.playerState) return;
    this.emit("player_state", { ...this.playerState });
  }

  sendChat(message) {
    if (!this.client || !this.connected) {
      throw new Error("Bedrock bot is not in the world");
    }

    const text = String(message).trim();
    if (!text || text.length > 256) {
      throw new Error("Chat message must contain 1 to 256 characters");
    }

    this.client.queue("text", {
      needs_translation: false,
      category: "authored",
      chat: "chat",
      whisper: "whisper",
      announcement: "announcement",
      type: "chat",
      source_name: this.client.username,
      message: text,
      xuid: "0",
      platform_chat_id: "",
      has_filtered_message: false,
      filtered_message: ""
    });
  }

  setControls() {
    throw new Error("Bedrock manual movement is not implemented yet");
  }

  async runCommand() {
    throw new Error("Bedrock autonomous tasks are not implemented yet");
  }

  disconnect() {
    if (!this.client) return;
    this.client.close();
    this.client = null;
    this.connected = false;
    this.runtimeEntityId = null;
    this.playerState = null;
  }
}
