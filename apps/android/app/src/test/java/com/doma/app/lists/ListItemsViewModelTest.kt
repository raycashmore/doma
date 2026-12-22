package com.doma.app.lists

import android.app.Application
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.foundation.text.input.TextFieldState
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class ListItemsViewModelTest {
    private val dispatcher = UnconfinedTestDispatcher()
    private val client = FakeListsClient(items(active = listOf(milk, eggs)))
    private var session = 1
    private lateinit var saves: ListSaves
    private lateinit var completions: HeldCompletions
    private lateinit var model: ListItemsViewModel

    @Before
    fun setMain() = Dispatchers.setMain(dispatcher)

    @After
    fun resetMain() = Dispatchers.resetMain()

    private fun openList(test: suspend TestScope.() -> Unit) = runTest(dispatcher) {
        saves = ListSaves(backgroundScope) { session }
        completions = HeldCompletions(backgroundScope)
        model = ListItemsViewModel(groceries.publicId, client, saves, completions)
        backgroundScope.launch { model.openList.collect {} }
        test()
    }

    private fun shown() = (model.openList.value as LiveState.Loaded).value!!.activeItems

    private fun completed() = (model.openList.value as LiveState.Loaded).value!!.completedItems

    private fun serverShows(active: List<DomaListItem>, completed: List<DomaListItem> = emptyList()) {
        client.server.value = Result.success(items(active, completed))
    }

    private fun TextFieldState.type(text: String) = setTextAndPlaceCursorAtEnd(text)

    @Test
    fun `a ticked item leaves at once and stays away until the live list confirms it`() = openList {
        val save = CompletableDeferred<Unit>()
        client.beforeSave = { save.await() }

        model.tickOff(milk)
        assertEquals(listOf(eggs), shown())

        // Someone else's change arrives before this save does.
        serverShows(active = listOf(milk, eggs.copy(title = "Dozen eggs")))
        assertEquals(listOf("Dozen eggs"), shown().map { it.title })

        save.complete(Unit)
        assertEquals(listOf("Dozen eggs"), shown().map { it.title })

        serverShows(active = listOf(eggs), completed = listOf(milk))
        advanceTimeBy(5_000)
        assertEquals(listOf(eggs), shown())

        // Reopened elsewhere later: nothing here still hides it.
        serverShows(active = listOf(eggs, milk))
        assertEquals(listOf(eggs, milk), shown())
    }

    @Test
    fun `a failed tick puts the item back and says so`() = openList {
        client.beforeSave = { throw IOException("refused") }

        model.tickOff(milk)

        assertEquals(listOf(milk, eggs), shown())
        assertEquals("The change to “Milk” was not saved.", saves.nextFailure.first()!!.message)
    }

    @Test
    fun `every failed save is reported in turn, and only to whoever made it`() = openList {
        client.beforeSave = { throw IOException("refused") }
        model.tickOff(milk)
        model.tickOff(eggs)

        val first = saves.nextFailure.first()!!
        assertEquals("The change to “Milk” was not saved.", first.message)
        saves.failureShown(first)
        assertEquals("The change to “Eggs” was not saved.", saves.nextFailure.first()!!.message)

        session = 2
        assertNull(saves.nextFailure.first())
    }

    @Test
    fun `a tick still saving stays off the list when it is reopened`() = openList {
        val save = CompletableDeferred<Unit>()
        client.beforeSave = { save.await() }
        model.tickOff(milk)

        model = ListItemsViewModel(groceries.publicId, client, saves, completions)
        backgroundScope.launch { model.openList.collect {} }

        assertEquals(listOf(eggs), shown())
    }

    @Test
    fun `an undo is not dropped early by the tick before it`() = openList {
        model.tickOff(milk)
        serverShows(active = listOf(eggs), completed = listOf(milk))
        advanceTimeBy(1_900)
        model.putBack(milk)
        advanceTimeBy(500)

        assertEquals(listOf(eggs, milk), shown())
    }

    @Test
    fun `a ticked item joins the top of the completed items at once, and leaves when put back`() = openList {
        val bread = DomaListItem("bread", "Bread")
        serverShows(active = listOf(milk, eggs), completed = listOf(bread))
        client.beforeSave = { CompletableDeferred<Unit>().await() }

        model.tickOff(milk)
        model.tickOff(eggs)
        assertEquals(listOf(eggs, milk, bread), completed())

        model.putBack(bread)
        assertEquals(listOf(eggs, milk), completed())
        assertEquals(listOf(bread), shown())

        model.putBack(milk)
        model.tickOff(milk)
        assertEquals(listOf(milk, eggs), completed())
    }

    @Test
    fun `putting an item back ends its undo offer`() = openList {
        model.tickOff(milk)
        assertEquals(milk, model.undoOffer.value)
        model.putBack(milk)
        assertNull(model.undoOffer.value)
    }

    @Test
    fun `an undone tick shows the item throughout and saves both changes in order`() = openList {
        val save = CompletableDeferred<Unit>()
        client.beforeSave = { save.await() }

        model.tickOff(milk)
        model.putBack(milk)
        assertEquals(listOf(milk, eggs), shown())

        // The tick lands first, but the undo is still on its way.
        serverShows(active = listOf(eggs), completed = listOf(milk))
        assertEquals(listOf(eggs, milk), shown())

        save.complete(Unit)
        assertEquals(listOf("tick milk", "untick milk"), client.calls)
    }

    @Test
    fun `items added in a row save in order and leave the field ready`() = openList {
        val first = CompletableDeferred<Unit>()
        client.beforeSave = { call -> if (call == "add Bread") first.await() }

        model.newItem.type("  Bread ")
        model.addItem()
        assertEquals("", model.newItem.text.toString())
        model.newItem.type("Jam")
        model.addItem()
        first.complete(Unit)

        assertEquals(listOf("add Bread", "add Jam"), client.calls)
    }

    @Test
    fun `text that was not added comes back, unless something new was typed`() = openList {
        client.beforeSave = { throw IOException("refused") }
        model.newItem.type("Bread")
        model.addItem()
        assertEquals("Bread", model.newItem.text.toString())
        assertEquals("“Bread” was not added.", saves.nextFailure.first()!!.message)

        val held = CompletableDeferred<Unit>()
        client.beforeSave = { held.await(); throw IOException("refused") }
        model.addItem()
        model.newItem.type("Jam")
        held.complete(Unit)
        assertEquals("Jam", model.newItem.text.toString())
    }

    @Test
    fun `an edit writes only the field that changed, then closes`() = openList {
        model.edit(eggs)
        model.editing!!.notes.type("Large")
        model.saveEdit()

        assertEquals(listOf("notes eggs Large"), client.calls)
        assertNull(model.editing)
    }

    @Test
    fun `a half-saved edit stays open and a retry sends only the rest`() = openList {
        client.beforeSave = { call -> if (call.startsWith("notes")) throw IOException("refused") }
        model.edit(eggs)
        model.editing!!.title.type("Dozen eggs")
        model.editing!!.notes.type("Large")
        model.saveEdit()
        assertTrue(model.editing!!.saveFailed)

        client.beforeSave = {}
        model.saveEdit()

        assertEquals(listOf("rename eggs Dozen eggs", "notes eggs Large"), client.calls)
        assertNull(model.editing)
    }

    @Test
    fun `a blank title cannot be saved`() = openList {
        model.edit(eggs)
        model.editing!!.title.type("  ")
        assertFalse(model.editing!!.canSave)
    }

    @Test
    fun `an edit closes when its item is deleted elsewhere, not when it is ticked off`() = openList {
        model.edit(eggs)
        serverShows(active = listOf(milk), completed = listOf(eggs))
        assertNotNull(model.editing)
        serverShows(active = listOf(milk))
        assertNull(model.editing)
    }

    @Test
    fun `a list that is gone says so`() = openList {
        client.server.value = Result.success(null)
        assertEquals(LiveState.Loaded(null), model.openList.value)
    }

    @Test
    fun `a change still waiting when the person signs out is not sent as someone else`() = openList {
        val first = CompletableDeferred<Unit>()
        client.beforeSave = { first.await() }
        model.tickOff(milk)
        model.tickOff(eggs)

        session = 2
        first.complete(Unit)

        assertEquals(listOf("tick milk"), client.calls)
    }
}
