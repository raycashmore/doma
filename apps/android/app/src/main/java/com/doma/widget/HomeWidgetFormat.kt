package com.doma.widget

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** The Home widget's dates: the clock time leads, and a day name shows only when it isn't today. Matches `DomaHomeWidgetFormat`. */
class HomeWidgetFormat(private val zone: ZoneId, private val locale: Locale) {
    data class Clock(val time: String, val period: String)

    data class NextClock(val lead: String?, val time: String, val period: String)

    /** "7:00" and "pm", which Next sets in two sizes. */
    fun clock(instant: Instant): Clock = Clock(format(instant, "h:mm"), format(instant, "a").lowercase(locale))

    /** Next's time: when it starts, or once it is under way, "until" when it ends, with the day when that isn't today. */
    fun nextClock(start: Instant, end: Instant, now: Instant): NextClock {
        if (start > now) return clock(start).let { NextClock(null, it.time, it.period) }
        val (time, period) = clock(end)
        return NextClock(listOfNotNull("until", day(end, now)).joinToString(" "), time, period)
    }

    /** "Wed", or null on the same day as [now]. */
    fun day(instant: Instant, now: Instant): String? =
        if (instant.atZone(zone).toLocalDate() == now.atZone(zone).toLocalDate()) null else format(instant, "EEE")

    /** A This week row's lead: "8:00" today, "Wed" on a later day, and "Today" for an all-day event today. */
    fun rowLead(event: HomeWidgetSummary.Event, now: Instant): String {
        if (event.startInstant > now) day(event.startInstant, now)?.let { return it }
        return if (event.allDay) "Today" else format(event.startInstant, "h:mm")
    }

    private fun format(instant: Instant, pattern: String): String =
        DateTimeFormatter.ofPattern(pattern, locale).withZone(zone).format(instant)
}
