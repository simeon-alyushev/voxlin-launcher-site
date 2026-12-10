package app.voxlin.shell

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject

class MainActivity : Activity() {
    private var web: WebView? = null
    private val ui = android.os.Handler(android.os.Looper.getMainLooper())

    /** The page asks the phone to do things the Electron main process would do on PC (open a link, copy, notify). */
    inner class Native {
        @JavascriptInterface fun run(json: String) {
            val o = JSONObject(json)
            ui.post {
                when (o.optString("op")) {
                    "open" -> openLink(o.optString("url"))
                    "copy" -> (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Voxlin", o.optString("text")))
                    "notify" -> Toast.makeText(this@MainActivity, listOf(o.optString("title"), o.optString("body")).filter { it.isNotEmpty() }.joinToString(": "), Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    /** Opens a link in the phone's browser; if nothing can handle it (e.g. an emulator without a browser) the link is copied and shown. */
    private fun openLink(u: String) {
        if (!(u.startsWith("https://") || u.startsWith("http://"))) return
        val ok = runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess
        if (!ok) {
            (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Voxlin", u))
            Toast.makeText(this, "No browser found. Link copied: $u", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val msg = TextView(this).apply { text = "Voxlin…"; setTextColor(0xffffffff.toInt()); textSize = 18f; setPadding(48, 96, 48, 48); setBackgroundColor(0xff000000.toInt()) }
        setContentView(msg)
        val info = packageManager.getPackageInfo(packageName, 0)
        val runner = NodeRunner(this, info.versionName ?: "0.0.0", info.longVersionCode.toInt())
        Thread {
            runCatching { runner.start() }.onFailure { e -> ui.post { msg.text = "Start failed: $e" }; return@Thread }
            val r = runner.waitReady(60_000)
            ui.post {
                if (r == null) { msg.text = "Voxlin core did not start (exit ${runner.exited})"; return@post }
                val w = WebView(this)
                w.settings.javaScriptEnabled = true; w.settings.domStorageEnabled = true
                w.settings.mediaPlaybackRequiresUserGesture = false
                w.setBackgroundColor(0xff000000.toInt())
                w.addJavascriptInterface(Native(), "VoxlinNative")
                w.settings.setSupportMultipleWindows(true)
                // target=_blank / window.open: hand the URL to the system browser instead of silently dropping it
                w.webChromeClient = object : WebChromeClient() {
                    override fun onCreateWindow(v: WebView, d: Boolean, g: Boolean, m: android.os.Message): Boolean {
                        val tmp = WebView(this@MainActivity)
                        tmp.webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(x: WebView, r: android.webkit.WebResourceRequest): Boolean { openLink(r.url.toString()); x.destroy(); return true }
                        }
                        (m.obj as WebView.WebViewTransport).webView = tmp; m.sendToTarget(); return true
                    }
                }
                w.webViewClient = object : WebViewClient() {
                    // Only our own loopback page stays inside the app; every other link goes to the system browser.
                    override fun shouldOverrideUrlLoading(v: WebView, req: android.webkit.WebResourceRequest): Boolean {
                        val u = req.url
                        if (u.host == "127.0.0.1") return false
                        openLink(u.toString()); return true
                    }
                }
                web = w; setContentView(w)
                w.loadUrl("http://127.0.0.1:${r.first}/app/index.html?t=${r.second}")
            }
        }.start()
    }

    /** Back: close an open window, else return to the previous screen through the rift, else minimize. */
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val w = web
        if (w == null) { moveTaskToBack(true); return }
        w.evaluateJavascript("(window.VoxlinBack ? window.VoxlinBack() : false)") { res -> if (res != "true") moveTaskToBack(true) }
    }

    override fun onWindowFocusChanged(f: Boolean) {
        super.onWindowFocusChanged(f)
        if (f) window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
    }
}
