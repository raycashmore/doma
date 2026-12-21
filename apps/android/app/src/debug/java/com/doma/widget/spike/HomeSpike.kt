package com.doma.widget.spike

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.util.Log
import android.widget.RemoteViews
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.appwidget.AndroidRemoteViews
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.currentState
import androidx.glance.layout.Column
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.padding
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.compose.ui.unit.dp
import com.doma.widget.R
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

// RAY-322 Doze spike (debug builds only). Throwaway: proves a countdown that runs without the
// app and redraws at set times while idle, and measures how late each alarm type fires.

private const val TAG = "DomaHomeSpike"
private const val PREFS = "doma_home_spike"
private const val STEP_MILLIS = 3 * 60_000L
private const val STEPS = 4

internal object HomeSpikeRun {
    fun start(context: Context, mode: String) {
        val now = System.currentTimeMillis()
        val targets = (1..STEPS).map { now + it * STEP_MILLIS }
        prefs(context).edit()
            .putString("targets", targets.joinToString(","))
            .putString("mode", mode)
            .apply()
        log(context, "start mode=$mode targets=${targets.joinToString { clock(it) }}")
        scheduleNext(context)
    }

    fun mode(context: Context): String = prefs(context).getString("mode", null) ?: "none"

    fun targets(context: Context): List<Long> =
        prefs(context).getString("targets", null)?.split(",")?.mapNotNull { it.toLongOrNull() }.orEmpty()

    fun scheduleNext(context: Context) {
        val now = System.currentTimeMillis()
        val next = targets(context).firstOrNull { it > now } ?: return log(context, "run complete")
        val alarms = context.getSystemService(AlarmManager::class.java)
        val operation = PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, HomeSpikeAlarmReceiver::class.java).putExtra("scheduled", next),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        when (mode(context)) {
            "nonwakeup" -> alarms.set(AlarmManager.RTC, next, operation)
            "inexact" -> alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, operation)
            "exact" -> {
                if (!alarms.canScheduleExactAlarms()) return log(context, "exact alarms not permitted")
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, operation)
            }
        }
        log(context, "scheduled ${clock(next)}")
    }

    fun log(context: Context, message: String) {
        val line = "${clock(System.currentTimeMillis())} $message"
        Log.i(TAG, line)
        File(context.filesDir, "home_spike.log").appendText(line + "\n")
    }

    fun clock(millis: Long): String = SimpleDateFormat("HH:mm:ss", Locale.ROOT).format(Date(millis))

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}

private val revision = intPreferencesKey("doma_home_spike_revision")

class HomeSpikeWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            currentState(revision)
            val now = System.currentTimeMillis()
            val targets = HomeSpikeRun.targets(context)
            val next = targets.firstOrNull { it > now }
            val phase = targets.count { it <= now }
            Column(modifier = GlanceModifier.fillMaxSize().padding(12.dp)) {
                Text("Phase $phase of ${targets.size} · ${HomeSpikeRun.mode(context)}", style = TextStyle(fontSize = 16.sp))
                Text("Drawn ${HomeSpikeRun.clock(now)}", style = TextStyle(fontSize = 14.sp))
                if (next == null) {
                    Text("No change pending", style = TextStyle(fontSize = 14.sp))
                } else {
                    Text("Next change ${HomeSpikeRun.clock(next)}", style = TextStyle(fontSize = 14.sp))
                    val countdown = RemoteViews(context.packageName, R.layout.doma_home_spike_countdown).apply {
                        val base = SystemClock.elapsedRealtime() + (next - now)
                        setChronometer(R.id.doma_home_spike_countdown, base, null, true)
                        setChronometerCountDown(R.id.doma_home_spike_countdown, true)
                    }
                    AndroidRemoteViews(countdown)
                }
            }
        }
    }
}

class HomeSpikeWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = HomeSpikeWidget()
}

private fun redraw(context: Context, receiver: BroadcastReceiver, after: () -> Unit) {
    val pending = receiver.goAsync()
    CoroutineScope(Dispatchers.Default).launch {
        try {
            GlanceAppWidgetManager(context).getGlanceIds(HomeSpikeWidget::class.java).forEach { id ->
                updateAppWidgetState(context, id) { it[revision] = (it[revision] ?: 0) + 1 }
                HomeSpikeWidget().update(context, id)
            }
            after()
        } finally {
            pending.finish()
        }
    }
}

class HomeSpikeAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val scheduled = intent.getLongExtra("scheduled", 0L)
        val late = (System.currentTimeMillis() - scheduled) / 1000
        HomeSpikeRun.log(context, "fired for ${HomeSpikeRun.clock(scheduled)} late=${late}s")
        redraw(context, this) {
            HomeSpikeRun.log(context, "redrawn for ${HomeSpikeRun.clock(scheduled)}")
            HomeSpikeRun.scheduleNext(context)
        }
    }
}

class HomeSpikeControlReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        HomeSpikeRun.start(context, intent.getStringExtra("mode") ?: "inexact")
        redraw(context, this) {}
    }
}
