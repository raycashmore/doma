package com.doma.app.lists

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The cases of the iOS `HeldOrderTests`. */
@OptIn(ExperimentalCoroutinesApi::class)
class HeldOrderTest {
    private fun held(test: TestScope.(HeldOrder) -> Unit) = runTest(UnconfinedTestDispatcher()) { test(HeldOrder(backgroundScope)) }

    @Test
    fun `keeps the dragged order after the save returns until the live update shows it`() = held { order ->
        val save = CompletableDeferred<Boolean>()
        order.hold(listOf("b", "a", "c"), save)
        save.complete(true)
        order.serverChanged(listOf("a", "b", "c")) // from before the save
        assertEquals(listOf("b", "a", "c"), order.ids.value)

        order.serverChanged(listOf("b", "a", "c"))
        assertNull(order.ids.value)
    }

    @Test
    fun `an earlier drag's update does not undo a later drag`() = held { order ->
        val second = CompletableDeferred<Boolean>()
        order.hold(listOf("b", "a", "c"), CompletableDeferred(true))
        order.hold(listOf("c", "b", "a"), second)
        order.serverChanged(listOf("b", "a", "c"))
        advanceTimeBy(5_000)
        assertEquals(listOf("c", "b", "a"), order.ids.value)
    }

    @Test
    fun `a failed save drops a later drag worked out from it`() = held { order ->
        val first = CompletableDeferred<Boolean>()
        order.hold(listOf("b", "a", "c"), first)
        order.hold(listOf("c", "b", "a"), CompletableDeferred())
        first.complete(false)
        assertNull(order.ids.value)
    }

    @Test
    fun `lets go when no update follows the save`() = held { order ->
        order.hold(listOf("b", "a"), CompletableDeferred(true))
        advanceTimeBy(2_100)
        assertNull(order.ids.value)
    }

    @Test
    fun `lets go when someone else adds a row, or after a second update without the order`() = held { order ->
        order.hold(listOf("b", "a"), CompletableDeferred(true))
        order.serverChanged(listOf("a", "b", "new"))
        assertNull(order.ids.value)

        order.hold(listOf("b", "a"), CompletableDeferred(true))
        order.serverChanged(listOf("a", "b"))
        assertEquals(listOf("b", "a"), order.ids.value)
        order.serverChanged(listOf("a", "b"))
        assertNull(order.ids.value)
    }

    @Test
    fun `rows the order does not name go last`() {
        assertEquals(listOf("b", "a", "new"), listOf("a", "b", "new").inOrder(listOf("b", "gone", "a")) { it })
    }

    @Test
    fun `a move past either end or to the same place changes nothing`() {
        val ids = listOf("a", "b", "c")
        assertEquals(listOf("b", "a", "c"), ids.moving("a", 1))
        assertEquals(listOf("c", "a", "b"), ids.moving("c", 0))
        for (target in listOf(-1, 1, 3)) assertNull(ids.moving("b", target))
    }
}
