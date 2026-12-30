package com.amir.heer

import android.app.KeyguardManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.SystemClock
import android.provider.AlarmClock
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings
import android.view.KeyEvent
import org.json.JSONArray
import org.json.JSONObject

/** What Heer can do on this phone. Calls and messages always show the owner who they go to first. */
class Phone(private val act: MainActivity) {
    private val audio = act.getSystemService(AudioManager::class.java)

    fun run(what: String, a: JSONObject): Any? = when (what) {
        "apps" -> apps()
        "app.open" -> { val i = act.packageManager.getLaunchIntentForPackage(a.getString("pkg")) ?: error("That app cannot be opened."); go(i); true }
        "url" -> { val u = Uri.parse(a.getString("url")); require(u.scheme in setOf("https", "http", "geo", "vnd.youtube")) { "I do not open that kind of link." }; val i = Intent(Intent.ACTION_VIEW, u); a.optString("pkg").takeIf { it.isNotEmpty() }?.let(i::setPackage); try { go(i) } catch (e: ActivityNotFoundException) { if (i.`package` == null) throw IllegalStateException("No app on this phone can open that."); i.`package` = null; go(i) }; true }
        "contacts" -> contacts(a.getString("q"))
        "dial" -> { go(Intent(if (a.optBoolean("now") && act.checkSelfPermission(android.Manifest.permission.CALL_PHONE) == android.content.pm.PackageManager.PERMISSION_GRANTED) Intent.ACTION_CALL else Intent.ACTION_DIAL, Uri.fromParts("tel", a.getString("number"), null))); true }
        // The message is written for you; the phone's own app sends it when you press send.
        "sms" -> { go(Intent(Intent.ACTION_SENDTO, Uri.fromParts("smsto", a.optString("number"), null)).putExtra("sms_body", a.getString("text"))); true }
        "share" -> { val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, a.getString("text")); a.optString("pkg").takeIf { it.isNotEmpty() }?.let(i::setPackage); go(if (i.`package` == null) Intent.createChooser(i, null) else i); true }
        "alarm" -> { go(Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, a.getInt("hour")).putExtra(AlarmClock.EXTRA_MINUTES, a.getInt("minute")).putExtra(AlarmClock.EXTRA_MESSAGE, a.optString("label", "Heer")).putExtra(AlarmClock.EXTRA_SKIP_UI, true)); true }
        "timer" -> { go(Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, a.getInt("seconds")).putExtra(AlarmClock.EXTRA_MESSAGE, a.optString("label", "Heer")).putExtra(AlarmClock.EXTRA_SKIP_UI, true)); true }
        "torch" -> { torch(a.getBoolean("on")); true }
        "volume" -> volume(a.getString("do"), a.optInt("value", -1))
        "media" -> { val k = mapOf("pause" to KeyEvent.KEYCODE_MEDIA_PAUSE, "resume" to KeyEvent.KEYCODE_MEDIA_PLAY, "stop" to KeyEvent.KEYCODE_MEDIA_PAUSE, "next" to KeyEvent.KEYCODE_MEDIA_NEXT, "previous" to KeyEvent.KEYCODE_MEDIA_PREVIOUS)[a.getString("do")] ?: error("I do not know that."); for (d in listOf(KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP)) audio.dispatchMediaKeyEvent(KeyEvent(SystemClock.uptimeMillis(), SystemClock.uptimeMillis(), d, k, 0)); audio.isMusicActive }
        "music" -> { go(Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*").putExtra(android.app.SearchManager.QUERY, a.getString("q"))); true }
        "camera" -> { go(Intent(if (a.optBoolean("video")) MediaStore.INTENT_ACTION_VIDEO_CAMERA else MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)); true }
        "settings" -> { settings(a.optString("page")); true }
        "status" -> { val b = act.getSystemService(BatteryManager::class.java); val f = act.filesDir; JSONObject().put("battery", b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)).put("charging", b.isCharging).put("freeGb", Math.round(f.usableSpace / 1e8) / 10.0).put("volume", audio.getStreamVolume(AudioManager.STREAM_MUSIC) * 100 / audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)) }
        "unlock" -> { act.runOnUiThread { act.getSystemService(KeyguardManager::class.java).requestDismissKeyguard(act, null) }; true }
        "battery.allow" -> { go(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); true }
        "over.allow" -> { go(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.fromParts("package", act.packageName, null))); true }
        "app.settings" -> { go(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", act.packageName, null))); true }
        else -> error("Not possible on this phone: $what")
    }

    private fun go(i: Intent) { if (act.locked()) error("The phone is locked. Unlock it first."); act.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }

    private fun apps() = JSONArray().apply {
        val pm = act.packageManager
        for (r in pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) if (r.activityInfo.packageName != act.packageName) put(JSONObject().put("name", r.loadLabel(pm).toString()).put("pkg", r.activityInfo.packageName))
    }

    private fun contacts(q: String) = JSONArray().apply {
        val f = ContactsContract.CommonDataKinds.Phone.CONTENT_FILTER_URI.buildUpon().appendPath(q).build(); val seen = HashSet<String>()
        act.contentResolver.query(f, arrayOf("display_name", "data1", "data2"), null, null, "times_contacted DESC")?.use { c -> while (c.moveToNext() && length() < 12) { val n = c.getString(1) ?: continue; if (seen.add(n.filter { it.isDigit() }.takeLast(9))) put(JSONObject().put("name", c.getString(0) ?: n).put("number", n).put("kind", c.getInt(2))) } }
    }

    private fun torch(on: Boolean) { val cm = act.getSystemService(CameraManager::class.java); val id = cm.cameraIdList.firstOrNull { cm.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true } ?: error("This phone has no torch."); cm.setTorchMode(id, on) }

    private fun volume(d: String, v: Int): Int {
        val s = AudioManager.STREAM_MUSIC; val max = audio.getStreamMaxVolume(s); val now = audio.getStreamVolume(s); val step = maxOf(1, max / 6)
        val to = when (d) { "up" -> now + step; "down" -> now - step; "mute" -> 0; "unmute" -> maxOf(now, max / 2); "set" -> Math.round(max * v.coerceIn(0, 100) / 100f); "max" -> max; else -> error("I do not know that.") }.coerceIn(0, max)
        audio.setStreamVolume(s, to, AudioManager.FLAG_SHOW_UI); return to * 100 / max
    }

    private fun settings(p: String) = go(Intent(when (p) {
        "wifi" -> if (Build.VERSION.SDK_INT >= 29) Settings.Panel.ACTION_WIFI else Settings.ACTION_WIFI_SETTINGS
        "internet" -> if (Build.VERSION.SDK_INT >= 29) Settings.Panel.ACTION_INTERNET_CONNECTIVITY else Settings.ACTION_WIRELESS_SETTINGS
        "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS; "display" -> Settings.ACTION_DISPLAY_SETTINGS; "sound" -> Settings.ACTION_SOUND_SETTINGS; "location" -> Settings.ACTION_LOCATION_SOURCE_SETTINGS
        "battery" -> Intent.ACTION_POWER_USAGE_SUMMARY; "airplane" -> Settings.ACTION_AIRPLANE_MODE_SETTINGS; "storage" -> Settings.ACTION_INTERNAL_STORAGE_SETTINGS; "speech" -> "com.android.settings.TTS_SETTINGS"; "assistant" -> Settings.ACTION_VOICE_INPUT_SETTINGS; else -> Settings.ACTION_SETTINGS }))
}
