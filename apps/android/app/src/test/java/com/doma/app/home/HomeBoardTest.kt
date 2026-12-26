package com.doma.app.home

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The rules the iOS `HomeBoardTests` cover, less the iPad layout. */
class HomeBoardTest {
    private fun replacing(old: String, new: String): HomeBoard {
        check(old in BOARD_JSON)
        return board(BOARD_JSON.replace(old, new))
    }

    private fun todayOnly(status: String, laterToday: String = "") = board(
        """
        {"localDate":"2026-11-15","timeZone":"Australia/Sydney","items":[
          {"kind":"today","id":"today:2026-11-15","briefingStatus":"$status","headline":"Today",
           "generatedAt":null,"morning":[],"laterToday":[$laterToday],"watchouts":[]}]}
        """,
    )

    private val dentist = """{"id":"e","title":"Dentist","start":1794725100000.0,"end":1794727800000.0,"allDay":false,"who":[]}"""

    @Test
    fun `decodes every kind and skips unknown ones`() {
        val items = board().items
        assertEquals(
            listOf("today:2026-11-15", "meals:2026-11-15", "manualNote:n1", "emailNotice:e1", "spendingInsight:2026-09", "webhookNotice:w1"),
            items.map { it.id },
        )
        assertEquals(
            listOf("today", "meals", "manualNote", "forwardedEmail", "monthlySpendingInsight", "webhookNotice"),
            items.map { it.archiveSourceKind },
        )
        assertEquals(BoardItem.Meals("meals:2026-11-15", schoolLunch = "Chicken wraps", dinner = null), items[1])
    }

    @Test
    fun `hides meals when nothing is planned`() {
        val presentation = HomeBoardPresentation(replacing("\"schoolLunch\":\"Chicken wraps\"", "\"schoolLunch\":null"))
        assertEquals(listOf("today:2026-11-15"), presentation.leadCards.map { it.id })
    }

    @Test
    fun `hides today without a briefing or anything later`() {
        fun leads(board: HomeBoard) = HomeBoardPresentation(board).leadCards.size
        assertEquals(0, leads(todayOnly("missing")))
        assertEquals(0, leads(todayOnly("empty")))
        assertEquals(1, leads(todayOnly("missing", dentist)))
        assertEquals(1, leads(todayOnly("available")))
    }

    @Test
    fun `words kickers and titles for the household`() {
        val board = board()
        val presentation = HomeBoardPresentation(board)
        assertEquals("Sunday 15 November", presentation.headerDate)
        assertEquals(
            listOf("Morning briefing · 8:30 am", "Today's meals", "Overdue · Fri 13 Nov", "Due Tue 17 Nov", "Spending insight", "Due today"),
            board.items.map(presentation::kicker),
        )
        assertEquals(listOf("manualNote:n1", "webhookNotice:w1"), board.items.filter(presentation::isUrgent).map { it.id })
        assertEquals("September spending", presentation.spendingTitle(board.card()))
        val lastYear = replacing("\"period\":\"2026-09\"", "\"period\":\"2025-12\"")
        assertEquals("December 2025 spending", HomeBoardPresentation(lastYear).spendingTitle(lastYear.card()))
    }

    @Test
    fun `lists today in briefing order`() {
        val board = board()
        assertEquals(
            listOf(
                HomeBoardPresentation.Line("Morning", "Child A — swimming bag"),
                HomeBoardPresentation.Line("Afternoon", "Adult B — Dentist · 5:45 pm"),
                HomeBoardPresentation.Line("Watch out", "Bins go out tonight"),
            ),
            HomeBoardPresentation(board).todayLines(board.card()),
        )
    }

    @Test
    fun `words today without a briefing`() {
        val board = todayOnly("missing", dentist)
        val presentation = HomeBoardPresentation(board)
        assertEquals("Today", presentation.kicker(board.items.single()))
        assertEquals(listOf(HomeBoardPresentation.Line("5:45 pm", "Dentist")), presentation.todayLines(board.card()))
    }

    @Test
    fun `an email notice lists when it is due and when it arrived`() {
        val board = board()
        assertEquals(
            listOf("Due" to "Tuesday 17 November", "From" to "School office", "Received" to "Wed 11 Nov, 1:12 pm"),
            HomeBoardPresentation(board).facts(board.card<BoardItem.EmailNotice>()).map { it.label to it.text },
        )
    }

    @Test
    fun `a note draft checks the server's limits`() {
        fun draft(title: String, detail: String = "") = NoteDraft(LocalDate.of(2026, 11, 15)).apply {
            this.title.edit { append(title) }
            this.detail.edit { append(detail) }
        }
        assertEquals("Add a title.", draft("").problem)
        assertNull(draft("  Plumber Tuesday  ").problem)
        assertEquals("Plumber Tuesday", draft("  Plumber Tuesday  ").trimmedTitle)
        assertNotNull(draft("a".repeat(81)).problem)
        assertNotNull(draft("Plumber", "b".repeat(1_001)).problem)
        assertNull(draft("Plumber", "   ").trimmedDetail)
        // The server counts UTF-16 units, so 41 emoji are 82 and too long.
        assertNotNull(draft("🧺".repeat(41)).problem)
        assertNull(draft("🧺".repeat(40)).problem)
    }

    @Test
    fun `a note draft keeps the saved due day`() {
        val draft = NoteDraft(LocalDate.of(2026, 11, 15), editing = board().card())
        assertEquals("2026-11-13", draft.dueDate)
        assertFalse(draft.hasChanges)
        draft.hasDueDate = false
        assertNull(draft.dueDate)
        assertTrue(draft.hasChanges)
    }
}
