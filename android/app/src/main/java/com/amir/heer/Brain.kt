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
    private var lane: Conversation? = null
    @Volatile var gpu = false; private set
    @Volatile private var loading = false

    /* ---- the phone comes first ----
       A heavy brain must never take the whole phone down: the graphics chip (which also draws the screen) is used only if you turn it on,
       she lets go of the memory when you leave the app or when the phone runs short, and she stops by herself if the phone or the app went down twice while she was thinking. */
    private val main = android.os.Handler(android.os.Looper.getMainLooper())
    private val sleep = Runnable { kotlin.concurrent.thread(name = "brain-sleep") { close(); Ear.get(ctx).free() } }
    @Volatile private var work = 0
    init { if (store.pref("busy") == "1") { store.pref("busy", ""); store.pref("falls", ((store.pref("falls")?.toIntOrNull() ?: 0) + 1).toString()); store.pref("gpuOn", "") } }
    private fun resting() = (store.pref("falls")?.toIntOrNull() ?: 0) >= 2
    fun again(): JSONObject { store.pref("falls", "0"); return state() }
    fun chip(on: Boolean): JSONObject { store.pref("gpuOn", if (on) "1" else ""); close(); return state() }
    private fun memory() = ActivityManager.MemoryInfo().also { ctx.getSystemService(ActivityManager::class.java).getMemoryInfo(it) }
    private fun tight() = memory().let { it.lowMemory || it.availMem < (if (tiny()) 450_000_000L else 1_100_000_000L) }
    fun away() { main.removeCallbacks(sleep); main.postDelayed(sleep, 45_000) }
    fun back() = main.removeCallbacks(sleep)
    fun short() { if (work == 0) main.post(sleep) }
    private inline fun <T> careful(f: () -> T): T { store.pref("busy", "1"); work++; try { return f() } finally { work--; store.pref("busy", "") } }

    fun ram(): Double { val m = ActivityManager.MemoryInfo(); ctx.getSystemService(ActivityManager::class.java).getMemoryInfo(m); return Math.round(m.totalMem / 1e8) / 10.0 }
    fun fits() = android.os.Process.is64Bit() && ram() >= 2.6
    private fun tiny() = ram() < 5.4
    /** A small phone: fewer moving things, less memory. The user can change it in Settings. */
    fun small() = ctx.getSystemService(ActivityManager::class.java).isLowRamDevice || ram() < 4.6 || !android.os.Process.is64Bit() || Runtime.getRuntime().availableProcessors() < 6
    fun lite() = when (store.pref("lite")) { "on" -> true; "off" -> false; else -> small() }
    private fun whole() = android.os.Process.is64Bit() && file.exists() && file.length() == SIZE

    fun state(): JSONObject {
        val o = JSONObject().put("fits", fits()).put("size", SIZE).put("ready", whole()).put("loaded", engine != null).put("loading", loading).put("gpu", gpu).put("chip", store.pref("gpuOn") == "1").put("resting", resting()).put("first", store.pref("first")?.toLongOrNull() ?: 0)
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
        if (resting()) error("My offline brain was too heavy for this phone, so I turned it off. You can use an online brain in Settings, or try again there.")
        if (tight()) error("The phone is short of memory now. Close some other apps and ask me again.")
        loading = true
        try {
            val room = if (ram() >= 11) 8192 else if (tiny()) 1536 else 4096; val cores = Runtime.getRuntime().availableProcessors()
            val tries = if (store.pref("gpuOn") == "1") listOf(true, false) else listOf(false); var last: Throwable? = null
            val cache = File(ctx.noBackupFilesDir, "brain").apply { mkdirs() }.path
            // Half of the processor stays free for the phone itself.
            for (g in tries) try { val e = Engine(EngineConfig(modelPath = file.path, backend = if (g) Backend.GPU() else Backend.CPU((cores / 2).coerceIn(2, 4)), maxNumTokens = room, cacheDir = cache)); e.initialize(); engine = e; gpu = g; break } catch (e: Throwable) { last = e }
            if (engine == null) throw last ?: IllegalStateException("The offline brain did not start.")
            return state()
        } finally { loading = false }
    }

    /** Opens the talk {key, system, history, tools} and reads it through, so the first answer does not have to wait for that. */
    @Synchronized fun warm(a: JSONObject): Boolean { if (!whole() || resting() || engine == null && tight()) return false; careful { load(); if (talk == null || a.getString("key") != talkKey) begin(a); if (a.has("prompt")) lane(a.getString("prompt")) }; return true }
    /** A second short talk that only turns words into order lines. It stays ready, so orders one after another are quick; after a few it is made fresh in a quiet moment, so old orders never pile up. */
    private var laneUses = 0
    @Volatile private var laneLast = 0L
    private fun lane(prompt: String): Conversation { lane?.let { if (laneUses < 6) return it; it.close(); lane = null }
        return engine!!.createConversation(ConversationConfig(systemInstruction = Contents.of(prompt), samplerConfig = SamplerConfig(topK = 1, topP = 1.0, temperature = 0.1), automaticToolCalling = false, prefillPrefaceOnInit = true, maxOutputToken = 80)).also { lane = it; laneUses = 0 } }
    @Synchronized fun order(a: JSONObject): String { val p = a.getString("prompt")
        val x = careful { load(); val t0 = SystemClock.elapsedRealtime(); val c = lane(p); laneUses++; c.sendMessage(Message.user(a.getString("text"))).contents.contents.filterIsInstance<Content.Text>().joinToString("") { it.text }.also { store.pref("order", (SystemClock.elapsedRealtime() - t0).toString()) } }
        store.pref("falls", "0"); val at = SystemClock.elapsedRealtime(); laneLast = at
        if (laneUses >= 3) kotlin.concurrent.thread(name = "lane") { Thread.sleep(15000); if (laneLast == at) synchronized(this) { if (engine != null && lane != null && laneLast == at) runCatching { careful { lane?.close(); lane = null; lane(p) } } } }
        return x }
    private fun begin(a: JSONObject) {
        talk?.close(); talk = null; talkKey = ""
        fun make() = engine!!.createConversation(ConversationConfig(systemInstruction = Contents.of(a.getString("system")), initialMessages = messages(a.getJSONArray("history")), tools = tools(a.optJSONArray("tools")), samplerConfig = SamplerConfig(topK = 40, topP = 0.95, temperature = 0.3), automaticToolCalling = false, prefillPrefaceOnInit = true))
        talk = make(); talkKey = a.getString("key")
    }

    /** {key, system, history, tools, input, think}. The same key continues the talk, so she does not read everything again. */
    @Synchronized fun ask(a: JSONObject, part: (String) -> Unit): JSONObject = careful { think(a, part) }.also { store.pref("falls", "0"); if (memory().lowMemory) main.post(sleep) }
    private fun think(a: JSONObject, part: (String) -> Unit): JSONObject {
        val t0 = SystemClock.elapsedRealtime(); var t1 = 0L
        load(); val key = a.getString("key"); val full = (talk?.getTokenCount() ?: 0) > (if (ram() >= 11) 6000 else if (tiny()) 950 else 2700)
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
        end.await(); bad?.let { talkKey = ""; throw it }
        if (t1 > 0 && !a.optBoolean("think")) { store.pref("first", (t1 - t0).toString()) }
        return JSONObject().put("content", said.toString()).put("calls", calls)
    }
    fun stop(): Boolean { runCatching { talk?.cancelProcess() }; talkKey = ""; return true }
    @Synchronized fun close() { runCatching { lane?.close() }; lane = null; runCatching { talk?.close() }; runCatching { engine?.close() }; talk = null; engine = null; talkKey = "" }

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
