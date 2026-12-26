package com.doma.widget

import android.app.Application
import android.content.Intent
import android.net.Uri
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class DomaLinkTest {
    private fun intent(link: DomaLink) = link.intent(RuntimeEnvironment.getApplication())

    @Test
    fun `a widget's link names what it opens`() {
        for (link in listOf(DomaLink.OpenList("list_1"), DomaLink.Home, DomaLink.Card("manualNote:n1"))) {
            assertEquals(link, DomaLink.of(intent(link)))
        }
    }

    @Test
    fun `a restored or reopened app does not follow its old link again`() {
        val link = DomaLink.OpenList("list_1")
        assertEquals(link, DomaLink.launchedWith(intent(link), isRestored = false))
        assertNull(DomaLink.launchedWith(intent(link), isRestored = true))
        assertNull(DomaLink.launchedWith(intent(link).addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY), isRestored = false))
    }

    @Test
    fun `other intents open nothing`() {
        assertNull(DomaLink.of(Intent(Intent.ACTION_MAIN)))
        for (link in listOf("doma://lists", "doma://lists/a/b", "doma://home/a/b", "doma://notes/a", "glance-action://lists/a")) {
            assertNull(link, DomaLink.of(Intent(Intent.ACTION_VIEW, Uri.parse(link))))
        }
    }
}
