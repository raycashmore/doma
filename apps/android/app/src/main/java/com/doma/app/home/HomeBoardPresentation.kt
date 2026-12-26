package com.doma.app.home

import java.time.DateTimeException
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.TemporalAccessor
import java.util.Locale

/**
 * What the noticeboard shows, decided from the server's board: which cards are worth a place, and
 * the words on them. Dates and times use the household's time zone. Keep these rules in step with
 * the iOS `HomeBoardPresentation`.
 */
class HomeBoardPresentation(private val board: HomeBoard) {
    private val zone = try {
        ZoneId.of(board.timeZone)
    } catch (_: DateTimeException) {
        ZoneId.systemDefault()
    }

    val today: LocalDate? get() = date(board.localDate)

    /** Today and Meals, when they have something to say. */
    val leadCards: List<BoardItem> = board.items.filter { item ->
        when (item) {
            is BoardItem.Today -> isWorthShowing(item)
            is BoardItem.Meals -> item.schoolLunch != null || item.dinner != null
            else -> false
        }
    }

    /** Notes and notices, in the server's order (most urgent notes first). */
    val attentionCards: List<BoardItem> = board.items.filter { it !is BoardItem.Today && it !is BoardItem.Meals }

    /** "Sunday 15 November". */
    val headerDate: String get() = longDate(board.localDate).orEmpty()

    fun kicker(item: BoardItem): String = when (item) {
        is BoardItem.Today -> when {
            item.briefingStatus == BoardItem.Today.BriefingStatus.Missing -> "Today"
            item.generatedAt == null -> "Morning briefing"
            else -> "Morning briefing · ${time(item.generatedAt)}"
        }
        is BoardItem.Meals -> "Today's meals"
        is BoardItem.Note -> dueLabel(item.dueState, item.dueDate) ?: "Shared note"
        is BoardItem.EmailNotice -> dueLabel(item.dueState, item.dueDate) ?: when (item.priority) {
            BoardItem.EmailNotice.Priority.High -> "High priority"
            BoardItem.EmailNotice.Priority.Medium -> "Forwarded email"
            BoardItem.EmailNotice.Priority.Low -> "Quiet notice"
        }
        is BoardItem.SpendingInsight -> "Spending insight"
        is BoardItem.PostedNotice -> dueLabel(item.dueState, item.dueDate) ?: "Notice"
    }

    /** Overdue and due-today cards carry the accent; nothing else does. */
    fun isUrgent(item: BoardItem): Boolean {
        val state = when (item) {
            is BoardItem.Note -> item.dueState
            is BoardItem.EmailNotice -> item.dueState
            is BoardItem.PostedNotice -> item.dueState
            is BoardItem.Today, is BoardItem.Meals, is BoardItem.SpendingInsight -> DueState.None
        }
        return state == DueState.Overdue || state == DueState.DueToday
    }

    /** The heading of a card's sheet. */
    fun title(item: BoardItem): String = when (item) {
        is BoardItem.Today -> item.headline
        is BoardItem.Meals -> "Today's meals"
        is BoardItem.Note -> item.title
        is BoardItem.EmailNotice -> item.title
        is BoardItem.SpendingInsight -> spendingTitle(item)
        is BoardItem.PostedNotice -> item.title
    }

    /** "September spending"; the year is added when the insight is from another year. */
    fun spendingTitle(insight: BoardItem.SpendingInsight): String {
        val month = date("${insight.period}-01") ?: return "Spending"
        val isThisYear = insight.period.take(4) == board.localDate.take(4)
        return "${format(month, if (isThisYear) "MMMM" else "MMMM yyyy")} spending"
    }

    /** One labelled line, such as "Morning" and what to pack. */
    data class Line(val label: String, val text: String)

    /** Morning items, then events later today, then watch-outs, worded as on the web. */
    fun todayLines(today: BoardItem.Today): List<Line> {
        // Without a briefing the events can fall at any time of day, so each is labelled with its own.
        val isUnbriefed = today.briefingStatus == BoardItem.Today.BriefingStatus.Missing
        return today.morning.map { Line("Morning", withWho(it.who, it.text)) } +
            today.laterToday.map { event ->
                val title = withWho(event.who, event.title)
                val start = if (event.allDay) "All day" else time(event.start)
                if (isUnbriefed) Line(start, title) else Line("Afternoon", "$title · $start")
            } +
            today.watchouts.map { Line("Watch out", it.text) }
    }

    fun mealLines(meals: BoardItem.Meals): List<Line> =
        listOf(Line("School lunch", meals.schoolLunch ?: NOT_PLANNED), Line("Dinner", meals.dinner ?: NOT_PLANNED))

    /** The facts listed in a card's sheet. */
    fun facts(item: BoardItem): List<Line> = when (item) {
        is BoardItem.Today -> todayLines(item)
        is BoardItem.Meals -> mealLines(item)
        is BoardItem.Note -> listOfNotNull(dateLine("Due", item.dueDate))
        is BoardItem.EmailNotice ->
            listOfNotNull(dateLine("Due", item.dueDate)) + item.facts.map { Line(it.label, it.value) } + Line("Received", receivedAt(item))
        is BoardItem.SpendingInsight -> emptyList()
        is BoardItem.PostedNotice -> listOfNotNull(dateLine("Date", item.dueDate)) + Line("From", item.from)
    }

    /** "Tue 10 Nov, 8:12 am". */
    private fun receivedAt(notice: BoardItem.EmailNotice): String =
        "${format(moment(notice.occurredAt), "EEE d MMM")}, ${time(notice.occurredAt)}"

    private fun dateLine(label: String, day: String?): Line? = day?.let(::longDate)?.let { Line(label, it) }

    private fun dueLabel(state: DueState, dueDate: String?): String? {
        val day = dueDate?.let(::date)?.let { format(it, "EEE d MMM") }
        return when (state) {
            DueState.None -> null
            DueState.DueToday -> "Due today"
            DueState.Overdue -> if (day != null) "Overdue · $day" else "Overdue"
            DueState.Upcoming -> if (day != null) "Due $day" else "Due soon"
        }
    }

    private fun longDate(day: String): String? = date(day)?.let { format(it, "EEEE d MMMM") }

    /** "8:12 am". */
    private fun time(milliseconds: Double): String = moment(milliseconds).let { "${format(it, "h:mm")} ${format(it, "a").lowercase(LOCALE)}" }

    private fun moment(milliseconds: Double) = Instant.ofEpochMilli(milliseconds.toLong()).atZone(zone)

    companion object {
        /** The card shows this many lines of Today, then says how many more the sheet holds. */
        const val TODAY_PREVIEW_COUNT = 2

        private const val NOT_PLANNED = "Not planned"

        /** Doma's household writes dates the Australian way: "Fri 13 Nov". */
        private val LOCALE: Locale = Locale.forLanguageTag("en-AU")

        /** "Fri 13 Nov 2026", for a note's due date. */
        fun dueDate(day: LocalDate): String = format(day, "EEE d MMM yyyy")

        /** A `YYYY-MM-DD` day. */
        fun date(day: String): LocalDate? = try {
            LocalDate.parse(day)
        } catch (_: DateTimeException) {
            null
        }

        private fun format(at: TemporalAccessor, pattern: String): String = DateTimeFormatter.ofPattern(pattern, LOCALE).format(at)

        private fun withWho(who: List<String>, text: String) = if (who.isEmpty()) text else "${who.joinToString()} — $text"

        /** A briefing that never ran, or had nothing to say, earns a card only for events later today. */
        private fun isWorthShowing(today: BoardItem.Today) = today.briefingStatus == BoardItem.Today.BriefingStatus.Available ||
            today.laterToday.isNotEmpty() || today.morning.isNotEmpty() || today.watchouts.isNotEmpty()
    }
}
