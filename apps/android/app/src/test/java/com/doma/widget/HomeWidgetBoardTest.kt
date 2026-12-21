package com.doma.widget

import com.doma.widget.HomeWidgetBoard.RequirementRow
import com.doma.widget.HomeWidgetBoard.Tile
import java.time.Duration
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.Locale
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The same cases as `HomeWidgetBoardTests` on iOS, so both widgets keep the same rules. */
class HomeWidgetBoardTest {
    private val zone = ZoneId.of("Australia/Sydney")

    /** Tuesday 17 November 2026, 5:40 pm in Sydney. */
    private val now = at(17, 17, 40)

    private fun at(day: Int, hour: Int, minute: Int = 0): Instant =
        LocalDateTime.of(2026, 11, day, hour, minute).atZone(zone).toInstant()

    private fun event(title: String, day: Int = 17, hour: Int, allDay: Boolean = false, minute: Int = 0): HomeWidgetSummary.Event {
        val start = at(day, hour, minute)
        return HomeWidgetSummary.Event(title, title, null, start.toEpochMilli().toDouble(), (start + Duration.ofHours(1)).toEpochMilli().toDouble(), allDay)
    }

    private val pickUp = event("Pick up", hour = 19)
    private val bins = event("Bins out", hour = 20)
    private val swimming = event("Swimming", day = 18, hour = 8)
    private val shopping = HomeWidgetSummary.GroceryList("list", "Shopping", 8.0)
    private val note = HomeWidgetSummary.Note(HomeWidgetSummary.Note.Kind.manualNote, "n1", "Plumber Thursday")

    private fun summary(
        events: List<HomeWidgetSummary.Event> = listOf(pickUp, bins, swimming),
        requirements: List<HomeWidgetSummary.Event> = emptyList(),
        list: HomeWidgetSummary.GroceryList? = shopping,
        note: HomeWidgetSummary.Note? = this.note,
    ) = HomeWidgetSummary(HomeWidgetSummary.Week(events), requirements, list, note)

    private fun board(summary: HomeWidgetSummary, date: Instant = now) = HomeWidgetBoard(summary, date, zone)

    private fun requirement(title: String, hour: Int = 8, minute: Int = 0) = event(title, day = 18, hour = hour, minute = minute)

    @Test
    fun aBusyWeekShowsEveryTileInTheBoardLayout() {
        val board = board(summary())
        assertEquals(listOf(listOf(Tile.Next, Tile.List), listOf(Tile.Week, Tile.Note)), board.mediumColumns)
        assertEquals(listOf(Tile.Next, Tile.Note), board.smallTiles)
    }

    @Test
    fun tilesWithNothingToSayHide() {
        val board = board(summary(events = listOf(pickUp), list = shopping.copy(activeCount = 0.0), note = null))
        assertEquals(listOf(listOf(Tile.Next)), board.mediumColumns)
        assertEquals(listOf(Tile.Next), board.smallTiles)
    }

    @Test
    fun withNothingBookedTheNoteAndListTakeTheSpace() {
        val board = board(summary(events = emptyList()))
        assertEquals(listOf(listOf(Tile.Note, Tile.List)), board.mediumColumns)
        assertEquals(listOf(Tile.Note, Tile.List), board.smallTiles)
        assertFalse(board.isAllClear)
    }

    @Test
    fun nothingBookedListedOrPinnedIsAllClear() {
        assertTrue(board(summary(events = emptyList(), list = null, note = null)).isAllClear)
    }

    @Test
    fun aFinishedEventDropsOffAndTheNextMovesUp() {
        assertEquals(pickUp, board(summary(), at(17, 19, 30)).next)
        val afterPickUp = board(summary(), at(17, 20))
        assertEquals(bins, afterPickUp.next)
        assertEquals(listOf(swimming), afterPickUp.week)
    }

    @Test
    fun nextIsOnlyToday() {
        val board = board(summary(events = listOf(swimming)))
        assertNull(board.next)
        assertEquals(listOf(swimming), board.week)
        assertEquals(swimming, board(summary(events = listOf(swimming)), at(18, 6)).next)
    }

    @Test
    fun anEventBecomesNextTwoHoursBeforeItStarts() {
        val early = board(summary(events = listOf(pickUp)), at(17, 16, 59))
        assertNull(early.next)
        assertEquals(listOf(pickUp), early.week)
        val due = board(summary(events = listOf(pickUp)), at(17, 17))
        assertEquals(pickUp, due.next)
        assertTrue(due.week.isEmpty())
    }

    @Test
    fun overlappingRequirementsShareNextWithOneRowPerPerson() {
        val dropOff = event("Drop-off", day = 18, hour = 8)
        val summary = summary(
            events = listOf(dropOff),
            requirements = listOf(
                requirement("Sam: Sport day"), requirement("Alex: Library bag"),
                requirement("Sam: Hat", minute = 30), requirement("Return form"), requirement("Sam: Recorder", hour = 9),
            ),
            list = null,
            note = null,
        )
        val board = board(summary, at(18, 7, 20))
        assertEquals("Sam: Sport day", board.next?.title)
        assertEquals(
            listOf(RequirementRow("Sam", "Sport day · Hat"), RequirementRow("Alex", "Library bag"), RequirementRow(null, "Return form")),
            board.requirementRows,
        )
        // Next is over when the last row's requirement ends.
        assertEquals(at(18, 9, 30), board.nextEnd)
        // Ordinary events are never folded in, and requirements never reach This week.
        assertEquals(listOf(dropOff), board.week)
    }

    @Test
    fun requirementsWaitForTheLeadTimeAndAnEarlierEventGoesFirst() {
        val breakfast = event("Breakfast", day = 18, hour = 7)
        val summary = summary(events = listOf(breakfast), requirements = listOf(requirement("Sam: Sport day")), list = null, note = null)

        val early = board(summary, at(18, 4, 59))
        assertNull(early.next)
        assertEquals(listOf(breakfast), early.week)

        val atBreakfast = board(summary, at(18, 6, 30))
        assertEquals(breakfast, atBreakfast.next)
        assertTrue(atBreakfast.requirementRows.isEmpty())

        val afterBreakfast = board(summary, at(18, 8, 10))
        assertEquals("Sam: Sport day", afterBreakfast.next?.title)
        assertEquals(listOf(RequirementRow("Sam", "Sport day")), afterBreakfast.requirementRows)
    }

    @Test
    fun anEventUnderWayGivesWayToRequirements() {
        val schoolRun = event("School run", day = 18, hour = 7)
        val summary = summary(events = listOf(schoolRun), requirements = listOf(requirement("Sam: Sport day", minute = 30)), list = null, note = null)
        assertEquals("Sam: Sport day", board(summary, at(18, 7, 10)).next?.title)
    }

    @Test
    fun todaysAllDayEventStaysInThisWeekUntilNextIsDue() {
        val holiday = HomeWidgetSummary.Event(
            "Holiday", "Holiday", null, at(17, 0).toEpochMilli().toDouble(), at(18, 0).toEpochMilli().toDouble(), allDay = true,
        )
        val board = board(summary(events = listOf(holiday, pickUp)), at(17, 9))
        assertNull(board.next)
        assertEquals(listOf(holiday, pickUp), board.week)
    }

    @Test
    fun anAllDayEventNeverLeadsAsNext() {
        val holiday = event("Holiday", day = 18, hour = 0, allDay = true)
        val board = board(summary(events = listOf(holiday)))
        assertNull(board.next)
        assertEquals(listOf(holiday), board.week)
        assertEquals(listOf(listOf(Tile.Week, Tile.List), listOf(Tile.Note)), board.mediumColumns)
        assertEquals(listOf(Tile.Note, Tile.List), board.smallTiles)
    }

    @Test
    fun theBoardChangesAtEachLeadTimeStartEndAndMidnight() {
        val summary = summary(events = listOf(pickUp, bins), requirements = listOf(requirement("Sam: Hat", hour = 0)), list = null, note = null)
        val dates = HomeWidgetBoard.changeDates(summary, now, now + Duration.ofHours(24), zone)
        // Pick up's lead time, 5 pm, has passed; Bins out's is 6 pm and the midnight requirement's 10 pm.
        assertEquals(listOf(at(17, 18), at(17, 19), at(17, 20), at(17, 21), at(17, 22), at(18, 0), at(18, 1)), dates)
    }

    @Test
    fun aRowLeadsWithTheTimeTodayAndTheDayLater() {
        val format = HomeWidgetFormat(zone, Locale.forLanguageTag("en-AU"))
        assertEquals("8:00", format.rowLead(bins, now))
        assertEquals("Wed", format.rowLead(swimming, now))
        // At midnight Wednesday is today.
        assertEquals("8:00", format.rowLead(swimming, at(18, 0)))
        assertEquals("Wed", format.rowLead(event("Holiday", day = 18, hour = 0, allDay = true), now))
        assertEquals(HomeWidgetFormat.Clock("7:00", "pm"), format.clock(pickUp.startInstant))
    }

    @Test
    fun nextShowsTheStartUntilTheEventIsUnderWayThenTheEnd() {
        val format = HomeWidgetFormat(zone, Locale.forLanguageTag("en-AU"))
        val (start, end) = pickUp.startInstant to pickUp.endInstant
        assertEquals(HomeWidgetFormat.NextClock(null, "7:00", "pm"), format.nextClock(start, end, now))
        assertEquals(HomeWidgetFormat.NextClock("until", "8:00", "pm"), format.nextClock(start, end, at(17, 19)))
        assertEquals(HomeWidgetFormat.NextClock("until", "8:00", "pm"), format.nextClock(start, end, at(17, 19, 30)))
        // An overnight event names the day it ends.
        assertEquals(HomeWidgetFormat.NextClock("until Wed", "9:00", "am"), format.nextClock(start, at(18, 9), at(17, 21)))
    }

    @Test
    fun theServerSummaryDecodesWithItsExtraFields() {
        val json = """
            {"localDate":"2026-11-17","thisWeek":{"events":[{"id":"e1","title":"Bins out","start":1.7633e12,"end":1.7633036e12,"allDay":false}]},
             "requirements":[],"list":{"publicId":"l1","name":"Groceries","activeCount":8},
             "note":{"kind":"emailNotice","id":"n1","title":"Rates due","dueDate":"2026-11-20","dueState":"upcoming"}}
        """.trimIndent()
        val summary = Json { ignoreUnknownKeys = true }.decodeFromString(HomeWidgetSummary.serializer(), json)
        assertEquals(8, summary.list?.count)
        assertEquals(HomeWidgetSummary.Note.Kind.emailNotice, summary.note?.kind)
        assertEquals("Bins out", summary.thisWeek.events.single().title)
    }
}
