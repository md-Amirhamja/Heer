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
        js("(async()=>{const H=window.HeerCore;await H.setPref('ready',1);await H.setPref('religion','islam');location.reload()})()")
        fun until(q: String) { val t = SystemClock.elapsedRealtime() + 60000; while (js("!!($q)") != "true" && SystemClock.elapsedRealtime() < t) Thread.sleep(500); assertEquals(js("document.body.className+' '+document.querySelectorAll('#dial button').length+' '+document.querySelectorAll('.m.a').length"), "true", js("!!($q)")) }
        until("window.HeerReady&&document.getElementById('ob').hidden&&document.querySelectorAll('#dial button').length===7")
        js("document.getElementById('q').value='what time is it';document.getElementById('go').click()"); until("document.querySelector('.m.a')?.textContent.includes('It is ')"); assertTrue(js("document.querySelector('.m.a')?.textContent").contains("It is "))
        js("document.getElementById('q').value='volume 40';document.getElementById('go').click()"); until("document.querySelectorAll('.m.a').length>1&&[...document.querySelectorAll('.m.a')].slice(-1)[0].textContent.includes('40')"); assertTrue(js("[...document.querySelectorAll('.m.a')].slice(-1)[0].textContent"), js("[...document.querySelectorAll('.m.a')].slice(-1)[0].textContent").contains("Volume is at"))
        val p = ins.uiAutomation; fun shell(q: String) { p.executeShellCommand(q).use { java.io.FileInputStream(it.fileDescriptor).readBytes() } }; fun shot(n: String) { ins.waitForIdleSync(); Thread.sleep(800); p.takeScreenshot()?.let { b -> java.io.File(c.getExternalFilesDir(null), "$n.png").outputStream().use { b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it) } } }
        // Without any brain: a sum, and a question that Wikipedia answers
        js("document.getElementById('q').value='what is 25 x 4';document.getElementById('f').requestSubmit?document.getElementById('f').requestSubmit():document.getElementById('go').click()"); until("[...document.querySelectorAll('.m.a')].slice(-1)[0].textContent.includes('100')")
        js("document.getElementById('q').value='who was Rabindranath Tagore';document.getElementById('go').click()"); until("!document.getElementById('ask').hidden"); android.util.Log.i("HeerTest", "asks first: " + js("document.getElementById('ad').textContent")); js("document.querySelectorAll('#ab button')[1].click()"); until("/Wikipedia/.test([...document.querySelectorAll('.m.a')].slice(-1)[0].textContent)"); android.util.Log.i("HeerTest", "looked up: " + js("[...document.querySelectorAll('.m.a')].slice(-1)[0].textContent"))
        js("document.getElementById('q').value='পদ্মা সেতু কোথায়?';document.getElementById('go').click()"); until("!document.getElementById('ask').hidden"); js("document.querySelectorAll('#ab button')[1].click()"); until("/উৎস/.test([...document.querySelectorAll('.m.a')].slice(-1)[0].textContent)"); android.util.Log.i("HeerTest", "looked up: " + js("[...document.querySelectorAll('.m.a')].slice(-1)[0].textContent"))
        android.util.Log.i("HeerTest", "small phone: ${Brain.get(c).small()}, ram ${Brain.get(c).ram()}, page " + js("navigator.userAgent.match(/Chrome.[0-9]+/)[0]+' '+document.body.className"))
        // Clear of the status bar, and the chat box above the keyboard.
        val xy = IntArray(2); ins.runOnMainSync { a.web.getLocationOnScreen(xy) }; assertTrue("under the status bar: ${xy[1]}", xy[1] >= 40)
        val high = js("innerHeight").toFloat(); shell("settings put secure show_ime_with_hard_keyboard 1")
        val box = js("(()=>{const b=document.getElementById('q').getBoundingClientRect();return (b.left+b.width/2)+'x'+(b.top+b.height/2)})()").trim('"').split("x").map { it.toFloat() * a.resources.displayMetrics.density }
        for (k in 0..5) { // on a slow virtual phone another app may have put a "not responding" box in front
            shell("input tap ${(xy[0] + box[0]).toInt()} ${(xy[1] + box[1]).toInt()}"); var w = 0; while (w++ < 12 && js("innerHeight<$high-150") != "true") Thread.sleep(250); if (js("innerHeight<$high-150") == "true") break
            shell("am force-stop com.google.android.apps.nexuslauncher"); shell("am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS"); Thread.sleep(1500)
        }
        until("innerHeight<$high-150&&document.body.classList.contains('kb')"); Thread.sleep(600)
        assertEquals("true", js("document.getElementById('f').getBoundingClientRect().bottom<=innerHeight&&document.querySelector('header').getBoundingClientRect().top>=0")); shot("keyboard")
        shell("input keyevent 4"); until("innerHeight>=$high-5"); Thread.sleep(500)
        // A new version
        val new = """{"version":"9.9.9","code":999,"url":"https://github.com/md-Amirhamja/Heer/x.apk","sha256":"${"a".repeat(64)}","en":"A test.","bn":"পরীক্ষা"}"""
        Updates.read(new); assertTrue(runCatching { Updates.read(new.replace("github.com/md-Amirhamja", "example.com/x")) }.isFailure)
        Store.get(c).pref("latest", new); Updates.tell(c); Thread.sleep(800); assertTrue("no update notification", c.getSystemService(android.app.NotificationManager::class.java).activeNotifications.any { it.id == 6 })
        shell("cmd statusbar expand-notifications"); Thread.sleep(1500); shot("update-notification"); shell("cmd statusbar collapse"); Thread.sleep(1000)
        // The cat
        shell("appops set com.amir.heer SYSTEM_ALERT_WINDOW allow"); Thread.sleep(500); js("document.getElementById('q').value='show the cat';document.getElementById('go').click()"); until("[...document.querySelectorAll('.m.a')].slice(-1)[0].textContent.includes('your cat')")
        var n = 0; while (!PetService.running && n++ < 40) Thread.sleep(250); assertTrue("no cat", PetService.running); Thread.sleep(4000); shot("cat")
        shot("chat"); for ((i, n) in listOf(1 to "prayer", 6 to "settings")) { js("document.querySelectorAll('#dial button')[$i].click()"); Thread.sleep(2000); shot(n) }
        assertTrue(js("document.getElementById('sheet').textContent").contains("9.9.9")); Store.get(c).pref("latest", ""); Store.get(c).pref("told", "")
    }
}
