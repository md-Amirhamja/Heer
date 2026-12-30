package com.amir.heer

import android.annotation.SuppressLint
import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader

/** One screen. What you see is in assets/www; what the phone can do is in the other Kotlin files. */
class MainActivity : Activity() {
    lateinit var web: WebView
    lateinit var bridge: Bridge
    private var ready = false
    private var woken = false
    private var updating = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)
        val assets = WebViewAssetLoader.Builder().addPathHandler("/", object : WebViewAssetLoader.PathHandler {
            private val inner = WebViewAssetLoader.AssetsPathHandler(this@MainActivity)
            override fun handle(path: String): WebResourceResponse? = inner.handle("www/$path")
        }).build()
        web = WebView(this).apply {
            setBackgroundColor(0xFF07050F.toInt())
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mediaPlaybackRequiresUserGesture = false
            settings.textZoom = 100
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = assets.shouldInterceptRequest(r.url)
                // Only Heer's own page may run here. Every link opens in the browser.
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                    if (r.url.host == HOST) return false
                    if (r.url.scheme == "https" || r.url.scheme == "http") runCatching { startActivity(Intent(Intent.ACTION_VIEW, r.url)) }
                    return true
                }
                override fun onPageFinished(v: WebView, url: String) { ready = true; if (woken) { woken = false; bridge.event("wake", locked()) }; if (updating) { updating = false; bridge.event("update", true) } }
                override fun onRenderProcessGone(v: WebView, d: android.webkit.RenderProcessGoneDetail): Boolean { recreate(); return true }
            }
            webChromeClient = object : WebChromeClient() { override fun onPermissionRequest(r: PermissionRequest) = r.deny() }
        }
        bridge = Bridge(this, web)
        web.addJavascriptInterface(bridge, "HeerPhone")
        // A web page ignores the padding of its own view, so a frame around it keeps clear of the status bar and the keyboard.
        val frame = FrameLayout(this).apply { setBackgroundColor(0xFF07050F.toInt()); addView(web, FrameLayout.LayoutParams(-1, -1)) }
        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(frame)
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, i ->
            val b = i.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom); WindowInsetsCompat.CONSUMED
        }
        take(intent)
        web.loadUrl("https://$HOST/index.html")
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); take(i) }

    private fun take(i: Intent?) {
        if (i?.getBooleanExtra("update", false) == true) { i.removeExtra("update"); if (ready) bridge.event("update", true) else updating = true }
        val wake = i?.getBooleanExtra("wake", false) == true || i?.action == Intent.ACTION_ASSIST || i?.action == Intent.ACTION_VOICE_COMMAND
        if (!wake) return
        // Shown above the lock screen only when she was called by name.
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) } else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        if (ready) bridge.event("wake", locked()) else woken = true
    }

    fun locked() = getSystemService(KeyguardManager::class.java).isKeyguardLocked
    /** Back to a normal screen: a locked phone is locked again. */
    fun hideFromLock() { if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(false); setTurnScreenOn(false) } else @Suppress("DEPRECATION") window.clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON); if (locked()) moveTaskToBack(true) }

    override fun onResume() { super.onResume(); web.onResume(); if (::bridge.isInitialized && ready) bridge.event("resume", locked()); Updates.goOn(this) }
    override fun onStop() { super.onStop(); if (!isChangingConfigurations) { bridge.voice.stopAll(); bridge.event("hidden", true); if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(false) } }
    override fun onDestroy() { bridge.close(); web.destroy(); super.onDestroy() }
    override fun onRequestPermissionsResult(code: Int, p: Array<out String>, r: IntArray) { super.onRequestPermissionsResult(code, p, r); bridge.permissionsAnswered(code) }
    @Deprecated("Deprecated in Java") override fun onBackPressed() { web.evaluateJavascript("window.onBack&&onBack()") { if (it != "true") moveTaskToBack(true) } }

    companion object { const val HOST = "appassets.androidplatform.net" }
}
