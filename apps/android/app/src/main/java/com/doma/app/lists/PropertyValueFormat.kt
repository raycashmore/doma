package com.doma.app.lists

import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Property values as text, in the iOS app's formats. */
object PropertyValueFormat {
    /** Plain digits with no grouping. */
    fun number(value: Double, locale: Locale = Locale.getDefault()): String =
        DecimalFormat("0.###############", DecimalFormatSymbols(locale)).format(value)

    /** The year shows only when it is not this one. */
    fun date(date: LocalDate, today: LocalDate = LocalDate.now(), locale: Locale = Locale.getDefault()): String =
        DateTimeFormatter.ofPattern(if (date.year == today.year) "d MMM" else "d MMM yyyy", locale).format(date)
}
