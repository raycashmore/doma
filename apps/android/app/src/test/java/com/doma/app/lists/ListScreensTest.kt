package com.doma.app.lists

import android.app.Application
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.isEditable
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import com.doma.app.ui.DomaTheme
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35], qualifiers = "w411dp-h891dp")
class ListScreensTest {
    @get:Rule
    val compose = createComposeRule()

    private val client = FakeListsClient(items(active = listOf(milk, eggs)))

    private var rotations by mutableIntStateOf(0)

    private fun showList() {
        val scope = CoroutineScope(Dispatchers.Main)
        val model = ListItemsViewModel(groceries.publicId, client, ListSaves(scope) { 1 }, HeldCompletions(scope))
        compose.setContent {
            // A new key rebuilds the screen around the same model, as a rotation does.
            key(rotations) {
                DomaTheme { ListItemsScreen(model, "Groceries", remember { SnackbarHostState() }, isOffline = false, onBack = {}) }
            }
        }
    }

    private fun showLists(lists: LiveState<List<DomaList>>, onOpen: (DomaList) -> Unit = {}) = compose.setContent {
        DomaTheme { ListsScreen(lists, remember { SnackbarHostState() }, isOffline = false, onOpen, onRetry = {}, onSignOut = {}) }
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

        rotations++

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
        val errands = DomaList("list_2", "Errands", ListVisibility.Personal)
        showLists(LiveState.Loaded(listOf(groceries, errands))) { opened = it }

        compose.onNodeWithText("Groceries").assertIsDisplayed()
        compose.onNodeWithText("Errands").assertDoesNotExist()

        compose.onNodeWithText("Personal").performClick()
        compose.onNodeWithText("Groceries").assertDoesNotExist()
        compose.onNodeWithText("Errands").performClick()
        assertEquals(errands, opened)
    }

    @Test
    fun `lists that cannot load offer to try again`() {
        showLists(LiveState.Failed)
        compose.onNodeWithText("Try again").assertIsDisplayed()
    }
}
