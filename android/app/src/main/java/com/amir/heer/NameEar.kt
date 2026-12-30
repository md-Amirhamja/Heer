package com.amir.heer

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import kotlin.math.exp
import kotlin.math.sqrt

/**
 * Knows the sound of "Hey Heer". Sound becomes a small picture (mel), the picture becomes 96 numbers every 80 ms
 * (Google's speech embedding, Apache 2.0), and a tiny network trained only for her name looks at the last 1.3 seconds of them.
 */
class NameEar(c: Context) {
    private val env = OrtEnvironment.getEnvironment()
    private val o = OrtSession.SessionOptions().apply { setIntraOpNumThreads(1); setInterOpNumThreads(1); addConfigEntry("session.intra_op.allow_spinning", "0") }
    private val mel = env.createSession(c.assets.open("name/mel.onnx").readBytes(), o)
    private val emb = env.createSession(c.assets.open("name/embedding.onnx").readBytes(), o)
    private val w = c.assets.open("name/heer.bin").readBytes().let { b -> FloatArray(b.size / 4).also { ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(it) } }
    private val sound = FloatArray(STEP + 480); private val pic = FloatArray(196 * 32); private val last = FloatArray(16 * 96)
    private var pics = 0; private var seen = false; private var hits = 0; private var room = 2e4f; private var awake = 0
    private val melIn = mel.inputNames.first(); private val embIn = emb.inputNames.first()

    /** 80 ms of sound. True when her name was just said. */
    fun add(x: ShortArray): Boolean { if (score(x) > LIMIT) hits++ else hits = 0; return hits >= 2 }
    fun score(x: ShortArray): Float {
        System.arraycopy(sound, STEP, sound, 0, 480); var e = 0f; for (i in 0 until STEP) { val v = x[i].toFloat(); sound[480 + i] = v; e += v * v }; e /= STEP
        // Saves battery: in a quiet room only the cheap first step runs.
        val loud = e > maxOf(room * 2.5f, 400f); room += (e - room) * (if (e < room) .3f else .01f); if (loud) awake = 25 else if (awake > 0) awake--
        val m = OnnxTensor.createTensor(env, FloatBuffer.wrap(sound), longArrayOf(1, sound.size.toLong())).use { t -> mel.run(mapOf(melIn to t)).use { r -> (r[0] as OnnxTensor).floatBuffer.let { b -> FloatArray(b.remaining()).also(b::get) } } }
        val n = m.size / 32; System.arraycopy(pic, n * 32, pic, 0, pic.size - n * 32); for (i in m.indices) pic[pic.size - m.size + i] = m[i] / 10f + 2f; pics += n
        if (pics < 76) return 0f; if (awake == 0) { seen = false; return 0f }
        if (seen) { System.arraycopy(last, 96, last, 0, last.size - 96); numbers(15) } else { for (k in 0 until 16) numbers(k); seen = true } // just woken up: read the last second again
        return judge()
    }
    /** The 96 numbers for the picture that ends (15 - k) steps ago. */
    private fun numbers(k: Int) = OnnxTensor.createTensor(env, FloatBuffer.wrap(pic, k * 8 * 32, 76 * 32).slice(), longArrayOf(1, 76, 32, 1)).use { t -> emb.run(mapOf(embIn to t)).use { r -> (r[0] as OnnxTensor).floatBuffer.get(last, k * 96, 96) }; Unit }
    private fun judge(): Float { var p = 0
        fun layer(x: FloatArray, n: Int, norm: Boolean): FloatArray { val y = FloatArray(n); for (i in 0 until n) { var s = 0f; val q = p + i * x.size; for (j in x.indices) s += w[q + j] * x[j]; y[i] = s }; p += n * x.size; for (i in 0 until n) y[i] += w[p + i]; p += n
            if (norm) { var a = 0f; for (v in y) a += v; a /= n; var d = 0f; for (v in y) d += (v - a) * (v - a); val z = sqrt(d / n + 1e-5f); for (i in 0 until n) y[i] = maxOf(0f, (y[i] - a) / z * w[p + i] + w[p + n + i]); p += 2 * n }; return y }
        val h = (w.size).let { t -> if (t == size(64)) 64 else if (t == size(96)) 96 else 128 }; val v = layer(layer(layer(last, h, true), h, true), 1, false)[0]; return 1f / (1f + exp(-v)) }
    private fun size(h: Int) = 1536 * h + h + 2 * h + h * h + h + 2 * h + h + 1
    fun reset() { sound.fill(0f); pic.fill(0f); last.fill(0f); pics = 0; seen = false; hits = 0; awake = 0 }
    fun close() { mel.close(); emb.close() }
    companion object { const val STEP = 1280; const val LIMIT = 0.93f }
}
