package com.amir.heer

import android.content.Intent
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Runs on a real or virtual phone. */
@RunWith(AndroidJUnit4::class)
class HeerTest {
    private val ins = InstrumentationRegistry.getInstrumentation(); private val c = ins.targetContext

    @Test fun hearsHerNameAndNothingElse() {
        val name = NameEar(c); var yes = 0; var all = 0; var wrong = 0
        for (f in ins.context.assets.list("sound")!!.sorted()) {
            val b = ins.context.assets.open("sound/$f").readBytes(); val s = ShortArray(b.size / 2).also { ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(it) }
            name.reset(); var hit = false; val x = ShortArray(NameEar.STEP); for (i in 0..(s.size / NameEar.STEP - 1)) { s.copyInto(x, 0, i * NameEar.STEP, (i + 1) * NameEar.STEP); hit = name.add(x) || hit }
            if (f.startsWith("heer")) { all++; if (hit) yes++ } else if (hit) wrong++
        }
        val t = SystemClock.elapsedRealtime(); val x = ShortArray(NameEar.STEP) { ((it % 60) * 200).toShort() }; repeat(100) { name.score(x) }
        android.util.Log.i("HeerTest", "name $yes/$all, wrong $wrong, ${(SystemClock.elapsedRealtime() - t) / 100.0} ms for 80 ms of sound"); name.close()
        assertTrue("heard $yes of $all", yes >= all * 8 / 10); assertEquals(0, wrong)
    }

    @Test fun keepsAndLocks() {
        val s = Store.get(c); s.query("DELETE FROM memory", null); s.query("INSERT INTO memory(ts,fact) VALUES(?,?)", JSONArray().put(1).put("it's ' \"fine\" বাংলা")); assertEquals("it's ' \"fine\" বাংলা", (s.query("SELECT fact FROM memory WHERE ts=?", JSONArray().put(1)) as JSONArray).getJSONObject(0).getString("fact")); s.query("DELETE FROM memory", null)
        s.secret("gemini", "abc"); assertEquals("abc", s.secret("gemini")); assertTrue(runCatching { s.query("SELECT * FROM secrets", null) }.isFailure); s.secret("gemini", ""); assertEquals(null, s.secret("gemini"))
    }

    @Test fun opens() {
        val a = ins.startActivitySync(Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        fun js(q: String): String { var r = ""; val l = CountDownLatch(1); a.runOnUiThread { a.web.evaluateJavascript(q) { r = it; l.countDown() } }; l.await(20, TimeUnit.SECONDS); return r }
        val end = SystemClock.elapsedRealtime() + 90000; while (js("window.HeerReady===true") != "true" && SystemClock.elapsedRealtime() < end) Thread.sleep(500)
        assertEquals("true", js("window.HeerReady===true")); assertEquals("true", js("!document.getElementById('ob').hidden"))
        js("(async()=>{const H=await import('https://appassets.androidplatform.net/core.js');await H.setPref('ready',1);await H.setPref('religion','islam');location.reload()})()")
        fun until(q: String) { val t = SystemClock.elapsedRealtime() + 60000; while (js("!!($q)") != "true" && SystemClock.elapsedRealtime() < t) Thread.sleep(500); assertEquals(js("document.body.className+' '+document.querySelectorAll('#dial button').length+' '+document.querySelectorAll('.m.a').length"), "true", js("!!($q)")) }
        until("window.HeerReady&&document.getElementById('ob').hidden&&document.querySelectorAll('#dial button').length===7")
        js("document.getElementById('q').value='what time is it';document.getElementById('f').requestSubmit()"); until("document.querySelector('.m.a')?.textContent.includes('It is ')"); assertTrue(js("document.querySelector('.m.a')?.textContent").contains("It is "))
        js("document.getElementById('q').value='volume 40';document.getElementById('f').requestSubmit()"); until("document.querySelectorAll('.m.a').length>1&&[...document.querySelectorAll('.m.a')].at(-1).textContent.includes('40')"); assertTrue(js("[...document.querySelectorAll('.m.a')].at(-1).textContent"), js("[...document.querySelectorAll('.m.a')].at(-1).textContent").contains("Volume is at"))
        val p = ins.uiAutomation; fun shot(n: String) { ins.waitForIdleSync(); Thread.sleep(800); p.takeScreenshot()?.let { b -> java.io.File(c.getExternalFilesDir(null), "$n.png").outputStream().use { b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it) } } }
        shot("chat"); for ((i, n) in listOf(1 to "prayer", 6 to "settings")) { js("document.querySelectorAll('#dial button')[$i].click()"); Thread.sleep(1500); shot(n) }
    }
}
