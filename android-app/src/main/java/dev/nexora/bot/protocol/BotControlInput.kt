package dev.nexora.bot.protocol

/**
 * One short-lived manual control update. The runtime must expire this state
 * when updates stop arriving; it must never treat a lost connection as
 * permission to keep moving.
 */
data class BotControlInput(
    val forward: Float = 0f,
    val strafe: Float = 0f,
    val lookYaw: Float = 0f,
    val lookPitch: Float = 0f,
    val jump: Boolean = false,
    val sneak: Boolean = false,
    val sprint: Boolean = false
) {
    fun normalized(): BotControlInput = copy(
        forward = forward.finiteClamped(-1f, 1f),
        strafe = strafe.finiteClamped(-1f, 1f),
        lookYaw = lookYaw.finiteClamped(-45f, 45f),
        lookPitch = lookPitch.finiteClamped(-45f, 45f)
    )

    private fun Float.finiteClamped(minimum: Float, maximum: Float): Float =
        if (isFinite()) coerceIn(minimum, maximum) else 0f
}

enum class BotTaskCommand {
    STOP,
    FOLLOW_PLAYER,
    MOVE_TO_COORDINATES,
    LOOK_AT_COORDINATES,
    COLLECT_CONFIGURED_BLOCK
}
