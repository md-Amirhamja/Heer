package com.amir.heer

import android.app.ActivityManager
import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Content
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.ExperimentalApi
import com.google.ai.edge.litertlm.Message
import com.google.ai.edge.litertlm.MessageCallback
import com.google.ai.edge.litertlm.OpenApiTool
import com.google.ai.edge.litertlm.SamplerConfig
import com.google.ai.edge.litertlm.ThinkingConfig
import com.google.ai.edge.litertlm.ToolCall
import com.google.ai.edge.litertlm.tool
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.CountDownLatch

@OptIn(ExperimentalApi::class)
/** The offline brain: Gemma 4 E2B by Google (Apache 2.0), running on this phone. */
class Brain private constructor(private val ctx: Context) {
    private val dir = File(ctx.getExternalFilesDir(null) ?: ctx.filesDir, "brain").apply { mkdirs() }
    private val file = File(dir, NAME)
    private val dm = ctx.getSystemService(DownloadManager::class.java)
    private val store = Store.get(ctx)
    private var engine: Engine? = null
    private var talk: Conversation? = null
    private var talkKey = ""
    @Volatile var gpu = false; private set
    @Volatile private var loading = false

    fun ram(): Double { val m = ActivityManager.MemoryInfo(); ctx.getSystemService(ActivityManager::class.java).getMemoryInfo(m); return Math.round(m.totalMem / 1e8) / 10.0 }
    fun fits() = Build.SUPPORTED_64_BIT_ABIS.isNotEmpty() && ram() >= 5.4
    private fun whole() = file.exists() && file.length() == SIZE

    fun state(): JSONObject {
        val o = JSONObject().put("fits", fits()).put("size", SIZE).put("ready", whole()).put("loaded", engine != null).put("loading", loading).put("gpu", gpu).put("first", store.pref("first")?.toLongOrNull() ?: 0)
        val id = store.pref("dl")?.toLongOrNull() ?: return o; if (whole()) return o
        dm.query(DownloadManager.Query().setFilterById(id)).use { c -> if (c.moveToFirst()) { val s = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)); o.put("done", c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))); o.put("getting", s == DownloadManager.STATUS_RUNNING || s == DownloadManager.STATUS_PENDING || s == DownloadManager.STATUS_PAUSED).put("waiting", s == DownloadManager.STATUS_PAUSED).put("failed", s == DownloadManager.STATUS_FAILED) } }
        return o
    }
    /** Android's own download service carries on when the app is closed or the internet drops. */
    fun download(): JSONObject {
        if (whole() || state().optBoolean("getting")) return state()
        if (dir.usableSpace < SIZE + 700_000_000L) error("Not enough free space. This needs about 3.2 GB free.")
        store.pref("dl")?.toLongOrNull()?.let { dm.remove(it) }; file.delete()
        val id = dm.enqueue(DownloadManager.Request(Uri.parse(URL)).setTitle("Heer's offline brain").setDescription("2.6 GB").setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE).setAllowedOverMetered(true).setAllowedOverRoaming(false).setDestinationInExternalFilesDir(ctx, null, "brain/$NAME"))
        store.pref("dl", id.toString()); return state()
    }
    fun remove(): JSONObject { close(); store.pref("dl")?.toLongOrNull()?.let { dm.remove(it) }; store.pref("dl", ""); file.delete(); return state() }

    @Synchronized fun load(): JSONObject {
        if (engine != null) return state(); if (!whole()) error("My offline brain is not downloaded yet.")
        loading = true
        try {
            val room = if (ram() >= 7.2) 8192 else 4096
            // The graphics chip is usually several times faster. After a crash with it, or if it was slow on this phone, the processor does the work.
            val slow = (store.pref("rate.gpu")?.toFloatOrNull() ?: 99f) < 14f; val better = (store.pref("rate.cpu")?.toFloatOrNull() ?: 99f) > (store.pref("rate.gpu")?.toFloatOrNull() ?: 99f)
            if (store.pref("gpuTry") == "1") { store.pref("gpuTry", ""); if (store.pref("fast") != "off") store.pref("fast", "off") else store.pref("gpuOff", "1") }
            val tries = if (store.pref("gpuOff") == "1" || slow && better) listOf(false, true) else listOf(true, false); var last: Throwable? = null
            val cache = File(ctx.noBackupFilesDir, "brain").apply { mkdirs() }.path // kept, so the graphics chip is prepared only once
            for (g in tries) try { if (g) store.pref("gpuTry", "1"); val e = Engine(EngineConfig(modelPath = file.path, backend = if (g) Backend.GPU() else Backend.CPU(), maxNumTokens = room, cacheDir = cache)); e.initialize(); engine = e; gpu = g; break } catch (e: Throwable) { last = e; if (g) store.pref("gpuTry", "") }
            if (engine == null) throw last ?: IllegalStateException("The offline brain did not start.")
            return state()
        } finally { loading = false }
    }

    /** Opens the talk {key, system, history, tools} and reads it through, so the first answer does not have to wait for that. */
    @Synchronized fun warm(a: JSONObject): Boolean { if (!whole()) return false; load(); if (talk == null || a.getString("key") != talkKey) begin(a); store.pref("gpuTry", ""); return true }
    private fun begin(a: JSONObject) {
        talk?.close(); talk = null; talkKey = ""
        fun make(fast: Boolean) = engine!!.createConversation(ConversationConfig(systemInstruction = Contents.of(a.getString("system")), initialMessages = messages(a.getJSONArray("history")), tools = tools(a.optJSONArray("tools")), samplerConfig = SamplerConfig(topK = 40, topP = 0.95, temperature = 0.3), automaticToolCalling = false, prefillPrefaceOnInit = true, enableSpeculativeDecoding = if (fast) true else null))
        val fast = gpu && store.pref("fast") != "off" // guesses several words at once on the graphics chip
        talk = if (fast) runCatching { make(true) }.getOrElse { store.pref("fast", "off"); make(false) } else make(false); talkKey = a.getString("key")
    }

    /** {key, system, history, tools, input, think}. The same key continues the talk, so she does not read everything again. */
    @Synchronized fun ask(a: JSONObject, part: (String) -> Unit): JSONObject {
        val t0 = SystemClock.elapsedRealtime(); var t1 = 0L
        load(); val key = a.getString("key"); val full = (talk?.getTokenCount() ?: 0) > (if (ram() >= 7.2) 6000 else 2700)
        if (talk == null || key != talkKey || full) {
            if (full && key == talkKey) { talkKey = ""; return JSONObject().put("again", true) }
            begin(a)
        }
        val said = StringBuilder(); val calls = JSONArray(); val end = CountDownLatch(1); var bad: Throwable? = null
        talk!!.sendMessageStream(message(a.getJSONObject("input")), object : MessageCallback {
            override fun onMessage(message: Message) {
                val t = message.contents.contents.filterIsInstance<Content.Text>().joinToString("") { it.text }; if (t.isNotEmpty()) { if (t1 == 0L) t1 = SystemClock.elapsedRealtime(); said.append(t); part(t) }
                for (c in message.toolCalls) calls.put(JSONObject().put("name", c.name).put("args", JSONObject(c.arguments)))
            }
            override fun onDone() = end.countDown()
            override fun onError(throwable: Throwable) { bad = throwable; end.countDown() }
        }, thinkingConfig = ThinkingConfig(a.optBoolean("think"), 600))
        end.await(); store.pref("gpuTry", ""); bad?.let { talkKey = ""; throw it }
        if (t1 > 0 && !a.optBoolean("think")) { store.pref("first", (t1 - t0).toString()); val ms = SystemClock.elapsedRealtime() - t1; if (said.length > 80 && ms > 300) store.pref(if (gpu) "rate.gpu" else "rate.cpu", (said.length * 1000f / ms).toString()) }
        return JSONObject().put("content", said.toString()).put("calls", calls)
    }
    fun stop(): Boolean { runCatching { talk?.cancelProcess() }; talkKey = ""; return true }
    @Synchronized fun close() { runCatching { talk?.close() }; runCatching { engine?.close() }; talk = null; engine = null; talkKey = "" }

    private fun messages(h: JSONArray) = (0 until h.length()).map { message(h.getJSONObject(it)) }
    private fun message(m: JSONObject): Message = when (m.getString("role")) {
        "user" -> Message.user(m.getString("content"))
        "tool" -> Message.tool(Contents.of(m.getJSONArray("results").let { r -> (0 until r.length()).map { i -> r.getJSONObject(i).let { Content.ToolResponse(it.getString("name"), it.getString("content")) } } }))
        else -> { val c = m.optJSONArray("calls"); if (c == null || c.length() == 0) Message.model(m.getString("content")) else Message.model(Contents.of(m.optString("content")), (0 until c.length()).map { i -> c.getJSONObject(i).let { ToolCall(it.getString("name"), map(it.optJSONObject("args") ?: JSONObject())) } }) }
    }
    private fun map(o: JSONObject): Map<String, Any?> = o.keys().asSequence().associateWith { k -> o.get(k).let { if (it is JSONObject) map(it) else if (it == JSONObject.NULL) null else it } }
    private fun tools(t: JSONArray?) = (0 until (t?.length() ?: 0)).map { i -> val d = t!!.getJSONObject(i).toString(); tool(object : OpenApiTool { override fun getToolDescriptionJsonString() = d; override fun execute(paramsJsonString: String) = "" }) }

    companion object {
        const val NAME = "gemma-4-E2B-it.litertlm"; const val SIZE = 2_481_831_936L
        const val URL = "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/c6a1202a829ddd234650c1adaebfa7215c935c8b/$NAME"
        @Volatile private var one: Brain? = null
        fun get(c: Context) = one ?: synchronized(this) { one ?: Brain(c.applicationContext).also { one = it } }
    }
}
