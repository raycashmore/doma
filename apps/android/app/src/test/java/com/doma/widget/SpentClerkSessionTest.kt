package com.doma.widget

import android.app.Application
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class SpentClerkSessionTest {
    @Test
    fun `only the finished session is refused, including after a restart`() {
        val context = RuntimeEnvironment.getApplication()
        assertFalse(SpentClerkSession(context).matches("sess_old"))

        SpentClerkSession(context).remember("sess_old")

        assertTrue(SpentClerkSession(context).matches("sess_old"))
        assertFalse(SpentClerkSession(context).matches("sess_new"))
    }
}
