package dev.nexora.bot.protocol

import org.junit.Assert.assertEquals
import org.junit.Test

class BotControlInputTest {
    @Test
    fun clampsMovementAndCameraInput() {
        val input = BotControlInput(
            forward = 4f,
            strafe = -3f,
            lookYaw = 90f,
            lookPitch = -90f
        ).normalized()

        assertEquals(1f, input.forward)
        assertEquals(-1f, input.strafe)
        assertEquals(45f, input.lookYaw)
        assertEquals(-45f, input.lookPitch)
    }

    @Test
    fun replacesNonFiniteInputWithNeutralValue() {
        val input = BotControlInput(
            forward = Float.NaN,
            strafe = Float.POSITIVE_INFINITY,
            lookYaw = Float.NEGATIVE_INFINITY,
            lookPitch = Float.NaN
        ).normalized()

        assertEquals(0f, input.forward)
        assertEquals(0f, input.strafe)
        assertEquals(0f, input.lookYaw)
        assertEquals(0f, input.lookPitch)
    }

    @Test
    fun preservesButtonState() {
        val input = BotControlInput(jump = true, sneak = true, sprint = false).normalized()

        assertEquals(true, input.jump)
        assertEquals(true, input.sneak)
        assertEquals(false, input.sprint)
    }
}
