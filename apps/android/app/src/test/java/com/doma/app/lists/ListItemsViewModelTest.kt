package com.doma.app.lists

import android.app.Application
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.lifecycle.viewModelScope
import com.doma.app.LiveState
import com.doma.app.Saves
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.cancel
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
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class ListItemsViewModelTest {
    private val dispatcher = UnconfinedTestDispatcher()
    private val client = FakeListsClient(items(active = listOf(milk, eggs)))
    private var session = 1
    private lateinit var saves: Saves
    private lateinit var completions: HeldCompletions
    private lateinit var deletions: HeldDeletions
    private lateinit var orders: HeldOrders
    private lateinit var categorisations: Categorisations
    private lateinit var model: ListItemsViewModel
    private val place = ListsPlace(RuntimeEnvironment.getApplication())
    private val bread = DomaListItem("bread", "Bread")

    @Before
    fun setMain() = Dispatchers.setMain(dispatcher)

    @After
    fun resetMain() = Dispatchers.resetMain()

    private fun openList(test: suspend TestScope.() -> Unit) = runTest(dispatcher) {
        saves = Saves(backgroundScope) { session }
        completions = HeldCompletions(backgroundScope)
        deletions = HeldDeletions(backgroundScope)
        orders = HeldOrders(backgroundScope)
        categorisations = Categorisations(backgroundScope) { session }
        reopen()
        test()
    }

    private fun TestScope.reopen() {
        model = ListItemsViewModel(groceries.publicId, client, saves, completions, deletions, orders.of(groceries.publicId), categorisations.of(groceries.publicId), place)
        backgroundScope.launch { model.openList.collect {} }
    }

    private fun shown() = (model.openList.value as LiveState.Loaded).value!!.activeItems

    private fun completed() = (model.openList.value as LiveState.Loaded).value!!.completedItems

    private fun serverShows(active: List<DomaListItem>, completed: List<DomaListItem> = emptyList()) {
        client.server.value = Result.success(items(active, completed))
    }

    private fun TextFieldState.type(text: String) = setTextAndPlaceCursorAtEnd(text)

    private fun groups() = (model.openList.value as LiveState.Loaded).value!!.groups?.map { group -> group.label to group.items.map { it.title } }

    @Test
    fun `a new grouping shows at once and stays until the live query confirms it`() = openList {
        client.server.value = Result.success(sectioned)
        val save = CompletableDeferred<Unit>()
        client.beforeSave = { save.await() }

        model.groupBy("section")
        val grouped = listOf("Dairy" to listOf("Milk"), "Unassigned" to listOf("Eggs"))
        assertEquals(grouped, groups())

        save.complete(Unit)
        assertEquals(grouped, groups())
        client.grouping.value = "section"
        advanceTimeBy(5_000)
        assertEquals(grouped, groups())

        // Changed on another device later: nothing here still holds it.
        client.grouping.value = null
        assertNull(groups())
    }

    @Test
    fun `quick picks end on the last one`() = openList {
        client.server.value = Result.success(sectioned)
        val section = CompletableDeferred<Unit>()
        client.beforeSave = { call -> if (call == "group by section") section.await() }
        model.groupBy("section")
        model.groupBy(null)
        section.complete(Unit)
        client.grouping.value = "section"
        assertNull(groups())
        assertEquals(listOf("group by section", "group by null"), client.calls)
    }

    @Test
    fun `a grouping that fails to save goes back and says so`() = openList {
        client.server.value = Result.success(sectioned)
        client.beforeSave = { throw IOException("refused") }
        model.groupBy("section")
        assertNull(groups())
        assertEquals("The grouping was not saved.", saves.nextFailure.first()!!.message)
    }

    @Test
    fun `a grouping by a deleted property shows manual order`() = openList {
        client.grouping.value = "gone"
        client.server.value = Result.success(sectioned)
        assertNull(groups())
        assertEquals(listOf("Milk", "Eggs"), shown().map { it.title })
    }

    @Test
    fun `categorising groups by the category, and a tick does not wait for it`() = openList {
        client.server.value = Result.success(sectioned)
        val ai = CompletableDeferred<Unit>()
        client.beforeSave = { call -> if (call == "categorise") ai.await() }
        client.categorisation = CategorisationResult("applied", assignmentCount = 1.0)

        model.categorise()
        model.categorise()
        assertTrue(model.categorisation.isRunning.value)
        model.tickOff(milk)
        assertEquals(listOf("tick milk"), client.calls)

        ai.complete(Unit)
        assertFalse(model.categorisation.isRunning.value)
        assertEquals(listOf("tick milk", "categorise", "group by section"), client.calls)
        assertEquals("1 item categorised.", model.categorisation.report.value?.message)
    }

    @Test
    fun `leaving while it categorises still groups the list, and signing out does not`() = openList {
        client.server.value = Result.success(sectioned)
        client.categorisation = CategorisationResult("applied", assignmentCount = 1.0)
        var ai = CompletableDeferred<Unit>()
        client.beforeSave = { call -> if (call == "categorise") ai.await() }
        model.categorise()
        model.viewModelScope.cancel()
        reopen()
        assertTrue(model.categorisation.isRunning.value)
        ai.complete(Unit)
        assertEquals(listOf("categorise", "group by section"), client.calls)
        assertEquals("1 item categorised.", model.categorisation.report.value?.message)

        client.calls.clear()
        ai = CompletableDeferred()
        model.categorise()
        session = 2
        ai.complete(Unit)
        assertEquals(listOf("categorise"), client.calls)
        assertNull(model.categorisation.report.value)
    }

    @Test
    fun `a run still waiting at sign-out is never sent for the next person`() = openList {
        client.server.value = Result.success(sectioned)
        val tick = CompletableDeferred<Unit>()
        client.beforeSave = { call -> if (call.startsWith("tick")) tick.await() }
        model.tickOff(milk)
        model.categorise()
        session = 2
        tick.complete(Unit)
        assertEquals(listOf("tick milk"), client.calls)
        reopen()
        assertFalse(model.categorisation.isRunning.value)
        assertNull(model.categorisation.report.value)
    }

    @Test
    fun `an item waiting on its undo is deleted before the AI sorts the rest`() = openList {
        client.server.value = Result.success(sectioned)
        model.delete(eggs)
        model.categorise()
        assertEquals(listOf("delete eggs", "categorise"), client.calls)
    }

    @Test
    fun `an earlier pick that fails leaves the later one`() = openList {
        client.server.value = Result.success(sectioned)
        val first = CompletableDeferred<Unit>()
        client.beforeSave = { call -> if (call == "group by urgent") first.await() }
        model.groupBy("urgent")
        model.groupBy("section")
        first.completeExceptionally(IOException("refused"))
        assertEquals(listOf("Dairy", "Unassigned"), groups()?.map { it.first })
    }

    @Test
    fun `categorising that sorts nothing keeps the order and says why`() = openList {
        client.server.value = Result.success(sectioned)
        val outcomes = listOf(
            CategorisationResult("applied") to "The AI was not sure about these items, so they stay Unassigned.",
            CategorisationResult("idle") to "There are no Unassigned items to categorise.",
            CategorisationResult("skipped", reason = "missing_configuration") to "Set up AI categorisation for this list on the web first.",
            CategorisationResult("skipped", reason = "invalid_response") to "The AI gave an answer that could not be used. Try again.",
            CategorisationResult("failed", reason = "provider_out_of_credits") to
                "The AI account has run out of credits. Add credits to OpenAI, then try again.",
            CategorisationResult("failed", reason = "provider_failure") to "The AI could not be reached. Try again later.",
        )
        for ((result, message) in outcomes) {
            client.categorisation = result
            model.categorise()
            assertEquals(message, model.categorisation.report.value?.message)
        }
        client.beforeSave = { throw IOException("offline") }
        model.categorise()
        assertEquals("Categorisation could not start. Check the connection and try again.", model.categorisation.report.value?.message)
        assertFalse(model.categorisation.isRunning.value)
        assertNull(groups())
    }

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

        reopen()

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
        assertEquals(milk, model.undoOffer.value?.item)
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
        model.addItems()
        assertEquals("", model.newItem.text.toString())
        model.newItem.type("Jam")
        model.addItems()
        first.complete(Unit)

        assertEquals(listOf("add Bread", "add Jam"), client.calls)
    }

    @Test
    fun `text that was not added comes back, unless something new was typed`() = openList {
        client.beforeSave = { throw IOException("refused") }
        model.newItem.type("Bread")
        model.addItems()
        assertEquals("Bread", model.newItem.text.toString())
        assertEquals("“Bread” was not added.", saves.nextFailure.first()!!.message)

        val held = CompletableDeferred<Unit>()
        client.beforeSave = { held.await(); throw IOException("refused") }
        model.addItems()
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

    @Test
    fun `a deleted item is hidden at once and only sent when its undo ends`() = openList {
        model.delete(milk)
        assertEquals(listOf(eggs), shown())
        assertEquals(emptyList<String>(), client.calls)

        model.undoOfferEnded(model.undoOffer.value!!)
        assertEquals(listOf("delete milk"), client.calls)

        // An update from before the deletion landed.
        serverShows(active = listOf(milk, eggs.copy(title = "Dozen eggs")))
        assertEquals(listOf("Dozen eggs"), shown().map { it.title })
    }

    @Test
    fun `undoing a deletion brings the item back whole and sends nothing`() = openList {
        serverShows(active = listOf(eggs, milk), completed = listOf(bread))
        model.delete(eggs)
        model.undo(model.undoOffer.value!!)
        assertEquals(listOf(eggs, milk), shown())

        model.delete(bread)
        assertEquals(emptyList<DomaListItem>(), completed())
        model.undo(model.undoOffer.value!!)
        assertEquals(listOf(bread), completed())
        model.finishDeletion()
        assertEquals(emptyList<String>(), client.calls)
    }

    @Test
    fun `deleting the same item twice keeps its undo`() = openList {
        model.delete(milk)
        model.delete(milk)
        assertEquals(emptyList<String>(), client.calls)
        model.undo(model.undoOffer.value!!)
        assertEquals(listOf(milk, eggs), shown())
    }

    @Test
    fun `leaving while undo is on offer deletes the item for good, and it stays gone when reopened`() = openList {
        client.beforeSave = { CompletableDeferred<Unit>().await() }
        model.delete(milk)
        model.finishDeletion()
        assertNull(model.undoOffer.value)

        reopen()
        assertEquals(listOf(eggs), shown())
    }

    @Test
    fun `leaving keeps a tick's undo offer`() = openList {
        model.tickOff(milk)
        model.finishDeletion()
        assertNotNull(model.undoOffer.value)
    }

    @Test
    fun `a failed deletion puts the item back and says so`() = openList {
        client.beforeSave = { throw IOException("refused") }
        model.delete(milk)
        model.finishDeletion()

        assertEquals(listOf(milk, eggs), shown())
        assertEquals("“Milk” was not deleted.", saves.nextFailure.first()!!.message)
    }

    @Test
    fun `the next change sends the deletion before it`() = openList {
        serverShows(active = listOf(milk, eggs, bread))
        model.delete(milk)
        model.delete(eggs)
        assertEquals(listOf("delete milk"), client.calls)
        model.tickOff(bread)
        assertEquals(listOf("delete milk", "delete eggs", "tick bread"), client.calls)
    }

    @Test
    fun `an item deleted elsewhere while undo is on offer is not deleted twice`() = openList {
        model.delete(milk)
        serverShows(active = listOf(eggs))
        assertNull(model.undoOffer.value)
        assertEquals(emptyList<String>(), client.calls)
    }

    @Test
    fun `a moved item stays put while it saves, and a waiting deletion goes first`() = openList {
        serverShows(active = listOf(milk, eggs, bread))
        val save = CompletableDeferred<Unit>()
        client.beforeSave = { save.await() }

        model.delete(milk)
        model.move("bread", 0)
        assertEquals(listOf(bread, eggs), shown())
        serverShows(active = listOf(eggs, bread))
        assertEquals(listOf(bread, eggs), shown())

        save.complete(Unit)
        assertEquals(listOf("delete milk", "move bread 0"), client.calls)
        assertEquals(listOf(bread, eggs), shown())
    }

    @Test
    fun `a move still saving is shown when the list is reopened`() = openList {
        client.beforeSave = { CompletableDeferred<Unit>().await() }
        model.move("eggs", 0)
        reopen()
        assertEquals(listOf(eggs, milk), shown())
    }

    @Test
    fun `a failed move restores the server's order and says so`() = openList {
        client.beforeSave = { throw IOException("refused") }
        model.move("eggs", 0)
        assertEquals(listOf(milk, eggs), shown())
        assertEquals("The new order was not saved.", saves.nextFailure.first()!!.message)
    }

    @Test
    fun `commas and pasted lines add separate items in one save, and all come back if it fails`() = openList {
        model.newItem.type("Jam, Tea\nRice")
        model.addItems()
        assertEquals(listOf("add Jam|Tea|Rice"), client.calls)

        client.beforeSave = { throw IOException("refused") }
        model.newItem.type("Jam, Tea")
        model.addItems()
        assertEquals("Jam, Tea", model.newItem.text.toString())
        assertEquals("2 items were not added.", saves.nextFailure.first()!!.message)
    }

    @Test
    fun `clearing completed items ends an undo that could no longer work`() = openList {
        model.tickOff(milk)
        model.clearCompleted()
        assertNull(model.undoOffer.value)
        assertEquals(listOf("tick milk", "clear completed"), client.calls)
    }

    @Test
    fun `the list says whether it is the default or Groceries list`() = openList {
        backgroundScope.launch { model.isDefault.collect {} }
        backgroundScope.launch { model.isGroceries.collect {} }
        client.default.value = ChosenList(groceries.publicId)
        client.groceriesChoice.value = ChosenList("another")
        assertTrue(model.isDefault.value)
        assertFalse(model.isGroceries.value)
    }

    @Test
    fun `an opened list is remembered with its tab until it is deleted`() = openList {
        place.showTab(ListVisibility.Personal)
        reopen()
        assertEquals(groceries.publicId, place.lastListId)
        assertEquals(ListVisibility.Shared, place.tab.value)

        model.delete(milk)
        model.deleteList()
        assertNull(place.lastListId)
        assertEquals(listOf("delete milk", "delete list list_1"), client.calls)
    }

    @Test
    fun `a list that could not be deleted is still remembered`() = openList {
        client.beforeSave = { throw IOException("refused") }
        model.deleteList()
        assertEquals(groceries.publicId, place.lastListId)
    }

    @Test
    fun `a remembered list that is gone is forgotten`() = openList {
        client.server.value = Result.success(null)
        assertNull(place.lastListId)
    }

    @Test
    fun `a list deleted elsewhere closes its editor and drops a waiting deletion`() = openList {
        model.edit(eggs)
        model.delete(milk)
        client.server.value = Result.success(null)
        assertNull(model.editing)
        model.finishDeletion()
        assertEquals(emptyList<String>(), client.calls)
    }
}
