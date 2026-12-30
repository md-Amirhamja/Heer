package com.amir.heer

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray

/** Reminders that ring on time, also when the app is closed. */
class Alarms : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val store = Store.get(c); val now = System.currentTimeMillis(); val nm = c.getSystemService(NotificationManager::class.java)
        WakeService.channel(c, "remind", "Reminders", NotificationManager.IMPORTANCE_HIGH)
        val due = store.query("SELECT id,text FROM reminders WHERE done=0 AND due<=?", JSONArray().put(now + 1000)) as JSONArray
        for (k in 0 until due.length()) { val r = due.getJSONObject(k); val id = r.getLong("id")
            nm.notify(1000 + (id % 100000).toInt(), Notification.Builder(c, "remind").setSmallIcon(R.drawable.ic_note).setContentTitle("Heer").setContentText(r.getString("text")).setStyle(Notification.BigTextStyle().bigText(r.getString("text"))).setColor(0xFF7A3FD1.toInt()).setCategory(Notification.CATEGORY_REMINDER).setAutoCancel(true).setContentIntent(WakeService.open(c, false)).build())
            store.query("UPDATE reminders SET done=1 WHERE id=?", JSONArray().put(id)) }
        plan(c)
    }
    companion object {
        /** One alarm at a time, always for the next reminder. */
        fun plan(c: Context) {
            val am = c.getSystemService(AlarmManager::class.java); val p = PendingIntent.getBroadcast(c, 9, Intent(c, Alarms::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val n = (Store.get(c).query("SELECT due FROM reminders WHERE done=0 ORDER BY due LIMIT 1", null) as JSONArray).optJSONObject(0)?.getLong("due") ?: run { am.cancel(p); return }
            val t = maxOf(n, System.currentTimeMillis() + 500)
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p) else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p)
        }
    }
}
