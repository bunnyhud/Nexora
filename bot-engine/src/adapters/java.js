import mineflayer from "mineflayer";
import minecraftData from "minecraft-data";
import pathfinderPackage from "mineflayer-pathfinder";

const { pathfinder, Movements, goals } = pathfinderPackage;
import { createViewerServer } from "../viewer-server.js";

export class JavaAdapter {
  constructor(emit, viewerOptions) {
    this.emit = emit;
    this.viewerOptions = viewerOptions;
    this.bot = null;
    this.connected = false;
    this.viewerServer = null;
  }

  async connect(settings) {
    if (this.bot) {
      throw new Error("A bot session is already active");
    }

    const bot = mineflayer.createBot({
      host: settings.host,
      port: settings.port,
      username: settings.username,
      auth: "microsoft",
      onMsaCode: data => this.emit("auth_code", {
        userCode: data.user_code,
        verificationUri: data.verification_uri,
        expiresIn: data.expires_in
      }),
      version: settings.version,
      profilesFolder: ".nexora-bot/profiles"
    });

    this.bot = bot;
    bot.loadPlugin(pathfinder);

    bot.on("login", () => {
      this.connected = true;
      this.emit("connection_state", { state: "authenticated", edition: "java" });
    });

    bot.once("spawn", () => {
      const data = minecraftData(bot.version);
      bot.pathfinder.setMovements(new Movements(bot, data));
      this.emit("connection_state", { state: "spawned", edition: "java", version: bot.version });
      this.publishPlayerState();
      this.publishInventory();
      bot.inventory.on("updateSlot", () => this.publishInventory());
      bot.inventory.on("updateWindow", () => this.publishInventory());
      bot.on("goal_reached", () => this.emit("task_state", { state: "completed" }));
      bot.on("path_reset", reason => this.emit("task_state", { state: "path_reset", reason: String(reason) }));
      try {
        this.viewerServer = createViewerServer(bot, {
          ...this.viewerOptions,
          onError: error => this.emit("error", { message: `3D viewer failed: ${error.message}` })
        });
        this.viewerServer.ready
          .then(() => this.emit("viewer_url", { url: this.viewerServer.url }))
          .catch(() => {});
      } catch (error) {
        this.emit("error", { message: `3D viewer could not start: ${error.message}` });
      }
    });

    bot.on("move", () => this.publishPlayerState());
    bot.on("health", () => this.publishPlayerState());
    bot.on("chat", (username, message) => {
      this.emit("chat", { username, message: String(message).slice(0, 2048) });
    });
    bot.on("kicked", reason => {
      this.emit("connection_state", { state: "kicked", reason: String(reason).slice(0, 1024) });
    });
    bot.on("error", error => {
      this.emit("error", { message: error.message });
    });
    bot.on("end", reason => {
      this.viewerServer?.close();
      this.viewerServer = null;
      this.connected = false;
      this.bot = null;
      this.emit("connection_state", { state: "disconnected", reason: String(reason ?? "") });
    });

    this.emit("connection_state", { state: "connecting", edition: "java" });
  }

  publishPlayerState() {
    const entity = this.bot?.entity;
    if (!entity) return;

    this.emit("player_state", {
      x: entity.position.x,
      y: entity.position.y,
      z: entity.position.z,
      yaw: entity.yaw,
      pitch: entity.pitch,
      health: this.bot.health,
      food: this.bot.food,
      dimension: this.bot.game?.dimension ?? "unknown"
    });
  }

  publishInventory() {
    if (!this.bot?.inventory) return;
    this.emit("inventory", {
      items: this.bot.inventory.items().map(item => ({
        slot: item.slot,
        name: item.name,
        count: item.count,
        displayName: item.displayName
      }))
    });
  }

  setControls(controls) {
    if (!this.bot || !this.connected) {
      throw new Error("Java bot is not in the world");
    }

    const aliases = {
      forward: "forward",
      back: "back",
      left: "left",
      right: "right",
      jump: "jump",
      sneak: "sneak",
      sprint: "sprint"
    };

    for (const [key, state] of Object.entries(controls)) {
      if (key === "lookYaw" || key === "lookPitch") continue;
      this.bot.setControlState(aliases[key], state);
    }

    if ("lookYaw" in controls || "lookPitch" in controls) {
      const yaw = this.bot.entity.yaw + (controls.lookYaw ?? 0) * Math.PI / 180;
      const pitch = this.bot.entity.pitch + (controls.lookPitch ?? 0) * Math.PI / 180;
      this.bot.look(yaw, pitch, true);
    }
  }

  sendChat(message) {
    if (!this.bot || !this.connected) {
      throw new Error("Java bot is not in the world");
    }
    this.bot.chat(message);
  }

  async runCommand(command) {
    if (!this.bot || !this.connected) {
      throw new Error("Java bot is not in the world");
    }

    if (command.name === "stop") {
      this.bot.clearControlStates();
      this.bot.pathfinder.setGoal(null);
      this.emit("task_state", { state: "stopped" });
      return;
    }

    if (command.name === "follow_player") {
      const target = this.bot.players[command.player]?.entity;
      if (!target) throw new Error("Target player is not visible");

      this.bot.pathfinder.setGoal(new goals.GoalFollow(target, 2), true);
      this.emit("task_state", { state: "following", player: command.player });
      return;
    }

    if (command.name === "move_to") {
      this.bot.pathfinder.setGoal(new goals.GoalNear(command.x, command.y, command.z, 1));
      this.emit("task_state", {
        state: "moving_to",
        x: command.x,
        y: command.y,
        z: command.z
      });
    }
  }

  disconnect() {
    if (!this.bot) return;
    this.bot.clearControlStates();
    this.bot.pathfinder?.setGoal(null);
    this.viewerServer?.close();
    this.viewerServer = null;
    this.bot.quit("NEXORA BOT disconnected");
    this.bot = null;
    this.connected = false;
  }
}
