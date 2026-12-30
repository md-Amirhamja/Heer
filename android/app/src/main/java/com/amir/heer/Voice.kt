package com.amir.heer

import android.content.Intent
import android.media.AudioAttributes
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import org.json.JSONObject
import java.util.Locale

/** Hearing and speaking. Private hearing (Ear) is used when its files are on the phone; otherwise the phone's own speech service. */
class Voice(private val b: Bridge) : RecognitionListener, UtteranceProgressListener() {
    private val act = b.act
    private val ui = Handler(Looper.getMainLooper())
    private var rec: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsOk = false
    private val later = ArrayList<() -> Unit>()
    private var lang = "en-US"
    private var preferOffline = true
    private var retried = false
    @Volatile private var hearing = false
    val ear = Ear.get(act)

    init { ui.post { tts = TextToSpeech(act) { s -> ttsOk = s == TextToSpeech.SUCCESS; if (ttsOk) { tts?.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()); tts?.setOnUtteranceProgressListener(this); synchronized(later) { later.toList().also { later.clear() } }.forEach { it() } } else b.event("said", JSONObject().put("n", -1).put("error", "no voice")) } } }

    fun canHear() = JSONObject().put("system", SpeechRecognizer.isRecognitionAvailable(act)).put("en", ear.state("en")).put("bn", ear.state("bn"))

    fun listen(l: String, offline: Boolean) { lang = l; preferOffline = offline; retried = false; hearing = true; WakeService.pause(true); hush()
        val k = if (l.startsWith("bn")) "bn" else "en"
        if (ear.ready(k)) ear.listen(k, { lv -> b.event("level", lv) }, { b.event("hearing", true) }) { text, err -> hearing = false; if (err != null) b.event("heard", JSONObject().put("error", err)) else b.event("heard", JSONObject().put("text", text).put("final", true)) }
        else ui.post(::system)
    }
    private fun system() {
        // Without your yes, only a recogniser that Android guarantees to stay on the phone.
        val free = Store.get(act).pref("hearnet") == "1"; val inside = android.os.Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(act)
        if (!free && !inside) { fail("private"); return }
        if (free && !SpeechRecognizer.isRecognitionAvailable(act)) { fail("none"); return }
        rec?.destroy(); rec = (if (!free && android.os.Build.VERSION.SDK_INT >= 31) SpeechRecognizer.createOnDeviceSpeechRecognizer(act) else SpeechRecognizer.createSpeechRecognizer(act)).also { it.setRecognitionListener(this)
            it.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang).putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, preferOffline).putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.packageName)) }
    }
    fun stopListening() { hearing = false; ear.stop(); ui.post { rec?.cancel() }; WakeService.pause(false) }
    private fun fail(why: String) { hearing = false; b.event("heard", JSONObject().put("error", why)) }

    override fun onReadyForSpeech(p: Bundle?) = b.event("hearing", true)
    override fun onRmsChanged(v: Float) = b.event("level", ((v + 2) / 12).coerceIn(0f, 1f))
    override fun onPartialResults(r: Bundle?) { r?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.takeIf { it.isNotBlank() }?.let { b.event("heard", JSONObject().put("text", it).put("final", false)) } }
    override fun onResults(r: Bundle?) { hearing = false; val t = r?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty(); if (t.isBlank()) fail("quiet") else b.event("heard", JSONObject().put("text", t).put("final", true)) }
    override fun onError(e: Int) {
        if (!hearing) return
        if (Store.get(act).pref("hearnet") != "1" && (e in 10..14 || e == SpeechRecognizer.ERROR_SERVER || e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_CLIENT)) { fail("private"); return }
        // 12 and 13: this language is not on the phone. Ask again without the offline wish.
        if ((e == 12 || e == 13 || e == SpeechRecognizer.ERROR_SERVER) && preferOffline && !retried) { retried = true; preferOffline = false; ui.post(::system); return }
        fail(when (e) { SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "quiet"; SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "permission"; SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "network"; 12, 13 -> "language"; SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "busy"; else -> "error $e" })
    }
    override fun onBeginningOfSpeech() {}
    override fun onBufferReceived(x: ByteArray?) {}
    override fun onEndOfSpeech() = b.event("hearing", false)
    override fun onEvent(t: Int, p: Bundle?) {}

    private fun whenReady(f: () -> Unit) { if (ttsOk) f() else synchronized(later) { later.add(f) } }
    fun canSpeak(l: String): Boolean = ttsOk && (tts?.isLanguageAvailable(Locale.forLanguageTag(l)) ?: -2) >= TextToSpeech.LANG_AVAILABLE
    fun speak(text: String, l: String, n: Int) = whenReady {
        val t = tts ?: return@whenReady; val loc = Locale.forLanguageTag(l)
        if (t.isLanguageAvailable(loc) < TextToSpeech.LANG_AVAILABLE) { b.event("said", JSONObject().put("n", n).put("error", "language")); return@whenReady }
        t.language = loc
        // The most natural female voice that works without internet; if the phone names no gender, its own best one.
        runCatching { t.voices?.filter { it.locale.language == loc.language && !it.isNetworkConnectionRequired && "notInstalled" !in it.features }?.maxByOrNull { it.quality + (if (Regex("female|#f|-f-|tpf|sfg|iob|iog|ban-x|bnm").containsMatchIn(it.name.lowercase())) 60 else 0) + (if (it.locale.country == loc.country) 30 else 0) }.let { v -> if (v != null) t.voice = v else if (Store.get(act).pref("web") != "on" && t.voice?.isNetworkConnectionRequired == true) { b.event("said", JSONObject().put("n", n).put("error", "language")); return@whenReady } } }
        t.setSpeechRate(1.02f); t.speak(text, TextToSpeech.QUEUE_ADD, null, n.toString())
    }
    fun hush() { runCatching { tts?.stop() } }
    fun stopAll() { stopListening(); hush() }
    fun close() { stopAll(); ui.post { rec?.destroy(); rec = null; tts?.shutdown(); tts = null } }

    override fun onStart(id: String?) = b.event("saying", id)
    override fun onDone(id: String?) = b.event("said", JSONObject().put("n", id?.toIntOrNull() ?: 0))
    @Deprecated("Deprecated in Java") override fun onError(id: String?) = b.event("said", JSONObject().put("n", id?.toIntOrNull() ?: 0).put("error", "voice"))
}
