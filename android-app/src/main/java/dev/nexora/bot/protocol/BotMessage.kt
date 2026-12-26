package dev.nexora.bot.protocol

/**
 * Typed event names shared by the Android control app and the planned bot runtime.
 * Serialization and transport are intentionally added in a later milestone.
 */
enum class BotMessageType {
    PAIR,
    CONNECT,
    DISCONNECT,
    CONTROL,
    COMMAND,
    CANCEL_TASK,
    PING,
    PAIRED,
    CONNECTION_STATE,
    COMMAND_RESULT,
    TASK_STATE,
    PLAYER_STATE,
    INVENTORY,
    CHAT,
    CHUNK_DATA,
    BLOCK_UPDATE,
    ENTITY_UPDATE,
    ENTITY_REMOVE,
    PONG,
    ERROR
}

data class PlayerState(
    val x: Double,
    val y: Double,
    val z: Double,
    val yaw: Float,
    val pitch: Float,
    val health: Float?,
    val food: Int?,
    val dimension: String
)
