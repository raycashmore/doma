package com.doma.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.launch

/**
 * Android has no widget timelines, so one alarm redraws the Home widget at the board's next change
 * time, and that redraw sets the next alarm. Exact alarms keep "Now" on time; without the
 * "Alarms & reminders" permission an inexact one still fires in Doze, up to a few minutes late.
 * Revoking the permission stops the app and cancels its alarms; the 15-minute refresh sets them again.
 * Ray chose this on 21 December 2026 (RAY-322).
 */
object HomeWidgetAlarms {
    /** As far ahead as one alarm looks; the 15-minute refresh sets a new one long before this runs out. */
    private val SPAN: Duration = Duration.ofHours(24)

    fun schedule(context: Context, summary: HomeWidgetSummary?, now: Instant = Instant.now()) {
        val alarms = context.getSystemService(AlarmManager::class.java)
        val operation = operation(context)
        val next = summary?.let { HomeWidgetBoard.changeDates(it, now, now + SPAN, ZoneId.systemDefault()).firstOrNull() }
        if (next == null) return alarms.cancel(operation)
        if (canScheduleExact(alarms)) {
            alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.toEpochMilli(), operation)
        } else {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.toEpochMilli(), operation)
        }
    }

    fun cancel(context: Context) {
        context.getSystemService(AlarmManager::class.java).cancel(operation(context))
    }

    fun canScheduleExact(context: Context): Boolean = canScheduleExact(context.getSystemService(AlarmManager::class.java))

    private fun canScheduleExact(alarms: AlarmManager) =
        android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()

    private fun operation(context: Context): PendingIntent = PendingIntent.getBroadcast(
        context,
        0,
        Intent(context, HomeWidgetChangeReceiver::class.java).setAction(ACTION_CHANGE),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    internal const val ACTION_CHANGE = "com.doma.widget.HOME_WIDGET_CHANGE"
}

/** Redraws the Home widget from its saved summary at a change time, after a clock or time zone change, and when the exact-alarm permission is granted. */
class HomeWidgetChangeReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val application = context.applicationContext as DomaApplication
        val pending = goAsync()
        application.backgroundScope.launch {
            try {
                // A failed redraw must not crash the app in the background; the next refresh retries it.
                runCatching { redrawHomeWidgets(application) }
            } finally {
                pending.finish()
            }
        }
    }
}
