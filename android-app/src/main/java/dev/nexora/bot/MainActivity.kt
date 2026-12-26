package dev.nexora.bot

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

class MainActivity : Activity() {
    private val backgroundColor = Color.rgb(13, 15, 18)
    private val panelColor = Color.rgb(27, 30, 35)
    private val accentColor = Color.rgb(198, 255, 61)
    private val mutedColor = Color.rgb(155, 163, 173)

    private var botConnection: BotConnection? = null
    private lateinit var statusText: TextView
    private lateinit var playerStateText: TextView
    private lateinit var inventoryText: TextView
    private lateinit var worldView: WebView
    private lateinit var engineUrlInput: EditText
    private lateinit var pairingTokenInput: EditText
    private lateinit var serverHostInput: EditText
    private lateinit var serverPortInput: EditText
    private lateinit var usernameInput: EditText
    private lateinit var targetPlayerInput: EditText
    private lateinit var chatInput: EditText
    private lateinit var coordinateXInput: EditText
    private lateinit var coordinateYInput: EditText
    private lateinit var coordinateZInput: EditText
    private lateinit var versionInput: EditText
    private lateinit var editionSelector: Spinner

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = backgroundColor
        window.navigationBarColor = backgroundColor
        setContentView(buildScreen())
    }

    private fun buildScreen(): View {
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(20, 16, 20, 16)
            setBackgroundColor(backgroundColor)
        }

        content.addView(TextView(this).apply {
            text = "NEXORA BOT"
            textSize = 26f
            setTextColor(accentColor)
            gravity = Gravity.CENTER_VERTICAL
        }, matchWidth(48))

        content.addView(TextView(this).apply {
            text = "Minecraft control center  •  Java + Bedrock"
            textSize = 13f
            setTextColor(mutedColor)
        }, matchWidth(28))

        val columns = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        content.addView(columns, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ))

        val connectionPanel = panel()
        val controlPanel = panel()
        columns.addView(connectionPanel, LinearLayout.LayoutParams(0, -1, 4f).apply {
            marginEnd = 10
        })
        columns.addView(controlPanel, LinearLayout.LayoutParams(0, -1, 6f))

        connectionPanel.addView(sectionTitle("BOT ENGINE"))
        engineUrlInput = textInput("WebSocket URL (wss://...)").apply {
            setText("ws://127.0.0.1:8765")
        }.also {
            connectionPanel.addView(it, matchWidth(48))
        }
        pairingTokenInput = textInput("Pairing token").also {
            connectionPanel.addView(it, matchWidth(48))
        }

        connectionPanel.addView(sectionTitle("MINECRAFT SERVER"))
        editionSelector = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity,
                android.R.layout.simple_spinner_dropdown_item,
                listOf("Java Edition", "Bedrock Edition")
            )
        }
        connectionPanel.addView(editionSelector, matchWidth(44))
        editionSelector.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                if (::serverPortInput.isInitialized) {
                    serverPortInput.setText(if (position == 0) "25565" else "19132")
                }
            }

            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }

        serverHostInput = textInput("Server address").also {
            connectionPanel.addView(it, matchWidth(48))
        }
        serverPortInput = textInput("Port").apply {
            inputType = 2
            setText("25565")
        }.also {
            connectionPanel.addView(it, matchWidth(48))
        }
        usernameInput = textInput("Microsoft account email / profile").also {
            connectionPanel.addView(it, matchWidth(48))
        }
        targetPlayerInput = textInput("Игрок для Follow").also {
            connectionPanel.addView(it, matchWidth(48))
        }
        versionInput = textInput("Minecraft version (optional)").also {
            connectionPanel.addView(it, matchWidth(48))
        }

        connectionPanel.addView(actionButton("Подключить BOT ENGINE").apply {
            setOnClickListener { connectToEngine() }
        }, matchWidth(48))
        connectionPanel.addView(TextView(this).apply {
            text = "Bedrock: авторизация и базовое состояние. Ручное движение и 3D-камера Bedrock ещё разрабатываются."
            textSize = 11f
            setTextColor(mutedColor)
            setPadding(0, 8, 0, 8)
        }, matchWidth(48))
        connectionPanel.addView(actionButton("Отключить бота").apply {
            setOnClickListener {
                botConnection?.disconnectBot()
                updateStatus("Отправлена команда отключения")
            }
        }, matchWidth(44))

        controlPanel.addView(sectionTitle("ВИД ОТ ЛИЦА БОТА"))
        worldView = WebView(this).apply {
            setBackgroundColor(Color.rgb(17, 20, 24))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val scheme = request.url.scheme
                    val currentHost = android.net.Uri.parse(view.url).host
                    return (scheme != "http" && scheme != "https") || request.url.host != currentHost
                }
            }
            loadData(
                "<html><body style='background:#111418;color:#9ba3ad;font-family:sans-serif;display:grid;place-items:center;height:100vh;text-align:center'><div><h2>МИР НЕ ПОДКЛЮЧЁН</h2><p>Ожидание камеры бота...</p></div></body></html>",
                "text/html",
                "UTF-8"
            )
        }
        controlPanel.addView(worldView, LinearLayout.LayoutParams(-1, 0, 1f))

        controlPanel.addView(sectionTitle("РУЧНОЕ УПРАВЛЕНИЕ"))
        val movement = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
        }
        movement.addView(holdButton("▲", "forward"), matchWidth(48))
        val middleRow = LinearLayout(this).apply { gravity = Gravity.CENTER }
        middleRow.addView(holdButton("◀", "left"), LinearLayout.LayoutParams(72, 48))
        middleRow.addView(holdButton("▼", "back"), LinearLayout.LayoutParams(72, 48))
        middleRow.addView(holdButton("▶", "right"), LinearLayout.LayoutParams(72, 48))
        movement.addView(middleRow)
        val actionRow = LinearLayout(this).apply { gravity = Gravity.CENTER }
        actionRow.addView(holdButton("ПРЫЖОК", "jump"), LinearLayout.LayoutParams(110, 48))
        actionRow.addView(holdButton("БЕГ", "sprint"), LinearLayout.LayoutParams(90, 48))
        actionRow.addView(holdButton("КРАСТЬСЯ", "sneak"), LinearLayout.LayoutParams(110, 48))
        movement.addView(actionRow)
        controlPanel.addView(movement)

        val lookRow = LinearLayout(this).apply { gravity = Gravity.CENTER }
        lookRow.addView(actionButton("↶").apply {
            setOnClickListener { sendLook(-15f, 0f) }
        }, LinearLayout.LayoutParams(64, 44))
        lookRow.addView(actionButton("↑").apply {
            setOnClickListener { sendLook(0f, -15f) }
        }, LinearLayout.LayoutParams(64, 44))
        lookRow.addView(actionButton("↓").apply {
            setOnClickListener { sendLook(0f, 15f) }
        }, LinearLayout.LayoutParams(64, 44))
        lookRow.addView(actionButton("↷").apply {
            setOnClickListener { sendLook(15f, 0f) }
        }, LinearLayout.LayoutParams(64, 44))
        controlPanel.addView(lookRow)

        val coordinateRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        coordinateXInput = textInput("X").apply { inputType = 8194 }
        coordinateYInput = textInput("Y").apply { inputType = 8194 }
        coordinateZInput = textInput("Z").apply { inputType = 8194 }
        coordinateRow.addView(coordinateXInput, LinearLayout.LayoutParams(0, 46, 1f))
        coordinateRow.addView(coordinateYInput, LinearLayout.LayoutParams(0, 46, 1f))
        coordinateRow.addView(coordinateZInput, LinearLayout.LayoutParams(0, 46, 1f))
        controlPanel.addView(coordinateRow)

        controlPanel.addView(actionButton("Идти к координатам").apply {
            setOnClickListener {
                val x = coordinateXInput.text.toString().toDoubleOrNull()
                val y = coordinateYInput.text.toString().toDoubleOrNull()
                val z = coordinateZInput.text.toString().toDoubleOrNull()
                if (x == null || y == null || z == null) {
                    updateStatus("Введи корректные X, Y и Z")
                } else if (editionSelector.selectedItemPosition == 1) {
                    updateStatus("Автономное движение Bedrock пока разрабатывается")
                } else {
                    botConnection?.sendCommand(
                        JSONObject().put("name", "move_to").put("x", x).put("y", y).put("z", z)
                    )
                }
            }
        }, matchWidth(44))

        val taskRow = LinearLayout(this).apply { gravity = Gravity.CENTER }
        taskRow.addView(actionButton("Следовать").apply {
            setOnClickListener { sendCommand("follow_player", "player" to targetPlayerInput.text.toString()) }
        }, LinearLayout.LayoutParams(0, 48, 1f))
        taskRow.addView(actionButton("Стоп").apply {
            setOnClickListener { sendCommand("stop") }
        }, LinearLayout.LayoutParams(0, 48, 1f))
        controlPanel.addView(taskRow)

        val chatRow = LinearLayout(this).apply { gravity = Gravity.CENTER }
        chatInput = textInput("Сообщение в чат")
        chatRow.addView(chatInput, LinearLayout.LayoutParams(0, 46, 1f))
        chatRow.addView(actionButton("Отправить").apply {
            setOnClickListener {
                val message = chatInput.text.toString().trim()
                if (message.isNotEmpty()) {
                    if (botConnection == null) {
                        updateStatus("Сначала подключи BOT ENGINE")
                    } else {
                        botConnection?.sendChat(message)
                        chatInput.text.clear()
                    }
                }
            }
        }, LinearLayout.LayoutParams(112, 46))
        controlPanel.addView(chatRow)

        statusText = TextView(this).apply {
            text = "● BOT ENGINE: NOT CONNECTED"
            textSize = 12f
            setTextColor(mutedColor)
            setPadding(0, 10, 0, 0)
        }
        controlPanel.addView(statusText, matchWidth(30))

        playerStateText = TextView(this).apply {
            text = "Игрок: нет данных"
            textSize = 12f
            setTextColor(Color.WHITE)
            setPadding(0, 4, 0, 4)
        }
        controlPanel.addView(playerStateText, matchWidth(28))

        inventoryText = TextView(this).apply {
            text = "Инвентарь: нет данных"
            textSize = 11f
            setTextColor(mutedColor)
            maxLines = 2
        }
        controlPanel.addView(inventoryText, matchWidth(44))

        return ScrollView(this).apply {
            isFillViewport = true
            addView(content)
        }
    }

    private fun connectToEngine() {
        val engineUrl = engineUrlInput.text.toString().trim()
        val token = pairingTokenInput.text.toString().trim()
        val host = serverHostInput.text.toString().trim()
        val port = serverPortInput.text.toString().toIntOrNull()
        val username = usernameInput.text.toString().trim()

        if (!(engineUrl.startsWith("wss://") || engineUrl.startsWith("ws://")) ||
            token.length < 24 || host.isBlank() || port == null || port !in 1..65535 || username.isBlank()
        ) {
            updateStatus("Проверь URL, pairing token, адрес, порт и имя профиля")
            return
        }

        val edition = if (editionSelector.selectedItemPosition == 0) "java" else "bedrock"
        val settings = JSONObject()
            .put("edition", edition)
            .put("host", host)
            .put("port", port)
            .put("username", username)

        versionInput.text.toString().trim().takeIf { it.isNotEmpty() }?.let {
            settings.put("version", it)
        }

        botConnection?.close()
        botConnection = BotConnection { type, payload ->
            runOnUiThread {
                when (type) {
                    "player_state" -> {
                        playerStateText.text = String.format(
                            java.util.Locale.US,
                            "XYZ: %.1f / %.1f / %.1f  •  HP: %s  •  Food: %s  •  %s",
                            payload.optDouble("x"),
                            payload.optDouble("y"),
                            payload.optDouble("z"),
                            payload.opt("health").toString(),
                            payload.opt("food").toString(),
                            payload.optString("dimension", "unknown")
                        )
                    }
                    "chat" -> {
                        updateStatus(payload.optString("username", "server") + ": " + payload.optString("message"))
                    }
                    "inventory" -> {
                        val items = payload.optJSONArray("items")
                        val labels = mutableListOf<String>()
                        if (items != null) {
                            for (index in 0 until items.length()) {
                                val item = items.optJSONObject(index) ?: continue
                                val count = item.optInt("count")
                                if (count > 0) labels.add("${item.optString("name")} ×$count")
                            }
                        }
                        inventoryText.text = if (labels.isEmpty()) {
                            "Инвентарь: пуст или не получен"
                        } else {
                            "Инвентарь: " + labels.take(8).joinToString("  •  ")
                        }
                    }
                }
                if (type == "viewer_url") {
                    val viewerUrl = payload.optString("url")
                    if (viewerUrl.startsWith("http://127.0.0.1:") || viewerUrl.startsWith("https://")) {
                        worldView.loadUrl(viewerUrl)
                    } else {
                        updateStatus("Viewer URL rejected: secure/local address required")
                    }
                }
                val detail = if (type == "auth_code") {
                    "Code: ${payload.optString("userCode")} • ${payload.optString("verificationUri")}"
                } else {
                    payload.optString("state").ifBlank { payload.optString("message") }
                }
                updateStatus("$type${if (detail.isNotBlank()) ": $detail" else ""}")
            }
        }
        botConnection?.connect(engineUrl, token, settings)
        updateStatus("Подключение к BOT ENGINE...")
    }

    private fun sendLook(yaw: Float, pitch: Float) {
        if (editionSelector.selectedItemPosition == 1) {
            updateStatus("Поворот камеры Bedrock пока разрабатывается")
            return
        }
        botConnection?.sendControl(JSONObject().put("lookYaw", yaw).put("lookPitch", pitch))
    }

    private fun sendCommand(name: String, vararg values: Pair<String, String>) {
        if (editionSelector.selectedItemPosition == 1) {
            updateStatus("Автономные команды Bedrock пока разрабатываются")
            return
        }
        val command = JSONObject().put("name", name)
        values.forEach { (key, value) -> command.put(key, value) }
        botConnection?.sendCommand(command)
    }

    private fun sendManualControl(control: String, pressed: Boolean) {
        if (editionSelector.selectedItemPosition == 1) {
            updateStatus("Ручное управление Bedrock пока разрабатывается")
            return
        }
        botConnection?.sendControl(JSONObject().put(control, pressed))
    }

    private fun holdButton(label: String, control: String) = actionButton(label).apply {
        setOnTouchListener { view, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    sendManualControl(control, true)
                    view.isPressed = true
                    true
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    sendManualControl(control, false)
                    view.isPressed = false
                    true
                }
                else -> true
            }
        }
    }

    private fun updateStatus(value: String) {
        if (::statusText.isInitialized) statusText.text = "● $value"
    }

    private fun panel() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(14, 12, 14, 12)
        setBackgroundColor(panelColor)
    }

    private fun sectionTitle(value: String) = TextView(this).apply {
        text = value
        textSize = 12f
        setTextColor(accentColor)
        setPadding(0, 8, 0, 8)
    }

    private fun textInput(hintText: String) = EditText(this).apply {
        hint = hintText
        isSingleLine = true
        textSize = 13f
        setTextColor(Color.WHITE)
        setHintTextColor(mutedColor)
        setPadding(12, 0, 12, 0)
        setBackgroundColor(Color.rgb(38, 42, 48))
    }

    private fun actionButton(value: String) = Button(this).apply {
        text = value
        textSize = 12f
        isAllCaps = false
        setTextColor(backgroundColor)
        setBackgroundColor(accentColor)
    }

    private fun matchWidth(height: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT, height
    )

    override fun onDestroy() {
        botConnection?.close()
        botConnection = null
        if (::worldView.isInitialized) worldView.destroy()
        super.onDestroy()
    }
}
