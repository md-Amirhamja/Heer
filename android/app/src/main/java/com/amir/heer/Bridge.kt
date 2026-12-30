package com.amir.heer

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors

/** The page asks, the phone answers. Every call has a number, so answers find their way back. */
class Bridge(val act: MainActivity, private val web: WebView) {
    private val pool = Executors.newCachedThreadPool()
    val store = Store.get(act)
    val voice = Voice(this)
    val brain = Brain.get(act)
    private val net = Net()
    private val phone = Phone(act)
    private val waiting = HashMap<Int, () -> Unit>()
    private var nextCode = 100

    fun event(name: String, data: Any?) = js("window.onPhone&&onPhone(${JSONObject.quote(name)},${lit(data)})")
    private fun reply(id: Int, ok: Boolean, data: Any?) = js("phoneAnswer($id,$ok,${lit(data)})")
    private fun js(s: String) { act.runOnUiThread { runCatching { web.evaluateJavascript(s, null) } } }
    private fun lit(x: Any?): String = when (x) { null, Unit -> "null"; is String -> JSONObject.quote(x); is JSONObject, is JSONArray, is Boolean, is Number -> x.toString(); is Map<*, *> -> JSONObject(x).toString(); is List<*> -> JSONArray(x).toString(); else -> JSONObject.quote(x.toString()) }.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")

    @JavascriptInterface fun call(id: Int, what: String, json: String) {
        if (!pool.isShutdown) pool.execute { try { val a = JSONObject(json); val r = run(id, what, a); if (r !== LATER) reply(id, true, r) } catch (e: Throwable) { reply(id, false, e.message ?: e.javaClass.simpleName) } }
    }

    private fun run(id: Int, what: String, a: JSONObject): Any? = when (what) {
        "sql" -> store.query(a.getString("q"), a.optJSONArray("p"))
        "secret.set" -> store.secret(a.getString("k"), a.optString("v"))
        "secret.has" -> store.secret(a.getString("k")) != null
        "info" -> JSONObject().put("version", BuildConfig.VERSION_NAME).put("android", Build.VERSION.SDK_INT).put("model", "${Build.MANUFACTURER} ${Build.MODEL}").put("ram", brain.ram()).put("brainFits", brain.fits()).put("lite", brain.lite()).put("locked", act.locked())
        "perms" -> perms()
        "ask" -> { val need = strings(a.getJSONArray("p")).mapNotNull(::permission).filter { act.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }; if (need.isEmpty()) perms() else { val code = nextCode++; synchronized(waiting) { waiting[code] = { reply(id, true, perms()) } }; act.runOnUiThread { act.requestPermissions(need.toTypedArray(), code) }; LATER } }
        "http" -> net.fetch(a, store) { event("net", JSONObject().put("id", a.optInt("stream")).put("d", it)) }
        "http.stop" -> net.stop(a.getInt("stream"))
        "brain.state" -> brain.state()
        "brain.get" -> brain.download()
        "brain.drop" -> brain.remove()
        "brain.again" -> brain.again()
        "brain.chip" -> brain.chip(a.getBoolean("on"))
        "brain.load" -> brain.load()
        "brain.warm" -> brain.warm(a)
        "brain.ask" -> brain.ask(a) { event("think", JSONObject().put("id", a.optInt("stream")).put("d", it)) }
        "brain.order" -> brain.order(a)
        "brain.stop" -> brain.stop()
        "hear" -> { voice.listen(a.optString("lang", "en-US"), a.optBoolean("offline")); true }
        "hear.stop" -> { voice.stopListening(); true }
        "hear.can" -> voice.canHear()
        "ear.get" -> voice.ear.download(a.getString("lang"))
        "ear.drop" -> voice.ear.remove(a.getString("lang"))
        "say" -> { voice.speak(a.getString("text"), a.optString("lang", "en-US"), a.optInt("n")); true }
        "say.stop" -> { voice.hush(); true }
        "say.can" -> voice.canSpeak(a.optString("lang", "bn-BD"))
        "wake.set" -> { store.pref("wake", if (a.getBoolean("on")) "1" else ""); if (a.getBoolean("on")) WakeService.start(act) else WakeService.stop(act); WakeService.running }
        "wake.state" -> JSONObject().put("on", store.pref("wake") == "1").put("running", WakeService.running)
        "pet" -> { if (a.has("on")) { store.pref("pet", if (a.getBoolean("on")) "1" else ""); if (a.getBoolean("on")) PetService.start(act) else PetService.stop(act) }; JSONObject().put("on", store.pref("pet") == "1").put("over", android.provider.Settings.canDrawOverlays(act)).put("running", PetService.running) }
        "pet.say" -> { PetService.say(a.getString("s")); true }
        "update.state" -> Updates.state(act)
        "update.check" -> Updates.check(act, false)
        "update.auto" -> { store.pref("noUpdates", if (a.getBoolean("on")) "" else "1"); Updates.plan(act); Updates.look(act.applicationContext); true }
        "update.get" -> Updates.install(act)
        "unlock.done" -> { act.runOnUiThread { act.hideFromLock() }; true }
        "reminders" -> { Alarms.plan(act); true }
        else -> phone.run(what, a)
    }

    private fun strings(x: JSONArray) = (0 until x.length()).map { x.getString(it) }
    private fun permission(n: String) = when (n) { "mic" -> Manifest.permission.RECORD_AUDIO; "contacts" -> Manifest.permission.READ_CONTACTS; "call" -> Manifest.permission.CALL_PHONE; "note" -> if (Build.VERSION.SDK_INT >= 33) Manifest.permission.POST_NOTIFICATIONS else null; else -> null }
    private fun perms() = JSONObject().apply { for (n in listOf("mic", "contacts", "call", "note")) put(n, permission(n)?.let { act.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED } ?: true); put("over", android.provider.Settings.canDrawOverlays(act)); put("battery", act.getSystemService(android.os.PowerManager::class.java).isIgnoringBatteryOptimizations(act.packageName)) }
    fun permissionsAnswered(code: Int) { synchronized(waiting) { waiting.remove(code) }?.invoke() }
    fun close() { voice.close(); pool.shutdownNow() }

    companion object { val LATER = Any() }
}
