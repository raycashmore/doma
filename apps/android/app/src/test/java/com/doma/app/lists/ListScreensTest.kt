package com.doma.app.lists

import android.app.Application
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.isEditable
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import com.doma.app.Saves
import com.doma.app.ui.DomaTheme
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.filterNotNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35], qualifiers = "w411dp-h891dp")
class ListScreensTest {
    @get:Rule
    val compose = createAndroidComposeRule<ComponentActivity>()

    private val client = FakeListsClient(items(active = listOf(milk, eggs)))

    private var isShowing by mutableStateOf(true)
    private var hasGoneBack = false
    private var showScreen = {}
    private lateinit var listModel: ListItemsViewModel

    private fun showList() {
        val scope = CoroutineScope(Dispatchers.Main)
        val saves = Saves(scope) { 1 }
        listModel = listModel(client, scope, saves)
        val model = listModel
        showScreen = {
            compose.activity.setContent {
                val snackbars = remember { SnackbarHostState() }
                LaunchedEffect(Unit) {
                    saves.nextFailure.filterNotNull().collect {
                        snackbars.showFailure(it.message)
                        saves.failureShown(it)
                    }
                }
                if (isShowing) DomaTheme { ListItemsScreen(model, "Groceries", snackbars, isOffline = false, onBack = { hasGoneBack = true }) }
            }
        }
        compose.runOnUiThread(showScreen)
    }

    /** Rebuilds the activity around the same model. */
    private fun rotate() {
        compose.activityRule.scenario.recreate()
        compose.runOnUiThread(showScreen)
    }

    private fun showLists(lists: Result<List<DomaList>>, onOpen: (DomaList) -> Unit = {}) {
        client.lists.value = lists
        val model = listsModel(client)
        compose.setContent {
            DomaTheme { ListsScreen(model, remember { SnackbarHostState() }, isOffline = false, onOpen, onSignOut = {}) }
        }
    }

    @Test
    fun `ticking an item off removes it and offers an undo`() {
        showList()

        compose.onNodeWithContentDescription("Tick off Milk").performClick()
        compose.onNodeWithContentDescription("Tick off Milk").assertDoesNotExist()

        compose.onNodeWithText("Undo").performClick()
        compose.onNodeWithContentDescription("Tick off Milk").assertIsDisplayed()
        assertEquals(listOf("tick milk", "untick milk"), client.calls)
    }

    @Test
    fun `the keyboard's action adds the item`() {
        showList()

        compose.onNodeWithText("Add an item").performTextInput("Bread")
        compose.onNodeWithText("Bread").performImeAction()

        compose.waitForIdle()
        assertEquals(listOf("add Bread"), client.calls)
    }

    @Test
    fun `an item opens for editing and saves`() {
        showList()

        compose.onNodeWithText("Milk").performClick()
        compose.onNodeWithText("Title").performTextReplacement("Oat milk")
        compose.onNodeWithText("Save").performClick()

        compose.waitForIdle()
        assertEquals(listOf("rename milk Oat milk"), client.calls)
    }

    @Test
    fun `closing an edit with changes asks before losing them`() {
        showList()

        compose.onNodeWithText("Milk").performClick()
        compose.onNodeWithText("Title").performTextReplacement("Oat milk")
        compose.onNodeWithText("Close").performClick()
        compose.onNodeWithText("Discard your changes?").assertIsDisplayed()

        compose.onNodeWithText("Discard").performClick()
        compose.onNodeWithText("Title").assertDoesNotExist()
        assertEquals(emptyList<String>(), client.calls)
    }

    @Test
    fun `completed items stay on the list and can be put back`() {
        client.server.value = Result.success(items(active = listOf(eggs), completed = listOf(milk)))
        showList()

        compose.onNodeWithText("Completed").assertIsDisplayed()
        compose.onNodeWithContentDescription("Put back Milk").assertIsOn().performClick()

        compose.onNodeWithContentDescription("Tick off Milk").assertIsOff()
        compose.onNodeWithText("Completed").assertDoesNotExist()
        assertEquals(listOf("untick milk"), client.calls)
    }

    @Test
    fun `the undo offer survives a rotation`() {
        showList()
        compose.onNodeWithContentDescription("Tick off Milk").performClick()
        compose.onNodeWithText("Undo").assertIsDisplayed()

        rotate()

        compose.onNodeWithText("Undo").performClick()
        compose.onNodeWithContentDescription("Tick off Milk").assertIsDisplayed()
    }

    @Test
    fun `the editor slides away before it leaves, after a save and after a discard`() {
        showList()
        for (closing in listOf("Save", "Discard")) {
            compose.onNodeWithText("Eggs").performClick()
            compose.onNodeWithText("Title").performTextReplacement("Dozen eggs")
            if (closing == "Discard") compose.onNodeWithText("Close").performClick()
            val open = compose.onNodeWithText("Notes").fetchSemanticsNode().positionOnScreen.y

            compose.mainClock.autoAdvance = false
            compose.onNodeWithText(closing).performClick()
            compose.mainClock.advanceTimeBy(150)
            assertTrue(compose.onNodeWithText("Notes").fetchSemanticsNode().positionOnScreen.y > open)

            compose.mainClock.autoAdvance = true
            compose.onNodeWithText("Notes").assertDoesNotExist()
        }
    }

    @Test
    fun `a sheet stays open when a second tap replaces what it shows`() {
        showList()
        compose.runOnUiThread { listModel.edit(milk) }
        compose.waitForIdle()
        compose.runOnUiThread { listModel.edit(eggs) }
        compose.onNodeWithText("Title").assertIsDisplayed()
    }

    @Test
    fun `an edit cannot be typed into while it saves`() {
        client.beforeSave = { CompletableDeferred<Unit>().await() }
        showList()
        compose.onNodeWithText("Milk").performClick()
        compose.onNodeWithText("Title").performTextReplacement("Oat milk")
        compose.onNodeWithText("Save").performClick()

        compose.onNodeWithText("Saving…").assertIsDisplayed()
        compose.onNodeWithText("Title").assert(isEditable().not())
        compose.onNodeWithText("Notes").assert(isEditable().not())
    }

    @Test
    fun `lists are shown by who can see them`() {
        var opened: DomaList? = null
        showLists(Result.success(listOf(groceries, errands))) { opened = it }

        compose.onNodeWithText("Groceries").assertIsDisplayed()
        compose.onNodeWithText("Errands").assertDoesNotExist()

        compose.onNodeWithText("Personal").performClick()
        compose.onNodeWithText("Groceries").assertDoesNotExist()
        compose.onNodeWithText("Errands").performClick()
        assertEquals(errands, opened)
    }

    @Test
    fun `lists that cannot load offer to try again`() {
        showLists(Result.failure(IOException("offline")))
        compose.onNodeWithText("Try again").assertIsDisplayed()
    }

    private fun act(on: String, action: String) = compose.runOnUiThread {
        val actions = compose.onNodeWithText(on).fetchSemanticsNode().config[SemanticsActions.CustomActions]
        actions.single { it.label == action }.action()
    }

    /** Presses, holds, then moves by [rows] rows. */
    private fun drag(on: String, rows: Int) = compose.onNodeWithText(on).performTouchInput {
        down(center)
        advanceEventTime(viewConfiguration.longPressTimeoutMillis + 100)
        repeat(10) { moveBy(Offset(0f, rows * 5.5.dp.toPx())) }
        up()
    }

    private fun top(text: String) = compose.onNodeWithText(text).fetchSemanticsNode().positionInRoot.y

    @Test
    fun `swiping an item away deletes it, and undo puts the row back in place`() {
        showList()
        compose.onNodeWithText("Milk").performTouchInput { swipeLeft() }
        compose.onNodeWithText("Milk").assertDoesNotExist()

        compose.onNodeWithText("Undo").performClick()
        compose.onNodeWithText("Milk").assertIsDisplayed()
        assertTrue(top("Milk") < top("Eggs"))
        assertEquals(emptyList<String>(), client.calls)
    }

    @Test
    fun `leaving the list while undo shows deletes the item`() {
        showList()
        act(on = "Milk", action = "Delete")
        compose.onNodeWithText("Undo").assertIsDisplayed()

        isShowing = false
        compose.waitForIdle()
        assertEquals(listOf("delete milk"), client.calls)
    }

    @Test
    fun `rotating while undo shows keeps the offer and sends nothing`() {
        showList()
        act(on = "Milk", action = "Delete")
        rotate()

        assertEquals(emptyList<String>(), client.calls)
        compose.onNodeWithText("Undo").performClick()
        compose.onNodeWithText("Milk").assertIsDisplayed()
        assertEquals(emptyList<String>(), client.calls)
    }

    @Test
    fun `leaving the app while undo shows deletes the item`() {
        showList()
        act(on = "Milk", action = "Delete")
        compose.onNodeWithText("Undo").assertIsDisplayed()

        compose.activityRule.scenario.moveToState(Lifecycle.State.CREATED)
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(listOf("delete milk"), client.calls)
    }

    @Test
    fun `a failure elsewhere waits for a deletion's undo`() {
        val tick = CompletableDeferred<Unit>()
        client.beforeSave = { call -> if (call.startsWith("tick")) tick.await() }
        showList()
        compose.onNodeWithContentDescription("Tick off Eggs").performClick()
        act(on = "Milk", action = "Delete")
        compose.onNodeWithText("Deleted “Milk”").assertIsDisplayed()
        tick.completeExceptionally(IOException("refused"))

        compose.onNodeWithText("Undo").performClick()
        compose.onNodeWithText("Milk").assertIsDisplayed()
        compose.onNodeWithText("The change to “Eggs” was not saved.").assertIsDisplayed()
        assertEquals(emptyList<String>(), client.calls)
    }

    @Test
    fun `a failed tick takes the place of its undo`() {
        client.beforeSave = { throw IOException("refused") }
        showList()
        compose.onNodeWithContentDescription("Tick off Milk").performClick()
        compose.onNodeWithText("The change to “Milk” was not saved.").assertIsDisplayed()
        compose.onNodeWithText("Undo").assertDoesNotExist()
    }

    @Test
    fun `the editor can delete its item`() {
        showList()
        compose.onNodeWithText("Eggs").performClick()
        compose.onNodeWithContentDescription("Delete item").performClick()

        compose.onNodeWithText("Title").assertDoesNotExist()
        compose.onNodeWithText("Eggs").assertDoesNotExist()
        compose.onNodeWithText("Deleted “Eggs”").assertIsDisplayed()
    }

    @Test
    fun `an item is dragged into place`() {
        showList()
        drag(on = "Milk", rows = 1)
        compose.waitForIdle()

        assertEquals(listOf("move milk 1"), client.calls)
        assertTrue(top("Milk") > top("Eggs"))
    }

    @Test
    fun `an item can be moved without dragging`() {
        showList()
        act(on = "Eggs", action = "Move up")
        compose.waitForIdle()
        assertEquals(listOf("move eggs 0"), client.calls)
        assertTrue(top("Eggs") < top("Milk"))
    }

    @Test
    fun `clearing completed items asks first`() {
        client.server.value = Result.success(items(active = listOf(eggs), completed = listOf(milk)))
        showList()
        compose.onNodeWithContentDescription("Clear completed items").performClick()
        assertEquals(emptyList<String>(), client.calls)
        compose.onNodeWithText("Clear completed").performClick()
        compose.waitForIdle()
        assertEquals(listOf("clear completed"), client.calls)
    }

    @Test
    fun `a list is renamed and deleted from its settings`() {
        showList()
        compose.onNodeWithContentDescription("List settings").performClick()
        compose.onNodeWithText("Set as default").performClick()
        client.default.value = ChosenList(groceries.publicId)

        compose.onNodeWithContentDescription("List settings").performClick()
        compose.onNodeWithText("Default list").assertIsNotEnabled()
        compose.onNodeWithText("Set as Groceries list").performClick()

        compose.onNodeWithContentDescription("List settings").performClick()
        compose.onNodeWithText("Rename").performClick()
        compose.onNodeWithText("List name").performTextReplacement("Food")
        compose.onNodeWithText("Save").performClick()

        compose.onNodeWithContentDescription("List settings").performClick()
        compose.onNodeWithText("Delete list").performClick()
        compose.onNodeWithText("Delete Groceries?").assertIsDisplayed()
        compose.onNodeWithText("Delete list").performClick()
        compose.waitForIdle()

        assertEquals(listOf("default list_1", "groceries list_1", "rename list list_1 Food", "delete list list_1"), client.calls)
        assertTrue(hasGoneBack)
    }

    private fun openGroupBy() {
        compose.onNodeWithContentDescription("List settings").performClick()
        compose.onNodeWithText("Group by").performClick()
    }

    @Test
    fun `a list is grouped from its settings, and a group folds away`() {
        client.server.value = Result.success(sectioned)
        showList()
        openGroupBy()
        compose.onNodeWithText("Manual order").assertIsSelected()
        compose.onNodeWithText("Section").performClick()

        assertTrue(top("Dairy") < top("Milk") && top("Milk") < top("Unassigned") && top("Unassigned") < top("Eggs"))
        compose.onNodeWithText("Dairy").performClick()
        compose.onNodeWithText("Milk").assertDoesNotExist()
        compose.onNodeWithText("Eggs").assertIsDisplayed()

        rotate()
        compose.onNodeWithText("Milk").assertDoesNotExist()
        compose.onNodeWithText("Dairy").performClick()
        compose.onNodeWithText("Milk").assertIsDisplayed()
        assertEquals(listOf("group by section"), client.calls)
    }

    @Test
    fun `auto categorise shows its progress and what it did`() {
        val ai = CompletableDeferred<Unit>()
        client.beforeSave = { call -> if (call == "categorise") ai.await() }
        client.categorisation = CategorisationResult("applied", assignmentCount = 1.0)
        client.server.value = Result.success(sectioned)
        client.grouping.value = "section"
        showList()
        openGroupBy()
        compose.onNodeWithText("Auto categorise", substring = true).performClick()
        compose.onNodeWithText("Categorising items…").assertIsDisplayed()

        // The new first group shows, rather than sliding in above the top of the screen.
        client.server.value = Result.success(sectioned.copy(activeItems = listOf(milk.inSection("dairy"), eggs.inSection("produce"))))
        ai.complete(Unit)
        compose.onNodeWithText("Produce").assertIsDisplayed()
        compose.onNodeWithText("Categorising items…").assertDoesNotExist()
        compose.onNodeWithText("1 item categorised.").assertIsDisplayed()

        openGroupBy()
        compose.onNodeWithText("Auto categorise", substring = true).assertIsNotEnabled()
    }

    @Test
    fun `trying again replaces the report of the run before`() {
        client.categorisation = CategorisationResult("failed", reason = "provider_failure")
        client.server.value = Result.success(sectioned)
        showList()
        compose.onNodeWithText("Eggs").assertIsDisplayed()
        compose.runOnUiThread { listModel.categorise() }
        compose.onNodeWithText("The AI could not be reached. Try again later.").assertIsDisplayed()

        client.categorisation = CategorisationResult("applied", assignmentCount = 1.0)
        compose.runOnUiThread { listModel.categorise() }
        compose.onNodeWithText("The AI could not be reached. Try again later.").assertDoesNotExist()
        compose.onNodeWithText("1 item categorised.").assertIsDisplayed()
    }

    @Test
    fun `a report waits for a failed save to be read, and gives way to an undo`() {
        client.beforeSave = { call -> if (call.startsWith("tick")) throw IOException("refused") }
        client.server.value = Result.success(sectioned)
        showList()
        compose.onNodeWithContentDescription("Tick off Milk").performClick()
        compose.onNodeWithText("The change to “Milk” was not saved.").assertIsDisplayed()
        compose.mainClock.autoAdvance = false
        compose.runOnUiThread { listModel.categorise() }
        compose.mainClock.advanceTimeBy(1_000)
        compose.onNodeWithText("The change to “Milk” was not saved.").assertIsDisplayed()

        compose.mainClock.autoAdvance = true
        compose.mainClock.advanceTimeBy(5_000)
        compose.onNodeWithText("There are no Unassigned items to categorise.").assertIsDisplayed()
        act(on = "Milk", action = "Delete")
        compose.onNodeWithText("Undo").assertIsDisplayed()
    }

    @Test
    fun `grouped items cannot be reordered`() {
        client.server.value = Result.success(sectioned)
        client.grouping.value = "section"
        showList()
        val actions = compose.onNodeWithText("Milk").fetchSemanticsNode().config[SemanticsActions.CustomActions]
        assertEquals(listOf("Delete"), actions.map { it.label })
        drag(on = "Milk", rows = 2)
        compose.waitForIdle()
        assertEquals(emptyList<String>(), client.calls)
    }

    @Test
    fun `a list without properties has nothing to group by`() {
        showList()
        compose.onNodeWithContentDescription("List settings").performClick()
        compose.onNodeWithText("Group by").assertDoesNotExist()
    }

    @Test
    fun `an item from Paprika says so`() {
        client.server.value = Result.success(items(active = listOf(milk.copy(source = "paprika"))))
        showList()
        compose.onNodeWithText("Milk , from Paprika").assertIsDisplayed()
    }

    @Test
    fun `a new list opens once it is created, and a failure keeps what was typed`() {
        var opened: DomaList? = null
        showLists(Result.success(listOf(groceries))) { opened = it }
        client.beforeSave = { throw IOException("refused") }
        compose.onNodeWithContentDescription("New list").performClick()
        compose.onNodeWithText("List name").performTextInput(" Camping ")
        compose.onNodeWithText("Create").performClick()
        compose.onNodeWithText("The list was not created. Try again.").assertIsDisplayed()
        assertEquals(null, opened)

        client.beforeSave = {}
        compose.onNodeWithText("Create").performClick()
        compose.waitForIdle()
        assertEquals(listOf("create Personal Camping"), client.calls)
        assertEquals(DomaList("list_new", "Camping", ListVisibility.Personal), opened)
    }

    @Test
    fun `lists are dragged into order within their tab`() {
        val camping = DomaList("list_3", "Camping", ListVisibility.Shared)
        showLists(Result.success(listOf(groceries, errands, camping)))
        drag(on = "Groceries", rows = 1)
        compose.waitForIdle()

        assertEquals(listOf("move list list_1 1"), client.calls)
        assertTrue(top("Groceries") > top("Camping"))
    }
}
