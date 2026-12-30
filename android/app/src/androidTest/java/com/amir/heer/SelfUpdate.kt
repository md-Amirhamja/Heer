package com.amir.heer

import android.content.Intent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/** Heer updates herself. phone.sh looks at the version afterwards, because this process ends with the old app. */
@RunWith(AndroidJUnit4::class)
class SelfUpdate {
    @Test fun go() {
        if (InstrumentationRegistry.getArguments().getString("update") != "yes") return
        val ins = InstrumentationRegistry.getInstrumentation(); val c = ins.targetContext
        ins.startActivitySync(Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); Thread.sleep(3000)
        Updates.hand(c, File(c.cacheDir, "new.apk")); Thread.sleep(60000)
    }
}
