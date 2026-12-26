package com.doma.widget

import java.time.Instant
import kotlinx.serialization.Serializable

/** The Home widget's summary, as `packages/convex/convex/home/widgetSummary.ts` returns it. */
@Serializable
data class HomeWidgetSummary(
    /** This week's events, in start order. [HomeWidgetBoard] picks Next from them. */
    val thisWeek: Week,
    /** Timed events from the Daily requirements calendar over the next two days, in start order. They only ever show as today's Next. */
    val requirements: List<Event> = emptyList(),
    /** The Groceries list, or null when none is set up. */
    val list: GroceryList? = null,
    val note: Note? = null,
) {
    @Serializable
    data class Event(
        val id: String,
        val title: String,
        /** The first line of the event's description. */
        val detail: String? = null,
        /** Milliseconds since 1970. Convex sends numbers as floats. */
        val start: Double,
        val end: Double,
        val allDay: Boolean = false,
    ) {
        val startInstant: Instant get() = Instant.ofEpochMilli(start.toLong())
        val endInstant: Instant get() = Instant.ofEpochMilli(end.toLong())
    }

    @Serializable
    data class Week(val events: List<Event>)

    @Serializable
    data class GroceryList(val publicId: String, val name: String, val activeCount: Double) {
        val count: Int get() = activeCount.toInt()
    }

    @Serializable
    data class Note(val kind: Kind, val id: String, val title: String) {
        /** Its card on the noticeboard, as `home/activeBoard` names it. */
        val boardItemId: String get() = "${kind.name}:$id"

        @Serializable
        enum class Kind { manualNote, emailNotice }
    }
}
