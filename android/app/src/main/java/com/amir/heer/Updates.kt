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
import android.net.Uri
import android.provider.Settings
import androidx.core.content.FileProvider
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
    @Volatile private var problem = ""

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
    /** One notification for each new version. */
    fun tell(c: Context) {
        val j = known(c) ?: return; val s = Store.get(c); if (s.pref("told") == j.optString("version")) return; s.pref("told", j.optString("version"))
        val bn = s.pref("lang") == "bn"; WakeService.channel(c, "update", "New versions of Heer", NotificationManager.IMPORTANCE_DEFAULT); val t = j.optString(if (bn) "bn" else "en")
        val go = PendingIntent.getActivity(c, 6, Intent(c, MainActivity::class.java).putExtra("update", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        c.getSystemService(NotificationManager::class.java).notify(6, Notification.Builder(c, "update").setSmallIcon(R.drawable.ic_note).setColor(0xFF7A3FD1.toInt()).setContentTitle(if (bn) "Heer ${j.optString("version")} এসেছে। চাপো, আপডেট করি" else "Heer ${j.optString("version")} is here. Tap to update").setContentText(t).setStyle(Notification.BigTextStyle().bigText(t)).setAutoCancel(true).setContentIntent(go).build())
    }

    /** Downloads the new app, checks that it arrived whole, and lets Android ask you to install it. */
    fun install(act: Activity): JSONObject {
        val j = known(act) ?: return state(act); val f = File(act.cacheDir, "update/Heer.apk")
        if (!act.packageManager.canRequestPackageInstalls()) { problem = "allow"; act.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.fromParts("package", act.packageName, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return state(act) }
        if (getting) return state(act); getting = true; problem = ""; done = 0; size = 0
        thread { try {
            if (!f.exists() || sum(f) != j.getString("sha256")) {
                f.parentFile!!.mkdirs(); val h = URL(j.getString("url")).openConnection() as HttpURLConnection; h.connectTimeout = 15000; h.readTimeout = 60000
                try { size = h.contentLengthLong; h.inputStream.use { i -> f.outputStream().use { o -> val b = ByteArray(65536); while (true) { val n = i.read(b); if (n < 0) break; o.write(b, 0, n); done += n } } } } finally { h.disconnect() }
                if (sum(f) != j.getString("sha256")) { f.delete(); error("The file did not arrive whole.") }
            }
            act.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(FileProvider.getUriForFile(act, "com.amir.heer.files", f), "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) { problem = e.message ?: "failed" } finally { getting = false } }
        return state(act)
    }
    private fun sum(f: File): String { val d = MessageDigest.getInstance("SHA-256"); f.inputStream().use { i -> val b = ByteArray(65536); while (true) { val n = i.read(b); if (n < 0) break; d.update(b, 0, n) } }; return d.digest().joinToString("") { "%02x".format(it) } }
}

class UpdateJob : JobService() {
    override fun onStartJob(p: JobParameters): Boolean { thread { val ok = runCatching { Updates.check(applicationContext, true) }.isSuccess; jobFinished(p, !ok) }; return true }
    override fun onStopJob(p: JobParameters) = true
}
