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
class ListLinkTest {
    @Test
    fun `a widget's link names its list`() {
        assertEquals("list_1", ListLink.publicId(ListLink.intent(RuntimeEnvironment.getApplication(), "list_1")))
    }

    @Test
    fun `a restored or reopened app does not follow its old link again`() {
        val link = ListLink.intent(RuntimeEnvironment.getApplication(), "list_1")
        assertEquals("list_1", ListLink.launchedWith(link, isRestored = false))
        assertNull(ListLink.launchedWith(link, isRestored = true))
        assertNull(ListLink.launchedWith(link.addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY), isRestored = false))
    }

    @Test
    fun `other intents open no list`() {
        assertNull(ListLink.publicId(Intent(Intent.ACTION_MAIN)))
        for (link in listOf("doma://lists", "doma://lists/a/b", "doma://notes/a", "glance-action://lists/a")) {
            assertNull(link, ListLink.publicId(Intent(Intent.ACTION_VIEW, Uri.parse(link))))
        }
    }
}
