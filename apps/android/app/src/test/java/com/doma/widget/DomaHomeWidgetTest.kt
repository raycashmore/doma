package com.doma.widget

import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.DpSize
import androidx.glance.appwidget.testing.unit.runGlanceAppWidgetUnitTest
import androidx.glance.appwidget.testing.unit.hasStartActivityClickAction
import androidx.glance.testing.unit.hasText
import androidx.glance.testing.unit.hasTextEqualTo
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = DomaWidgetTestApplication::class, sdk = [35])
class DomaHomeWidgetTest {
    // Midday, so the event 30 minutes later is still today: Next leaves out tomorrow's events.
    private val now = Instant.parse("2026-12-27T12:00:00Z")
    private val zone = ZoneId.of("UTC")

    private fun event(title: String, startsIn: Duration, detail: String? = null) = HomeWidgetSummary.Event(
        id = title,
        title = title,
        detail = detail,
        start = (now + startsIn).toEpochMilli().toDouble(),
        end = (now + startsIn + Duration.ofHours(1)).toEpochMilli().toDouble(),
    )

    private val pickUp = event("Pick up", Duration.ofMinutes(30), detail = "Dancing")
    private val swimming = event("Swimming", Duration.ofDays(2))
    private val groceries = HomeWidgetSummary.GroceryList("groceries", "Groceries", 8.0)
    private val note = HomeWidgetSummary.Note(HomeWidgetSummary.Note.Kind.manualNote, "n1", "Plumber Thursday")

    private fun board(events: List<HomeWidgetSummary.Event> = listOf(pickUp, swimming), list: HomeWidgetSummary.GroceryList? = groceries, note: HomeWidgetSummary.Note? = this.note) =
        HomeWidgetBoard(HomeWidgetSummary(HomeWidgetSummary.Week(events), list = list, note = note), now, zone)

    @Test
    fun `the medium widget shows next, this week, the list and the note`() = runGlanceAppWidgetUnitTest {
        setContext(RuntimeEnvironment.getApplication())
        setAppWidgetSize(DpSize(320.dp, 160.dp))
        provideComposable { HomeBoardContent(board()) }

        onNode(hasText("Pick up")).assertExists()
        onNode(hasText("Dancing")).assertExists()
        onNode(hasText("NEXT · ")).assertExists()
        onNode(hasText("THIS WEEK")).assertExists()
        onNode(hasText("Swimming")).assertExists()
        onNode(hasText("Groceries")).assertExists()
        onNode(hasTextEqualTo("8")).assertExists()
        onNode(hasText("Plumber Thursday")).assertExists()
    }

    @Test
    fun `the small widget shows next and the note, not the week or the list`() = runGlanceAppWidgetUnitTest {
        setContext(RuntimeEnvironment.getApplication())
        setAppWidgetSize(DpSize(150.dp, 150.dp))
        provideComposable { HomeBoardContent(board()) }

        onNode(hasText("Pick up")).assertExists()
        onNode(hasText("Plumber Thursday")).assertExists()
        onNode(hasText("Swimming")).assertDoesNotExist()
        onNode(hasText("Groceries")).assertDoesNotExist()
    }

    @Test
    fun `in a small widget with nothing next, this week takes one line under the note`() = runGlanceAppWidgetUnitTest {
        setContext(RuntimeEnvironment.getApplication())
        setAppWidgetSize(DpSize(150.dp, 150.dp))
        provideComposable { HomeBoardContent(board(events = listOf(swimming), list = null)) }

        onNode(hasText("Plumber Thursday")).assertExists()
        onNode(hasText("Swimming")).assertExists()
        onNode(hasText("THIS WEEK")).assertDoesNotExist()
    }

    @Test
    fun `an event under way reads now and counts to its end`() = runGlanceAppWidgetUnitTest {
        setContext(RuntimeEnvironment.getApplication())
        setAppWidgetSize(DpSize(320.dp, 160.dp))
        val underWay = event("School run", Duration.ofMinutes(-10))
        provideComposable { HomeBoardContent(board(events = listOf(underWay))) }

        onNode(hasText("NOW · ENDS ")).assertExists()
        onNode(hasText("until")).assertExists()
    }

    @Test
    fun `nothing booked listed or pinned is all clear`() = runGlanceAppWidgetUnitTest {
        setContext(RuntimeEnvironment.getApplication())
        setAppWidgetSize(DpSize(320.dp, 160.dp))
        provideComposable { HomeBoardContent(board(events = emptyList(), list = null, note = null)) }

        onNode(hasText("All clear")).assertExists()
    }

    @Test
    fun `signed out says so`() = runGlanceAppWidgetUnitTest {
        setContext(RuntimeEnvironment.getApplication())
        provideComposable { HomeMessage("Signed out", "Open Doma to sign in.", android.content.Intent()) }

        onNode(hasText("Signed out")).assertExists()
    }

    @Test
    fun `the list and the note open in the app`() = runGlanceAppWidgetUnitTest {
        val context = RuntimeEnvironment.getApplication()
        setContext(context)
        setAppWidgetSize(DpSize(320.dp, 160.dp))
        provideComposable { HomeBoardContent(board()) }

        onNode(hasStartActivityClickAction(DomaLink.OpenList("groceries").intent(context))).assertExists()
        onNode(hasStartActivityClickAction(DomaLink.Card("manualNote:n1").intent(context))).assertExists()
    }

    @Test
    fun `all clear opens the noticeboard`() = runGlanceAppWidgetUnitTest {
        val context = RuntimeEnvironment.getApplication()
        setContext(context)
        provideComposable { HomeBoardContent(board(events = emptyList(), list = null, note = null)) }

        onNode(hasStartActivityClickAction(DomaLink.Home.intent(context))).assertExists()
    }
}
