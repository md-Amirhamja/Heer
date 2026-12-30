package com.amir.heer

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import kotlin.concurrent.thread

/** Listens for "Hey Heer" while the app is closed. The sound is checked on this phone, second by second, and never kept or sent. */
class WakeService : Service() {
    @Volatile private var alive = false
    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == "stop") { Store.get(this).pref("wake", ""); stopSelf(); return START_NOT_STICKY }
        try {
            channel(this, "wake", "Listening for her name", NotificationManager.IMPORTANCE_LOW)
            val off = PendingIntent.getService(this, 1, Intent(this, WakeService::class.java).setAction("stop"), PendingIntent.FLAG_IMMUTABLE)
            val n = Notification.Builder(this, "wake").setSmallIcon(R.drawable.ic_note).setContentTitle("Say \"Hey Heer\"").setContentText("She listens for her name on this phone only.").setContentIntent(open(this, false)).setOngoing(true).setColor(0xFF7A3FD1.toInt()).addAction(Notification.Action.Builder(null, "Turn off", off).build()).build()
            if (Build.VERSION.SDK_INT >= 30) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE) else startForeground(1, n)
        } catch (e: Exception) { stopSelf(); return START_NOT_STICKY }
        if (!alive) { alive = true; running = true; thread(name = "wake", priority = Thread.MAX_PRIORITY) { try { listen() } catch (e: Throwable) { android.util.Log.w("Heer", "wake", e) } finally { running = false; alive = false; stopSelf() } } }
        return START_STICKY
    }
    override fun onDestroy() { alive = false; running = false; super.onDestroy() }

    @SuppressLint("MissingPermission")
    private fun listen() {
        val name = NameEar(this); var mic: AudioRecord? = null; val buf = ShortArray(NameEar.STEP)
        try { while (alive) {
            if (paused) { mic?.release(); mic = null; name.reset(); Thread.sleep(150); continue }
            if (mic == null) { val n = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT); mic = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(n, 32000)); if (mic.state != AudioRecord.STATE_INITIALIZED) { mic.release(); mic = null; Thread.sleep(3000); continue }; mic.startRecording() }
            var got = 0; while (got < buf.size) { val r = mic.read(buf, got, buf.size - got); if (r <= 0) break; got += r }
            if (got < buf.size) { mic.release(); mic = null; Thread.sleep(1000); continue }
            if (name.add(buf)) { paused = true; pausedAt = System.currentTimeMillis(); mic.release(); mic = null; name.reset(); called(this) }
        } } finally { mic?.release(); name.close() }
    }

    companion object {
        const val RATE = 16000
        @Volatile var running = false; private set
        @Volatile private var paused = false
        @Volatile private var pausedAt = 0L
        /** The app uses the microphone itself while it is open and talking. */
        fun pause(on: Boolean) { paused = on; if (on) pausedAt = System.currentTimeMillis() }
        fun allowed(c: Context) = c.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        fun start(c: Context) { if (!allowed(c)) error("The microphone is not allowed yet."); c.startForegroundService(Intent(c, WakeService::class.java)) }
        fun stop(c: Context) { c.stopService(Intent(c, WakeService::class.java)) }
        fun channel(c: Context, id: String, name: String, level: Int) = c.getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(id, name, level))
        fun open(c: Context, wake: Boolean): PendingIntent = PendingIntent.getActivity(c, if (wake) 2 else 3, Intent(c, MainActivity::class.java).putExtra("wake", wake).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

        /** Somebody said her name: come to the front. */
        fun called(c: Context) {
            runCatching { c.getSystemService(android.os.Vibrator::class.java).vibrate(android.os.VibrationEffect.createOneShot(40, 120)) }
            // Android lets an app come forward by itself only with "Appear on top". Without it, a notification calls instead.
            if (Settings.canDrawOverlays(c)) c.startActivity(Intent(c, MainActivity::class.java).putExtra("wake", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP))
            else { channel(c, "call", "Heer answers", NotificationManager.IMPORTANCE_HIGH); c.getSystemService(NotificationManager::class.java).notify(2, Notification.Builder(c, "call").setSmallIcon(R.drawable.ic_note).setContentTitle("Yes boss?").setContentText("Tap to talk to Heer").setCategory(Notification.CATEGORY_CALL).setAutoCancel(true).setTimeoutAfter(15000).setContentIntent(open(c, true)).setFullScreenIntent(open(c, true), true).build()); thread { Thread.sleep(6000); if (paused && System.currentTimeMillis() - pausedAt > 5500) paused = false } }
        }
    }
}

/** After a restart Android does not let any app use the microphone until you open it once, so she asks. */
class Boot : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Intent.ACTION_MY_PACKAGE_REPLACED) Updates.arrived(c)
        Alarms.plan(c); Updates.plan(c); if (Store.get(c).pref("pet") == "1") runCatching { PetService.start(c) }; if (Store.get(c).pref("wake") != "1" || !WakeService.allowed(c)) return
        if (Build.VERSION.SDK_INT < 30) { runCatching { WakeService.start(c) }; return }
        WakeService.channel(c, "wake", "Listening for her name", NotificationManager.IMPORTANCE_LOW)
        c.getSystemService(NotificationManager::class.java).notify(3, Notification.Builder(c, "wake").setSmallIcon(R.drawable.ic_note).setContentTitle("Tap once so Heer can hear her name again").setContentText("Android needs this after every restart.").setAutoCancel(true).setContentIntent(WakeService.open(c, false)).build())
    }
}
