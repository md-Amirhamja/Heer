package com.amir.heer

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import kotlin.math.abs

/** Heer's cat, on top of every app: drag her anywhere, tap to open Heer, hold to send her home. */
class PetService : Service() {
    private val ui = Handler(Looper.getMainLooper())
    private val wm by lazy { getSystemService(WindowManager::class.java) }
    private var box: FrameLayout? = null
    private var web: WebView? = null
    private lateinit var at: WindowManager.LayoutParams
    private var size = 0
    private val screen = object : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) { rest(i.action == Intent.ACTION_SCREEN_OFF) } }
    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == "home") { home(); return START_NOT_STICKY }
        try {
            WakeService.channel(this, "pet", "Heer's cat", NotificationManager.IMPORTANCE_MIN)
            val off = PendingIntent.getService(this, 4, Intent(this, PetService::class.java).setAction("home"), PendingIntent.FLAG_IMMUTABLE)
            val n = Notification.Builder(this, "pet").setSmallIcon(R.drawable.ic_note).setContentTitle("Heer's cat is out").setContentText("Tap her to open Heer. Hold her to send her home.").setColor(0xFF7A3FD1.toInt()).setOngoing(true).setContentIntent(WakeService.open(this, false)).addAction(Notification.Action.Builder(null, "Send her home", off).build()).build()
            if (Build.VERSION.SDK_INT >= 34) startForeground(4, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(4, n)
        } catch (e: Exception) { stopSelf(); return START_NOT_STICKY }
        if (!Settings.canDrawOverlays(this)) { stopSelf(); return START_NOT_STICKY }
        if (box == null) { show(); running = true; me = this; registerReceiver(screen, IntentFilter(Intent.ACTION_SCREEN_OFF).apply { addAction(Intent.ACTION_SCREEN_ON) }) }
        return START_STICKY
    }
    private fun home() { Store.get(this).pref("pet", ""); Toast.makeText(this, "The cat went home. Say \"show the cat\" to call her back.", Toast.LENGTH_LONG).show(); stopSelf() }

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    private fun show() {
        val d = resources.displayMetrics; size = (84 * d.density).toInt(); val s = Store.get(this)
        val loader = WebViewAssetLoader.Builder().addPathHandler("/", WebViewAssetLoader.PathHandler { WebViewAssetLoader.AssetsPathHandler(this).handle("www/$it") }).build()
        val w = WebView(this).apply {
            setBackgroundColor(0); settings.javaScriptEnabled = true; isVerticalScrollBarEnabled = false; isHorizontalScrollBarEnabled = false
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = loader.shouldInterceptRequest(r.url)
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true
                override fun onRenderProcessGone(v: WebView, x: android.webkit.RenderProcessGoneDetail): Boolean { stopSelf(); return true }
            }
            addJavascriptInterface(Legs(), "PetLegs"); loadUrl("https://${MainActivity.HOST}/pet.html")
        }
        at = WindowManager.LayoutParams(size, size, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT).apply {
            gravity = Gravity.TOP or Gravity.START; title = "Heer's cat"; x = s.pref("petX")?.toIntOrNull() ?: (d.widthPixels - size - (10 * d.density).toInt()); y = s.pref("petY")?.toIntOrNull() ?: (d.heightPixels * .58).toInt()
        }
        val b = object : FrameLayout(this) { override fun onInterceptTouchEvent(e: MotionEvent) = true }
        b.contentDescription = "Heer's cat. Tap to open Heer."; b.addView(w, FrameLayout.LayoutParams(-1, -1))
        var x0 = 0f; var y0 = 0f; var px = 0; var py = 0; var moved = false; var held = false; val hold = Runnable { held = true; home() }; val slop = 8 * d.density
        b.setOnTouchListener { _, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> { x0 = e.rawX; y0 = e.rawY; px = at.x; py = at.y; moved = false; held = false; ui.postDelayed(hold, 900) }
                MotionEvent.ACTION_MOVE -> { val dx = e.rawX - x0; val dy = e.rawY - y0; if (!moved && (abs(dx) > slop || abs(dy) > slop)) { moved = true; ui.removeCallbacks(hold) }; if (moved) put(px + dx.toInt(), py + dy.toInt()) }
                MotionEvent.ACTION_UP -> { ui.removeCallbacks(hold); if (moved) { s.pref("petX", at.x.toString()); s.pref("petY", at.y.toString()) } else if (!held) runCatching { startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)) } }
                MotionEvent.ACTION_CANCEL -> ui.removeCallbacks(hold)
            }; true
        }
        wm.addView(b, at); box = b; web = w
    }
    private fun put(x: Int, y: Int) { val d = resources.displayMetrics; at.x = x.coerceIn(-size / 8, d.widthPixels - size + size / 8); at.y = y.coerceIn(0, d.heightPixels - size); box?.let { runCatching { wm.updateViewLayout(it, at) } } }
    private fun rest(on: Boolean) { box?.visibility = if (on) View.GONE else View.VISIBLE; if (on) web?.onPause() else web?.onResume() }
    override fun onDestroy() { running = false; me = null; runCatching { unregisterReceiver(screen) }; box?.let { runCatching { wm.removeView(it) } }; web?.destroy(); box = null; web = null; super.onDestroy() }

    /** Her little walks. */
    inner class Legs {
        @JavascriptInterface fun move(dx: Int) { if (abs(dx) < 60) ui.post { put(at.x + (dx * resources.displayMetrics.density).toInt(), at.y) } }
        @JavascriptInterface fun edge(d: Int): Boolean = if (d < 0) at.x <= 0 else at.x >= resources.displayMetrics.widthPixels - size
    }

    companion object {
        @Volatile var running = false; private set
        private var me: PetService? = null
        fun start(c: Context) { if (Settings.canDrawOverlays(c)) c.startForegroundService(Intent(c, PetService::class.java)) }
        fun stop(c: Context) { c.stopService(Intent(c, PetService::class.java)) }
        /** "work" while Heer thinks, "done" when she is ready. */
        fun say(s: String) { val p = me ?: return; if (s == "work" || s == "done" || s == "hello") p.ui.post { p.web?.evaluateJavascript("window.petSay&&petSay('$s')", null) } }
    }
}
