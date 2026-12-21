package com.doma.widget

import java.time.Duration
import java.time.Instant
import java.time.ZoneId

/**
 * What the Home widget shows at one moment, worked out from a summary fetched earlier. Finished
 * events drop off and the next one moves up, so redrawing at [changeDates] stays right between
 * fetches. Keep these rules in step with `DomaHomeWidgetBoard` in DomaKit.
 */
class HomeWidgetBoard(summary: HomeWidgetSummary, val date: Instant, private val zone: ZoneId) {
    enum class Tile { Next, Week, List, Note }

    /** One person's daily requirements, from titles such as "Sam: Sport day". */
    data class RequirementRow(
        /** The name before the colon, or null when the title has none. */
        val who: String?,
        /** What they need, joined with " · " when they need several things. */
        val what: String,
    )

    /** Today's next timed event, once it is within [LEAD_TIME] of starting or has started. */
    val next: HomeWidgetSummary.Event?

    /** When Next is daily requirements: those that overlap the first, one row per person. */
    val requirementRows: List<RequirementRow>

    /** When Next is over: its end, or for daily requirements the last end among the rows. */
    val nextEnd: Instant?

    /** The events after [next], in start order. */
    val week: List<HomeWidgetSummary.Event>

    /** Hidden when nothing is on it. */
    val list: HomeWidgetSummary.GroceryList? = summary.list?.takeIf { it.count > 0 }
    val note: HomeWidgetSummary.Note? = summary.note

    init {
        val known = summary.thisWeek.events.filter { it.endInstant > date }
        val today = date.atZone(zone).toLocalDate()
        val isDue = { event: HomeWidgetSummary.Event ->
            !event.allDay && event.endInstant > date && event.startInstant <= date + LEAD_TIME &&
                (event.startInstant <= date || event.startInstant.atZone(zone).toLocalDate() == today)
        }
        val nextEvent = known.firstOrNull(isDue)
        val firstRequirement = summary.requirements.firstOrNull(isDue)
        // Requirements go first unless an event starts before them; one already under way gives way.
        if (firstRequirement != null &&
            (nextEvent == null || firstRequirement.start <= nextEvent.start || nextEvent.startInstant <= date)
        ) {
            next = firstRequirement
            val group = summary.requirements.filter { requirement ->
                requirement == firstRequirement ||
                    (requirement.endInstant > date && requirement.start < firstRequirement.end && requirement.end > firstRequirement.start)
            }
            requirementRows = rows(group)
            nextEnd = group.maxOf { it.endInstant }
        } else {
            next = nextEvent
            requirementRows = emptyList()
            nextEnd = nextEvent?.endInstant
        }
        val chosen = next
        week = known.filter { it != chosen && (chosen == null || it.start >= chosen.start) }
    }

    val isAllClear: Boolean get() = next == null && week.isEmpty() && list == null && note == null

    /**
     * Medium: Next and List on the left, This week and Note on the right. With nothing booked, the
     * note and the list stack across the width. The first tile in a column takes the space the
     * others leave.
     */
    val mediumColumns: List<List<Tile>>
        get() = when {
            next != null -> listOf(present(Tile.Next, Tile.List), present(Tile.Week, Tile.Note))
            week.isNotEmpty() -> listOf(present(Tile.Week, Tile.List), present(Tile.Note))
            else -> listOf(present(Tile.Note, Tile.List))
        }.filter { it.isNotEmpty() }

    /** Small: Next and one more, the note before the list. With nothing timed, the note and the list; This week only fills a gap. */
    val smallTiles: List<Tile>
        get() = if (next != null) {
            listOf(Tile.Next) + present(Tile.Note, Tile.List).take(1)
        } else {
            present(Tile.Note, Tile.List, Tile.Week).take(2)
        }

    private fun present(vararg tiles: Tile): List<Tile> = tiles.filter { tile ->
        when (tile) {
            Tile.Next -> next != null
            Tile.Week -> week.isNotEmpty()
            Tile.List -> list != null
            Tile.Note -> note != null
        }
    }

    companion object {
        /** How long before an event starts it becomes Next. Until then This week holds it. */
        val LEAD_TIME: Duration = Duration.ofHours(2)

        /**
         * When the board next changes by itself: each event's start and end, when it comes within
         * [LEAD_TIME], and each midnight, so events become Next in time, finished ones leave and
         * "Wed" becomes today.
         */
        fun changeDates(summary: HomeWidgetSummary, after: Instant, until: Instant, zone: ZoneId): List<Instant> {
            val events = summary.thisWeek.events + summary.requirements
            val dates = events.flatMapTo(mutableSetOf()) { listOf(it.startInstant - LEAD_TIME, it.startInstant, it.endInstant) }
            var midnight = after.atZone(zone).toLocalDate().plusDays(1).atStartOfDay(zone).toInstant()
            while (midnight <= until) {
                dates += midnight
                midnight = midnight.atZone(zone).toLocalDate().plusDays(1).atStartOfDay(zone).toInstant()
            }
            return dates.filter { it > after && it <= until }.sorted()
        }

        /** One row per person, in the order they first appear. */
        internal fun rows(requirements: List<HomeWidgetSummary.Event>): List<RequirementRow> {
            val things = LinkedHashMap<String?, MutableList<String>>()
            requirements.forEach { requirement ->
                val (who, what) = parse(requirement.title)
                things.getOrPut(who) { mutableListOf() } += what
            }
            return things.map { (who, what) -> RequirementRow(who, what.joinToString(" · ")) }
        }

        private fun parse(title: String): Pair<String?, String> {
            val colon = title.indexOf(':')
            if (colon < 0) return null to title
            val who = title.substring(0, colon).trim()
            val what = title.substring(colon + 1).trim()
            return if (who.isEmpty() || what.isEmpty()) null to title else who to what
        }
    }
}
