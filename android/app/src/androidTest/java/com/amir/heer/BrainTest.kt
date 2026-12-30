package com.amir.heer

import android.content.Intent
import android.os.Debug
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

/** The real offline brain on a phone: does she answer, let go of the memory, and stop herself when a phone cannot carry her? Only with -e brain yes, because it needs the 2.5 GB file. */
@RunWith(AndroidJUnit4::class)
class BrainTest {
    @Test fun thinksAndLetsGo() {
        if (InstrumentationRegistry.getArguments().getString("brain") != "yes") return
        val ins = InstrumentationRegistry.getInstrumentation(); val c = ins.targetContext; val b = Brain.get(c); val s = Store.get(c)
        fun say(x: String) { Log.i("BrainTest", x) }
        fun mb(): Int { val m = Debug.MemoryInfo(); Debug.getMemoryInfo(m); return m.totalPrivateDirty / 1024 }
        val a = ins.startActivitySync(Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        assertTrue(b.state().toString(), b.state().getBoolean("ready")); say("before ${mb()} MB, ram ${b.ram()}")
        val q = JSONObject().put("key", "t").put("system", "You are Heer, a helpful assistant.").put("history", JSONArray()).put("tools", JSONArray())
        val am = c.getSystemService(android.app.ActivityManager::class.java)
        fun left(): String { val m = android.app.ActivityManager.MemoryInfo(); am.getMemoryInfo(m); return "${m.availMem / 1048576} MB free, low ${m.lowMemory}" }
        say("start: ${left()}")
        assertTrue(b.warm(q)); say("warm ${mb()} MB, graphics chip ${b.gpu}"); assertFalse(b.gpu)
        var parts = 0; val r = b.ask(JSONObject(q.toString()).put("input", JSONObject().put("role", "user").put("content", "What is the capital of Bangladesh? One word.")).put("think", false)) { parts++ }
        say("answer ${r.getString("content")} after ${s.pref("first")} ms, ${mb()} MB, ${left()}"); assertTrue(r.toString(), r.getString("content").contains("Dhaka")); assertEquals("0", s.pref("falls")); assertEquals("", s.pref("busy"))
        val js = a; fun page(x: String): String { var r = ""; val w = java.util.concurrent.CountDownLatch(1); js.runOnUiThread { js.web.evaluateJavascript(x) { r = it; w.countDown() } }; w.await(20, java.util.concurrent.TimeUnit.SECONDS); return r }
        s.pref("ready", "1"); page("location.reload()"); Thread.sleep(3000); var k = 0; while (page("window.HeerReady===true") != "true" && k++ < 60) Thread.sleep(500); Thread.sleep(25000) // she reads her two short talks
        for ((ask, want) in listOf("it is too dark in here, I need some light" to "torch", "I can barely hear this, more sound please" to "olume", "I have 3 boxes with 12 pens each and I give away 17 pens. How many are left?" to "19", "মন ভালো করার মতো কিছু বাজাও" to "")) {
            val n = page("document.querySelectorAll('.m.a').length"); val t0 = android.os.SystemClock.elapsedRealtime(); page("document.getElementById('q').value=${JSONObject.quote(ask)};document.getElementById('go').click()"); k = 0
            while (page("document.querySelectorAll('.m.a').length>$n&&!document.body.classList.contains('busy')") != "true" && k++ < 300) Thread.sleep(100)
            val got = page("[...document.querySelectorAll('.m.a')].slice(-1)[0].textContent"); say("order (brain ${s.pref("order")} ms) in ${android.os.SystemClock.elapsedRealtime() - t0} ms: $ask -> $got"); ins.runOnMainSync { a.startActivity(Intent(a, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)) }; Thread.sleep(4000)
            assertTrue("$ask -> $got", got.contains(want))
        }
        val t = android.os.SystemClock.elapsedRealtime(); val l = b.ask(JSONObject(q.toString()).put("input", JSONObject().put("role", "user").put("content", "আমার মন খারাপ। দুই বাক্যে কিছু বলো।")).put("think", false)) {}.getString("content"); say("bangla: $l in ${android.os.SystemClock.elapsedRealtime() - t} ms, ${left()}")
        ins.runOnMainSync { a.moveTaskToBack(true) }; Thread.sleep(55000); assertFalse("still in memory", b.state().getBoolean("loaded")); say("away ${mb()} MB")
        assertTrue(b.ask(JSONObject(q.toString()).put("input", JSONObject().put("role", "user").put("content", "Say the word blue.")).put("think", false)) {}.getString("content").lowercase().contains("blue"))
        s.pref("falls", "2"); assertTrue(b.state().getBoolean("resting")); assertFalse(b.warm(q)); assertTrue(runCatching { b.close(); b.load() }.isFailure); b.again(); assertFalse(b.state().getBoolean("resting")); say("done")
    }
}
