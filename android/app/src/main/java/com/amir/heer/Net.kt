package com.amir.heer

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap

/** Web requests. A key is added here, only for the service it belongs to, so the page never sees it. */
class Net {
    private val open = ConcurrentHashMap<Int, HttpURLConnection>()
    fun fetch(a: JSONObject, store: Store, part: (String) -> Unit): JSONObject {
        val url = URL(a.getString("url")); require(url.protocol == "https") { "Only secure addresses." }
        val id = a.optInt("stream"); val c = url.openConnection() as HttpURLConnection; if (id != 0) open[id] = c
        try {
            c.connectTimeout = 15000; c.readTimeout = 90000; c.requestMethod = a.optString("method", "GET")
            a.optJSONObject("headers")?.let { h -> for (k in h.keys()) c.setRequestProperty(k, h.getString(k)) }
            a.optString("key").takeIf { it.isNotEmpty() }?.let { k -> val host = HOSTS[k]; require(host == url.host) { "Wrong address for this key." }; c.instanceFollowRedirects = false; val s = (a.optString("tryKey").takeIf { it.isNotEmpty() }) ?: store.secret(k) ?: error("No key saved."); c.setRequestProperty("Authorization", "Bearer $s") }
            if (a.has("body")) { c.doOutput = true; c.outputStream.use { it.write(a.getString("body").toByteArray()) } }
            val code = c.responseCode; val s = (if (code < 400) c.inputStream else c.errorStream) ?: return JSONObject().put("status", code).put("text", "")
            if (id != 0 && code < 400) { s.bufferedReader().useLines { l -> for (x in l) part(x) }; return JSONObject().put("status", code) }
            val out = java.io.ByteArrayOutputStream(); val buf = ByteArray(16384); s.use { while (out.size() < 4_000_000) { val n = it.read(buf); if (n < 0) break; out.write(buf, 0, n) } }
            return JSONObject().put("status", code).put("type", c.contentType ?: "").put("text", String(out.toByteArray()))
        } finally { if (id != 0) open.remove(id); c.disconnect() }
    }
    fun stop(id: Int): Boolean { open.remove(id)?.disconnect(); return true }
    companion object { val HOSTS = mapOf("gemini" to "generativelanguage.googleapis.com", "claude" to "api.anthropic.com", "openai" to "api.openai.com") }
}
