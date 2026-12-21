package com.doma.widget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = DomaWidgetTestApplication::class, sdk = [35])
class WidgetRefreshRequestsTest {
    private val requests = WidgetRefreshRequests(RuntimeEnvironment.getApplication())

    @Test
    fun `a request made while a refresh runs gets its own refresh`() {
        requests.request()
        val running = requests.pending()!!
        requests.request()
        requests.complete(running)

        assertEquals(2L, requests.pending())
    }

    @Test
    fun `a burst of requests is covered by one refresh`() {
        repeat(5) { requests.request() }
        val running = requests.pending()!!
        requests.complete(running)

        assertNull(requests.pending())
    }

    @Test
    fun `an earlier refresh finishing late does not undo a later one`() {
        requests.request()
        val first = requests.pending()!!
        requests.request()
        val second = requests.pending()!!
        requests.complete(second)
        requests.complete(first)

        assertNull(requests.pending())
    }
}
