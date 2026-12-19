package cz.radimixx.jirina

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject

/**
 * Tenký Android obal 3D hry. Samotná hra (three.js) běží ve WebView z assets/hra.
 * Kotlin se stará o: celoobrazovkový režim, ukládání (SharedPreferences), vibrace,
 * zálohu JSON přes systémový výběr souboru, schránku, tlačítko Zpět a pauzu při odchodu.
 */
class MainActivity : ComponentActivity() {

    private lateinit var web: WebView
    private lateinit var prefs: SharedPreferences
    private var cekajiciExport: String? = null

    private val exportLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        val json = cekajiciExport ?: return@registerForActivityResult
        cekajiciExport = null
        if (uri == null) return@registerForActivityResult
        val ok = runCatching {
            contentResolver.openOutputStream(uri, "wt")?.use { it.write(json.toByteArray(Charsets.UTF_8)) }
        }.isSuccess
        Toast.makeText(this, if (ok) "Záloha uložena." else "Zálohu se nepodařilo uložit.", Toast.LENGTH_SHORT).show()
    }

    private val importLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        val text = runCatching {
            contentResolver.openInputStream(uri)?.use { it.readBytes().toString(Charsets.UTF_8) }
        }.getOrNull()
        if (text == null) {
            Toast.makeText(this, "Soubor se nepodařilo přečíst.", Toast.LENGTH_SHORT).show()
        } else {
            web.evaluateJavascript("window.jirinaImport && window.jirinaImport(${JSONObject.quote(text)})", null)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = getSharedPreferences("vareni_u_jiriny", Context.MODE_PRIVATE)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= 28) {
            window.attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }

        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = true
            webViewClient = WebViewClient()
            webChromeClient = WebChromeClient() // kvůli confirm()/prompt() dialogům
            setBackgroundColor(0xFF120D0A.toInt())
            addJavascriptInterface(Most(), "Android")
            loadUrl("file:///android_asset/hra/index.html")
        }
        setContentView(web)
        celaObrazovka()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("window.jirinaZpet ? window.jirinaZpet() : false") { vysledek ->
                    if (vysledek != "true") finish()
                }
            }
        })
    }

    private fun celaObrazovka() {
        val c = WindowInsetsControllerCompat(window, window.decorView)
        c.hide(WindowInsetsCompat.Type.systemBars())
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) celaObrazovka()
    }

    override fun onPause() {
        web.evaluateJavascript("window.jirinaPauza && window.jirinaPauza()", null)
        web.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    /** Most mezi JavaScriptem hry a Androidem (window.Android). */
    inner class Most {
        @JavascriptInterface
        fun ulozit(klic: String, hodnota: String) {
            prefs.edit().putString(klic, hodnota).apply()
        }

        @JavascriptInterface
        fun nacist(klic: String): String? = prefs.getString(klic, null)

        @JavascriptInterface
        fun vibrovat(ms: Int) {
            runCatching {
                val v: Vibrator = if (Build.VERSION.SDK_INT >= 31) {
                    (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
                } else {
                    @Suppress("DEPRECATION")
                    getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                }
                v.vibrate(VibrationEffect.createOneShot(ms.toLong().coerceIn(1, 1000), VibrationEffect.DEFAULT_AMPLITUDE))
            }
        }

        @JavascriptInterface
        fun exportovat(json: String) {
            runOnUiThread {
                cekajiciExport = json
                exportLauncher.launch("vareni-u-jiriny-zaloha.json")
            }
        }

        @JavascriptInterface
        fun importovat() {
            runOnUiThread { importLauncher.launch(arrayOf("application/json", "text/plain", "application/octet-stream")) }
        }

        @JavascriptInterface
        fun kopirovat(text: String) {
            runOnUiThread {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Vaření u Jiřiny – záloha", text))
            }
        }

        @JavascriptInterface
        fun ukoncit() {
            runOnUiThread { finish() }
        }
    }
}
