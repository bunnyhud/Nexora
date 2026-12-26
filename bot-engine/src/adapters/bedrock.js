import bedrock from "bedrock-protocol";

export class BedrockAdapter {
  constructor(emit) {
    this.emit = emit;
    this.client = null;
    this.connected = false;
  }

  async connect(settings) {
    if (this.client) {
      throw new Error("A bot session is already active");
    }

    const client = bedrock.createClient({
      host: settings.host,
      port: settings.port,
      username: settings.username,
      version: settings.version,
      offline: false,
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

    client.on("spawn", () => {
      this.connected = true;
      this.emit("connection_state", { state: "spawned", edition: "bedrock" });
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
      this.emit("connection_state", { state: "disconnected", edition: "bedrock" });
    });
  }

  setControls() {
    throw new Error("Bedrock movement controls are not implemented yet");
  }

  async runCommand() {
    throw new Error("Bedrock autonomous tasks are not implemented yet");
  }

  disconnect() {
    if (!this.client) return;
    this.client.close();
    this.client = null;
    this.connected = false;
  }
}
