package com.amir.heer

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.net.Uri
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineNemoEncDecCtcModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import org.json.JSONObject
import java.io.File
import kotlin.concurrent.thread
import kotlin.math.sqrt

/** Private hearing: speech becomes text on this phone, and no sound leaves it. One small download for each language. */
class Ear private constructor(private val ctx: Context) {
    class Pack(val repo: String, val size: Long, val tokens: Long)
    private val dir = File(ctx.getExternalFilesDir(null) ?: ctx.filesDir, "ear")
    private val dm = ctx.getSystemService(DownloadManager::class.java)
    private val store = Store.get(ctx)
    private var rec: OfflineRecognizer? = null
    private var recLang = ""
    @Volatile private var turn = 0

    private fun f(k: String, n: String) = File(dir, "$k-$n")
    fun ready(k: String) = PACKS[k]!!.let { f(k, "model.int8.onnx").length() == it.size && f(k, "tokens.txt").length() == it.tokens }
    fun state(k: String): JSONObject { val o = JSONObject().put("ready", ready(k)).put("size", PACKS[k]!!.size); if (!ready(k)) store.pref("ear.$k")?.toLongOrNull()?.let { id -> dm.query(DownloadManager.Query().setFilterById(id)).use { c -> if (c.moveToFirst()) { val s = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)); o.put("done", c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))).put("getting", s == DownloadManager.STATUS_RUNNING || s == DownloadManager.STATUS_PENDING || s == DownloadManager.STATUS_PAUSED).put("failed", s == DownloadManager.STATUS_FAILED) } } }; return o }
    fun download(k: String): JSONObject {
        if (ready(k) || state(k).optBoolean("getting")) return state(k); val p = PACKS[k]!!; dir.mkdirs()
        for (n in listOf("tokens.txt", "model.int8.onnx")) { f(k, n).delete(); val id = dm.enqueue(DownloadManager.Request(Uri.parse("https://huggingface.co/${p.repo}/$n")).setTitle(if (k == "bn") "Heer: hearing Bangla" else "Heer: hearing English").setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE).setAllowedOverRoaming(false).setDestinationInExternalFilesDir(ctx, null, "ear/$k-$n")); store.pref("ear.$k", id.toString()) }
        return state(k)
    }
    fun remove(k: String): JSONObject { stop(); if (recLang == k) { rec?.release(); rec = null; recLang = "" }; for (n in listOf("tokens.txt", "model.int8.onnx")) f(k, n).delete(); return state(k) }

    @Synchronized private fun engine(k: String): OfflineRecognizer { if (recLang == k) rec?.let { return it }; rec?.release(); rec = null
        val c = OfflineRecognizerConfig(modelConfig = OfflineModelConfig(nemo = OfflineNemoEncDecCtcModelConfig(model = f(k, "model.int8.onnx").path), tokens = f(k, "tokens.txt").path, numThreads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(1, 4), modelType = "nemo_ctc"))
        return OfflineRecognizer(null, c).also { rec = it; recLang = k } }
    /** Gives the memory back. */
    @Synchronized fun free() { rec?.release(); rec = null; recLang = "" }
    /** For the test: a sound becomes text. */
    @Synchronized fun read(k: String, x: FloatArray): String { val e = engine(k); val s = e.createStream(); try { s.acceptWaveform(x, RATE); e.decode(s); return e.getResult(s).text.trim() } finally { s.release() } }

    @SuppressLint("MissingPermission")
    fun listen(k: String, level: (Float) -> Unit, ready: () -> Unit, end: (String, String?) -> Unit) {
        val me = ++turn
        thread(name = "ear") {
            val warm = thread { runCatching { engine(k) } }; var mic: AudioRecord? = null
            try {
                val n = maxOf(AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), 6400)
                mic = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, n * 2); if (mic.state != AudioRecord.STATE_INITIALIZED) { end("", "busy"); return@thread }
                mic.startRecording(); ready()
                val buf = ShortArray(FRAME); val all = ArrayList<FloatArray>(); val t = Talk(); var last = 0
                while (me == turn) { val r = mic.read(buf, 0, FRAME); if (r <= 0) { end("", "busy"); return@thread }; val x = FloatArray(r) { buf[it] / 32768f }; all.add(x); val e = t.add(x); if (++last % 3 == 0) level((sqrt(e) * 9).coerceAtMost(1f)); if (t.done || (!t.spoke && all.size > 130) || all.size > 500) break }
                if (me != turn) return@thread; mic.stop(); if (!t.spoke) { end("", "quiet"); return@thread }
                val from = (t.start - 6).coerceAtLeast(0); val part = all.subList(from, all.size); val x = FloatArray(part.sumOf { it.size }); var i = 0; for (p in part) { p.copyInto(x, i); i += p.size }
                warm.join(); val text = read(k, x); if (me == turn) end(text, if (text.isBlank()) "quiet" else null)
            } catch (e: Throwable) { if (me == turn) end("", if (e is SecurityException) "permission" else "error") } finally { runCatching { mic?.release() } }
        }
    }
    fun stop() { turn++ }

    /** Knows when somebody starts and stops talking: louder than the room, with a pause at the end. */
    class Talk { private var room = 1e-5f; private var loud = 0; private var calm = 0; private var i = 0; var spoke = false; var start = 0; var done = false
        fun add(x: FloatArray): Float { var s = 0f; for (v in x) s += v * v; s /= x.size; i++
            val talk = s > maxOf(room * 6, 3e-6f); if (!talk) room += (s - room) * (if (s < room) .4f else .05f); if (talk) { loud++; calm = 0; if (loud >= 3 && !spoke) { spoke = true; start = i - loud } } else { calm++; if (calm > 2) loud = 0 }
            if (spoke && calm >= 14) done = true; return s } }

    companion object { const val RATE = 16000; const val FRAME = 960
        val PACKS = mapOf("bn" to Pack("Sporer/sherpa-onnx-nemo-fastconformer-ctc-bn-int8/resolve/main", 138068943L, 15835L), "en" to Pack("csukuangfj/sherpa-onnx-nemo-ctc-en-conformer-small/resolve/main", 46419854L, 11611L))
        @Volatile private var one: Ear? = null; fun get(c: Context) = one ?: synchronized(this) { one ?: Ear(c.applicationContext).also { one = it } } }
}
