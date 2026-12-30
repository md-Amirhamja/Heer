package com.amir.heer

import android.app.Activity
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.BroadcastReceiver
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.concurrent.thread

/**
 * Tells everybody when there is a new Heer. Once a day she reads one small file on GitHub; nothing about you is sent.
 * Android itself installs an update only if it was signed with the same key as this app.
 */
object Updates {
    private const val INFO = "https://raw.githubusercontent.com/md-Amirhamja/Heer/main/phone/latest.json"
    private const val FROM = "https://github.com/md-Amirhamja/Heer/"
    @Volatile private var done = 0L
    @Volatile private var size = 0L
    @Volatile private var getting = false
    @Volatile var problem = ""
    @Volatile private var wanted = false

    fun plan(c: Context) {
        val js = c.getSystemService(JobScheduler::class.java)
        if (Store.get(c).pref("noUpdates") == "1") { js.cancel(7); return }
        if (js.getPendingJob(7) == null) js.schedule(JobInfo.Builder(7, ComponentName(c, UpdateJob::class.java)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(24 * 3600_000L).setPersisted(true).build())
    }
    private fun known(c: Context) = Store.get(c).pref("latest")?.takeIf { it.isNotEmpty() }?.let { runCatching { JSONObject(it) }.getOrNull() }?.takeIf { it.optInt("code") > BuildConfig.VERSION_CODE }
    fun state(c: Context): JSONObject { val o = JSONObject().put("auto", Store.get(c).pref("noUpdates") != "1").put("getting", getting).put("done", done).put("size", size).put("problem", problem); known(c)?.let { o.put("version", it.optString("version")).put("en", it.optString("en")).put("bn", it.optString("bn")) }; return o }

    fun read(text: String): JSONObject { val j = JSONObject(text); require(j.getInt("code") > 0 && j.getString("url").startsWith(FROM) && Regex("[0-9a-f]{64}").matches(j.getString("sha256"))) { "The update information is not right." }; return j }
    fun check(c: Context, tell: Boolean): JSONObject {
        val h = URL(INFO).openConnection() as HttpURLConnection; h.connectTimeout = 15000; h.readTimeout = 15000; h.useCaches = false
        val j = try { if (h.responseCode != 200) error("GitHub did not answer."); read(h.inputStream.bufferedReader().readText().take(20000)) } finally { h.disconnect() }
        Store.get(c).pref("latest", j.toString()); if (tell) tell(c); return state(c)
    }
    /** The first start of a new version. */
    fun arrived(c: Context) {
        val s = Store.get(c); File(c.cacheDir, "update").deleteRecursively(); s.pref("latest", ""); val bn = s.pref("lang") == "bn"; val nm = c.getSystemService(NotificationManager::class.java); nm.cancel(6)
        WakeService.channel(c, "update", "New versions of Heer", NotificationManager.IMPORTANCE_DEFAULT)
        nm.notify(6, Notification.Builder(c, "update").setSmallIcon(R.drawable.ic_note).setColor(0xFF7A3FD1.toInt()).setContentTitle(if (bn) "Heer আপডেট হয়েছে: ${BuildConfig.VERSION_NAME}" else "Heer is up to date: ${BuildConfig.VERSION_NAME}").setContentText(if (bn) "চাপো, খুলে দিই। তোমার সব চ্যাট আছে।" else "Tap to open. All your chats are here.").setAutoCancel(true).setContentIntent(WakeService.open(c, false)).build())
    }
    /** At most every six hours, when the app is opened. */
    fun look(c: Context) { val s = Store.get(c); val now = System.currentTimeMillis(); if (s.pref("noUpdates") == "1" || now - (s.pref("looked")?.toLongOrNull() ?: 0) < 6 * 3600_000L) return; thread { runCatching { check(c, true); s.pref("looked", now.toString()) } } }
    /** One notification for each new version. */
    fun tell(c: Context) {
        val j = known(c) ?: return; val s = Store.get(c); if (s.pref("told") == j.optString("version")) return; s.pref("told", j.optString("version"))
        val bn = s.pref("lang") == "bn"; WakeService.channel(c, "update", "New versions of Heer", NotificationManager.IMPORTANCE_DEFAULT); val t = j.optString(if (bn) "bn" else "en")
        val go = PendingIntent.getActivity(c, 6, Intent(c, MainActivity::class.java).putExtra("update", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        c.getSystemService(NotificationManager::class.java).notify(6, Notification.Builder(c, "update").setSmallIcon(R.drawable.ic_note).setColor(0xFF7A3FD1.toInt()).setContentTitle(if (bn) "Heer ${j.optString("version")} এসেছে। চাপো, আপডেট করি" else "Heer ${j.optString("version")} is here. Tap to update").setContentText(t).setStyle(Notification.BigTextStyle().bigText(t)).setAutoCancel(true).setContentIntent(go).build())
    }

    /** Downloads the new app, checks that it arrived whole, and lets Android ask you to install it. */
    fun install(act: Activity): JSONObject {
        known(act) ?: return state(act); val f = File(act.cacheDir, "update/Heer.apk")
        if (!act.packageManager.canRequestPackageInstalls()) { problem = "allow"; wanted = true; act.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.fromParts("package", act.packageName, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return state(act) }
        wanted = false; if (getting) return state(act); getting = true; problem = ""; done = 0; size = 0
        thread { try {
            runCatching { check(act, false) }; val j = known(act) ?: return@thread // the newest file, not the one she saw yesterday
            if (!f.exists() || sum(f) != j.getString("sha256")) {
                f.parentFile!!.mkdirs(); val h = URL(j.getString("url")).openConnection() as HttpURLConnection; h.connectTimeout = 15000; h.readTimeout = 60000
                try { size = h.contentLengthLong; h.inputStream.use { i -> f.outputStream().use { o -> val b = ByteArray(65536); while (true) { val n = i.read(b); if (n < 0) break; o.write(b, 0, n); done += n } } } } finally { h.disconnect() }
                if (sum(f) != j.getString("sha256")) { f.delete(); error("The file did not arrive whole.") }
            }
            hand(act.applicationContext, f)
        } catch (e: Exception) { problem = e.message ?: "failed" } finally { getting = false } }
        return state(act)
    }
    /** Back from the settings page where you allowed it: go on by herself. */
    fun goOn(act: Activity) { if (wanted && act.packageManager.canRequestPackageInstalls()) install(act) }
    /** Android asks once. After that, Heer may update herself without another question (Android 12 and newer). */
    internal fun hand(c: Context, f: File) {
        val pi = c.packageManager.packageInstaller; pi.mySessions.forEach { runCatching { pi.abandonSession(it.sessionId) } }
        val p = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply { setAppPackageName(c.packageName); setSize(f.length()); if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED) }
        pi.openSession(pi.createSession(p)).use { s ->
            s.openWrite("heer", 0, f.length()).use { o -> f.inputStream().use { it.copyTo(o) }; s.fsync(o) }
            s.commit(PendingIntent.getBroadcast(c, 8, Intent(c, Installed::class.java), PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)).intentSender)
        }
    }
    private fun sum(f: File): String { val d = MessageDigest.getInstance("SHA-256"); f.inputStream().use { i -> val b = ByteArray(65536); while (true) { val n = i.read(b); if (n < 0) break; d.update(b, 0, n) } }; return d.digest().joinToString("") { "%02x".format(it) } }
}

/** What Android says about the installation. */
class Installed : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        when (val r = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> { @Suppress("DEPRECATION") val ask = i.getParcelableExtra<Intent>(Intent.EXTRA_INTENT) ?: return; c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            PackageInstaller.STATUS_SUCCESS -> {}
            PackageInstaller.STATUS_FAILURE_ABORTED -> Updates.problem = ""
            else -> Updates.problem = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "Android said no ($r)."
        }
    }
}

class UpdateJob : JobService() {
    override fun onStartJob(p: JobParameters): Boolean { thread { val ok = runCatching { Updates.check(applicationContext, true) }.isSuccess; jobFinished(p, !ok) }; return true }
    override fun onStopJob(p: JobParameters) = true
}
