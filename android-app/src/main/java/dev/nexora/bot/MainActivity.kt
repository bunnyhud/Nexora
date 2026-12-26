package dev.nexora.bot

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.ArrayAdapter
import android.widget.TextView
import android.widget.EditText

class MainActivity : Activity() {
    private val backgroundColor = Color.rgb(13, 15, 18)
    private val panelColor = Color.rgb(27, 30, 35)
    private val accentColor = Color.rgb(198, 255, 61)
    private val mutedColor = Color.rgb(155, 163, 173)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = backgroundColor
        window.navigationBarColor = backgroundColor
        setContentView(buildScreen())
    }

    private fun buildScreen(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 20, 24, 20)
            setBackgroundColor(backgroundColor)
        }

        val header = TextView(this).apply {
            text = "NEXORA BOT"
            textSize = 26f
            setTextColor(accentColor)
            gravity = Gravity.CENTER_VERTICAL
        }
        root.addView(header, matchWidth(52))

        val subtitle = TextView(this).apply {
            text = "Minecraft control center  •  Java + Bedrock"
            textSize = 14f
            setTextColor(mutedColor)
        }
        root.addView(subtitle, matchWidth(32))

        val columns = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            weightSum = 10f
        }
        root.addView(columns, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ))

        val left = panel()
        val right = panel()
        columns.addView(left, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 4f).apply {
            marginEnd = 10
        })
        columns.addView(right, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 6f))

        left.addView(sectionTitle("ПОДКЛЮЧЕНИЕ"))
        val edition = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity,
                android.R.layout.simple_spinner_dropdown_item,
                listOf("Java Edition", "Bedrock Edition")
            )
        }
        left.addView(edition, matchWidth(48))

        val host = EditText(this).apply {
            hint = "IP-адрес сервера"
            singleLine = true
            setTextColor(Color.WHITE)
            setHintTextColor(mutedColor)
            setBackgroundColor(Color.rgb(38, 42, 48))
        }
        left.addView(host, matchWidth(52))

        val port = EditText(this).apply {
            hint = "Порт"
            singleLine = true
            inputType = 2
            setTextColor(Color.WHITE)
            setHintTextColor(mutedColor)
            setBackgroundColor(Color.rgb(38, 42, 48))
            setText("25565")
        }
        left.addView(port, matchWidth(52))

        left.addView(actionButton("Подключить").apply { isEnabled = false })
        left.addView(TextView(this).apply {
            text = "Подключение появится после готовности bot-engine. Пока приложение не отправляет сетевые запросы."
            textSize = 12f
            setTextColor(mutedColor)
            setPadding(0, 12, 0, 0)
        })

        right.addView(sectionTitle("ВИД ОТ ЛИЦА БОТА"))
        val viewport = TextView(this).apply {
            text = "МИР НЕ ПОДКЛЮЧЁН\n\nЗдесь будет непрерывный 3D-вид,\nвосстановленный по данным мира Minecraft."
            textSize = 17f
            gravity = Gravity.CENTER
            setTextColor(mutedColor)
            setBackgroundColor(Color.rgb(17, 20, 24))
        }
        right.addView(viewport, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ))

        val status = TextView(this).apply {
            text = "● BOT ENGINE: NOT CONNECTED     •     CONTROL: DISABLED"
            textSize = 12f
            setTextColor(mutedColor)
            setPadding(0, 12, 0, 0)
        }
        right.addView(status, matchWidth(36))

        return root
    }

    private fun panel() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(16, 14, 16, 14)
        setBackgroundColor(panelColor)
    }

    private fun sectionTitle(value: String) = TextView(this).apply {
        text = value
        textSize = 13f
        setTextColor(accentColor)
        setPadding(0, 0, 0, 12)
    }

    private fun actionButton(value: String) = Button(this).apply {
        text = value
        isAllCaps = false
        setTextColor(backgroundColor)
        setBackgroundColor(accentColor)
    }

    private fun matchWidth(height: Int) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT, height
    )
}
