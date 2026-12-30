package com.amir.heer

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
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
import android.widget.ImageView
import android.widget.Toast
import kotlin.math.abs
import kotlin.random.Random

/** Small pictures shown one after another, so she costs almost no battery. Made from public/pet.html.
 * Heer's cat, on top of every app: drag her anywhere, tap to open Heer, hold to send her home. */
class PetService : Service() {
    private val ui = Handler(Looper.getMainLooper())
    private val wm by lazy { getSystemService(WindowManager::class.java) }
    private var box: ImageView? = null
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

    private fun show() {
        val d = resources.displayMetrics; size = (84 * d.density).toInt(); val s = Store.get(this)
        at = WindowManager.LayoutParams(size, size, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT).apply {
            gravity = Gravity.TOP or Gravity.START; title = "Heer's cat"; x = s.pref("petX")?.toIntOrNull() ?: (d.widthPixels - size - (10 * d.density).toInt()); y = s.pref("petY")?.toIntOrNull() ?: (d.heightPixels * .58).toInt()
        }
        val b = ImageView(this); b.contentDescription = "Heer's cat. Tap to open Heer."; b.scaleType = ImageView.ScaleType.FIT_CENTER
        var x0 = 0f; var y0 = 0f; var px = 0; var py = 0; var moved = false; var sent = false; val hold = Runnable { sent = true; home() }; val slop = 8 * d.density
        b.setOnTouchListener { _, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> { x0 = e.rawX; y0 = e.rawY; px = at.x; py = at.y; moved = false; sent = false; held = true; ui.postDelayed(hold, 900) }
                MotionEvent.ACTION_MOVE -> { val dx = e.rawX - x0; val dy = e.rawY - y0; if (!moved && (abs(dx) > slop || abs(dy) > slop)) { moved = true; ui.removeCallbacks(hold) }; if (moved) put(px + dx.toInt(), py + dy.toInt()) }
                MotionEvent.ACTION_UP -> { held = false; ui.removeCallbacks(hold); if (moved) { s.pref("petX", at.x.toString()); s.pref("petY", at.y.toString()) } else if (!sent) runCatching { startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)) } }
                MotionEvent.ACTION_CANCEL -> { held = false; ui.removeCallbacks(hold) }
            }; true
        }
        wm.addView(b, at); box = b; play("jump")
    }
    private fun put(x: Int, y: Int) { val d = resources.displayMetrics; at.x = x.coerceIn(-size / 8, d.widthPixels - size + size / 8); at.y = y.coerceIn(0, d.heightPixels - size); box?.let { runCatching { wm.updateViewLayout(it, at) } } }
    private fun rest(on: Boolean) { box?.visibility = if (on) View.GONE else View.VISIBLE; ui.removeCallbacks(next); if (!on) ui.post(next) }
    override fun onDestroy() { running = false; me = null; ui.removeCallbacksAndMessages(null); runCatching { unregisterReceiver(screen) }; box?.let { runCatching { wm.removeView(it) } }; box = null; super.onDestroy() }

    /* ---- how she moves ---- */
    private val films = HashMap<String, List<ByteArray>>()
    private fun film(n: String) = films.getOrPut(n) { assets.list("cat")!!.filter { it.startsWith("${n}_") }.sorted().map { f -> assets.open("cat/$f").use { it.readBytes() } } }
    private var now = "idle"; private var frame = 0; private var hops = 0; private var way = 1; private var works = false; private var pic: Bitmap? = null
    private fun play(n: String) { now = n; frame = 0; ui.removeCallbacks(next); ui.post(next) }
    private val next: Runnable = object : Runnable { override fun run() {
        val v = box ?: return; val f = film(now); if (f.isEmpty()) return; val x = f[frame % f.size]
        pic = BitmapFactory.decodeByteArray(x, 0, x.size, BitmapFactory.Options().apply { inMutable = true }); v.setImageBitmap(pic)
        if (now == "hop" && frame < 9) put(at.x + way * size / 60, at.y)
        frame++; val lite = Brain.get(this@PetService).lite(); var wait = when (now) { "hop" -> 42L; "jump" -> 50L; "sleep" -> 150L; else -> 100L }
        if (lite && now != "hop") { frame++; wait *= 2 } // a small phone draws half as often
        if (frame >= f.size) { frame = 0; when (now) {
            "hop" -> { hops--; if (at.x <= 0) way = 1 else if (at.x >= resources.displayMetrics.widthPixels - size) way = -1; if (works) now = "sleep" else if (hops <= 0) now = "idle" }
            "jump" -> now = if (works) "sleep" else "idle"
            "sleep" -> if (!works) now = "jump"
            else -> { val r = Random.nextInt(100); if (r < 8 && !held) { now = "hop"; hops = 2 + Random.nextInt(4); way = if (Random.nextBoolean()) 1 else -1 } else { now = if (r < 30) "ear" else "idle"; wait = (1500L + Random.nextInt(4000)) * (if (lite) 4 else 1) } } // mostly she just sits
        } }
        ui.postDelayed(this, wait)
    } }
    @Volatile private var held = false

    companion object {
        @Volatile var running = false; private set
        private var me: PetService? = null
        fun start(c: Context) { if (Settings.canDrawOverlays(c)) c.startForegroundService(Intent(c, PetService::class.java)) }
        fun stop(c: Context) { c.stopService(Intent(c, PetService::class.java)) }
        /** "work" while Heer thinks, "done" when she is ready. */
fun say(s: String) { val p = me ?: return; p.ui.post { if (s == "work" && !p.works) { p.works = true; if (p.now != "jump") p.play("sleep") } else if (s == "done" && p.works) { p.works = false; p.play("jump") } } }
    }
}
