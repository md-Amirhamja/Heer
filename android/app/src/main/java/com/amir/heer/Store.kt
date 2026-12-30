package com.amir.heer

import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Everything she knows, in one private database on this phone. */
class Store private constructor(ctx: Context) : SQLiteOpenHelper(ctx.applicationContext, "heer.db", null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
        for (q in listOf(
            "CREATE TABLE prefs(k TEXT PRIMARY KEY, v TEXT)",
            "CREATE TABLE secrets(k TEXT PRIMARY KEY, v TEXT)",
            "CREATE TABLE chats(id INTEGER PRIMARY KEY, ts INTEGER)",
            "CREATE TABLE messages(id INTEGER PRIMARY KEY, ts INTEGER, chat INTEGER, role TEXT, content TEXT, acts TEXT)",
            "CREATE INDEX messages_chat ON messages(chat)",
            "CREATE TABLE memory(id INTEGER PRIMARY KEY, ts INTEGER, fact TEXT)",
            "CREATE TABLE routine(id INTEGER PRIMARY KEY, time TEXT, title TEXT, done TEXT)",
            "CREATE TABLE reminders(id INTEGER PRIMARY KEY, due INTEGER, text TEXT, done INTEGER DEFAULT 0)",
            "CREATE TABLE logs(id INTEGER PRIMARY KEY, day TEXT, kind TEXT, n REAL, UNIQUE(day,kind))",
        )) db.execSQL(q)
    }
    override fun onUpgrade(db: SQLiteDatabase, old: Int, new: Int) {}

    /** Values always travel apart from the statement. */
    fun query(q: String, p: JSONArray?): Any {
        require(!Regex("\\bsecrets\\b", RegexOption.IGNORE_CASE).containsMatchIn(q)) { "not here" }
        val args = (0 until (p?.length() ?: 0)).map { i -> p!!.get(i).let { if (it == JSONObject.NULL) null else it } }
        if (!q.trimStart().startsWith("SELECT", true)) {
            val s = writableDatabase.compileStatement(q)
            args.forEachIndexed { i, v -> when (v) { null -> s.bindNull(i + 1); is Int, is Long -> s.bindLong(i + 1, (v as Number).toLong()); is Number -> s.bindDouble(i + 1, v.toDouble()); is Boolean -> s.bindLong(i + 1, if (v) 1 else 0); else -> s.bindString(i + 1, v.toString()) } }
            return if (q.trimStart().startsWith("INSERT", true)) s.executeInsert() else s.executeUpdateDelete()
        }
        // rawQuery binds everything as text, so numbers are written into place by a typed cursor factory.
        return readableDatabase.rawQueryWithFactory({ _, driver, table, query -> args.forEachIndexed { i, v -> when (v) { null -> query.bindNull(i + 1); is Int, is Long -> query.bindLong(i + 1, (v as Number).toLong()); is Number -> query.bindDouble(i + 1, v.toDouble()); else -> query.bindString(i + 1, v.toString()) } }; android.database.sqlite.SQLiteCursor(driver, table, query) }, q, null, "").use(::rows)
    }
    private fun rows(c: Cursor) = JSONArray().apply { while (c.moveToNext()) put(JSONObject().apply { for (i in 0 until c.columnCount) put(c.getColumnName(i), when (c.getType(i)) { Cursor.FIELD_TYPE_NULL -> JSONObject.NULL; Cursor.FIELD_TYPE_INTEGER -> c.getLong(i); Cursor.FIELD_TYPE_FLOAT -> c.getDouble(i); else -> c.getString(i) }) }) }

    fun pref(k: String): String? = readableDatabase.rawQuery("SELECT v FROM prefs WHERE k=?", arrayOf(k)).use { if (it.moveToFirst()) it.getString(0) else null }
    fun pref(k: String, v: String) { writableDatabase.execSQL("INSERT OR REPLACE INTO prefs VALUES(?,?)", arrayOf(k, v)) }

    // Keys for online brains are locked with a key that never leaves the phone's secure hardware. The page can store them but never read them back.
    private fun key(): SecretKey { val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }; (ks.getKey("heer", null) as? SecretKey)?.let { return it }; return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(KeyGenParameterSpec.Builder("heer", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build()) }.generateKey() }
    fun secret(k: String, v: String): Boolean {
        if (v.isEmpty()) { writableDatabase.execSQL("DELETE FROM secrets WHERE k=?", arrayOf(k)); return true }
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        writableDatabase.execSQL("INSERT OR REPLACE INTO secrets VALUES(?,?)", arrayOf(k, Base64.encodeToString(c.iv + c.doFinal(v.toByteArray()), Base64.NO_WRAP))); return true
    }
    fun secret(k: String): String? = readableDatabase.rawQuery("SELECT v FROM secrets WHERE k=?", arrayOf(k)).use { if (it.moveToFirst()) it.getString(0) else null }?.let { runCatching { val b = Base64.decode(it, Base64.NO_WRAP); String(Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, b, 0, 12)) }.doFinal(b, 12, b.size - 12)) }.getOrNull() }

    companion object { @Volatile private var one: Store? = null; fun get(c: Context) = one ?: synchronized(this) { one ?: Store(c).also { one = it } } }
}
