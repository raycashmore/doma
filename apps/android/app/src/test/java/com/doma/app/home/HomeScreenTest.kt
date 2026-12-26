package com.doma.app.home

import android.app.Application
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.remember
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import com.doma.app.Saves
import com.doma.app.ui.DomaTheme
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35], qualifiers = "w411dp-h1400dp")
class HomeScreenTest {
    @get:Rule
    val compose = createAndroidComposeRule<ComponentActivity>()

    private val client = FakeHomeClient(board())
    private val cardToOpen = MutableStateFlow<String?>(null)
    private val model by lazy { HomeViewModel(client, Saves(CoroutineScope(Dispatchers.Main)) { 1 }) }

    private fun showHome(budgetUrl: String? = null) = compose.runOnUiThread {
        compose.activity.setContent {
            DomaTheme { HomeScreen(model, cardToOpen, budgetUrl, remember { SnackbarHostState() }, isOffline = false, onSignOut = {}) }
        }
    }

    @Test
    fun `shows each card with the day above the title`() {
        showHome()

        for (text in listOf("Swimming, then a quiet afternoon", "1 more today", "Chicken wraps", "Return the form", "Excursion", "September spending")) {
            compose.onNodeWithText(text).assertExists()
        }
        compose.onNodeWithContentDescription("Sunday 15 November").assertIsDisplayed()
    }

    @Test
    fun `a board with nothing on it says so`() {
        client.server.value = Result.success(board().copy(items = emptyList()))
        showHome()
        compose.onNodeWithText("Nothing needs attention right now.").assertIsDisplayed()
    }

    @Test
    fun `a board that cannot load says so and allows no new note`() {
        client.server.value = Result.failure(IOException("offline"))
        showHome()
        compose.onNodeWithText("Household noticeboard is unavailable").assertIsDisplayed()
        compose.onNodeWithContentDescription("Add note").assertIsNotEnabled()
    }

    @Test
    fun `archiving asks first`() {
        showHome()
        compose.onNodeWithText("Return the form").performClick()
        compose.onNodeWithText("Archive").performScrollTo().performClick()
        compose.onNodeWithText("Archive this card?").assertIsDisplayed()
        assertEquals(emptyList<String>(), client.calls)

        // The sheet's own button is a dialog too, below the confirmation.
        compose.onAllNodesWithText("Archive").onLast().performClick()
        compose.waitForIdle()
        assertEquals(listOf("archive manualNote manualNote:n1"), client.calls)
    }

    @Test
    fun `an unsaved note survives rotation and asks before closing`() {
        showHome()
        compose.onNodeWithContentDescription("Add note").performClick()
        compose.onNodeWithText("Title").performTextInput("Plumber")

        compose.activityRule.scenario.recreate()
        showHome()
        compose.onNodeWithText("Plumber").assertExists()

        compose.onNodeWithText("Cancel").performScrollTo().performClick()
        compose.onNodeWithText("Discard your changes?").assertIsDisplayed()
        compose.onNodeWithText("Discard").performClick()
        compose.waitForIdle()
        assertNull(model.draft.value)
        assertEquals(emptyList<String>(), client.calls)
    }

    @Test
    fun `without a budget address there is no way to open spending`() {
        showHome()
        compose.onNodeWithText("September spending").performClick()
        compose.onNodeWithText("Groceries rose.").assertExists()
        compose.onNodeWithText("Open Spending").assertDoesNotExist()
    }

    @Test
    fun `spending opens the budget address`() {
        showHome(budgetUrl = "https://doma.example/budget")
        compose.onNodeWithText("September spending").performClick()
        compose.onNodeWithText("Open Spending").performScrollTo().performClick()
        compose.waitForIdle()
        assertEquals("https://doma.example/budget", shadowOf(compose.activity).nextStartedActivity.dataString)
    }

    @Test
    fun `a card a widget asked for that has gone is explained`() {
        showHome()
        cardToOpen.value = "manualNote:gone"
        compose.mainClock.advanceTimeBy(11_000)
        compose.waitUntil(15_000) { cardToOpen.value == null }
        compose.onNodeWithText("That card is no longer on the noticeboard.").assertExists()
    }

    @Test
    fun `a card a widget asked for opens`() {
        showHome()
        cardToOpen.value = "manualNote:n1"
        compose.onNodeWithText("Edit note").assertExists()
        compose.waitForIdle()
        assertNull(cardToOpen.value)
    }

    @Test
    fun `a requested card that is no longer wanted does not open`() {
        client.server.value = Result.success(board().without("manualNote:n1"))
        cardToOpen.value = "manualNote:n1"
        showHome()
        compose.waitForIdle()

        cardToOpen.value = null
        compose.waitForIdle()
        client.server.value = Result.success(board())
        compose.waitForIdle()
        assertNull(model.openCard.value)
    }
}
