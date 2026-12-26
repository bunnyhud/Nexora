package dev.nexora.bot

import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class BotConnection(
    private val onEvent: (String, JSONObject) -> Unit
) {
    private val client = OkHttpClient.Builder()
        .pingInterval(20, TimeUnit.SECONDS)
        .build()

    private var webSocket: WebSocket? = null
    private var pendingConnect: JSONObject? = null

    fun connect(
        engineUrl: String,
        pairingToken: String,
        minecraftSettings: JSONObject
    ) {
        if (webSocket != null) {
            onEvent("error", JSONObject().put("message", "Already connected to BOT ENGINE"))
            return
        }

        pendingConnect = minecraftSettings
        val request = Request.Builder().url(engineUrl.trim()).build()
        webSocket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(socket: WebSocket, response: Response) {
                socket.send(
                    JSONObject()
                        .put("type", "pair")
                        .put("token", pairingToken)
                        .toString()
                )
            }

            override fun onMessage(socket: WebSocket, text: String) {
                runCatching {
                    val message = JSONObject(text)
                    val type = message.optString("type", "unknown")
                    val payload = message.optJSONObject("payload") ?: JSONObject()
                    onEvent(type, payload)

                    if (type == "paired" && payload.optBoolean("ok")) {
                        pendingConnect?.let { settings ->
                            socket.send(
                                JSONObject()
                                    .put("type", "connect")
                                    .put("payload", settings)
                                    .toString()
                            )
                        }
                        pendingConnect = null
                    }
                }.onFailure { error ->
                    onEvent("error", JSONObject().put("message", error.message ?: "Invalid server response"))
                }
            }

            override fun onFailure(socket: WebSocket, error: Throwable, response: Response?) {
                webSocket = null
                pendingConnect = null
                onEvent("error", JSONObject().put("message", error.message ?: "Connection failed"))
            }

            override fun onClosed(socket: WebSocket, code: Int, reason: String) {
                webSocket = null
                pendingConnect = null
                onEvent("connection_state", JSONObject().put("state", "engine_disconnected"))
            }
        })
    }

    fun sendControl(controls: JSONObject) {
        send(JSONObject().put("type", "control").put("payload", controls))
    }

    fun sendChat(message: String) {
        send(JSONObject().put("type", "chat").put("payload", JSONObject().put("message", message)))
    }

    fun sendCommand(command: JSONObject) {
        send(JSONObject().put("type", "command").put("payload", command))
    }

    fun disconnectBot() {
        send(JSONObject().put("type", "disconnect"))
    }

    fun close() {
        webSocket?.close(1000, "Operator closed NEXORA BOT")
        webSocket = null
        pendingConnect = null
    }

    private fun send(message: JSONObject) {
        val socket = webSocket
        if (socket == null) {
            onEvent("error", JSONObject().put("message", "BOT ENGINE is not connected"))
            return
        }

        if (!socket.send(message.toString())) {
            onEvent("error", JSONObject().put("message", "Message could not be queued"))
        }
    }
}
