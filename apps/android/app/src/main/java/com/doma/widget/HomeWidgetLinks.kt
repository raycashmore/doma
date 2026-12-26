package com.doma.widget

import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.provider.CalendarContract
import java.time.Instant

/** Where the Home widget's tiles open outside [DomaLink]. */
object HomeWidgetLinks {
    /** The phone's calendar, at [at]. */
    fun calendar(at: Instant): Intent = Intent(
        Intent.ACTION_VIEW,
        ContentUris.withAppendedId(CalendarContract.CONTENT_URI.buildUpon().appendPath("time").build(), at.toEpochMilli()),
    ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    /** The app as it was left, for a widget with no summary to open. */
    fun app(context: Context): Intent = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}
