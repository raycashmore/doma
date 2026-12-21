package com.doma.widget

import android.app.AlarmManager
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(application = DomaWidgetTestApplication::class, sdk = [35])
class HomeWidgetAlarmsTest {
    private val context = RuntimeEnvironment.getApplication()
    private val alarms = shadowOf(context.getSystemService(AlarmManager::class.java))
    private val now = Instant.now()

    private fun summary(startsIn: Duration) = HomeWidgetSummary(
        HomeWidgetSummary.Week(
            listOf(
                HomeWidgetSummary.Event(
                    "e1", "Bins out", null,
                    (now + startsIn).toEpochMilli().toDouble(),
                    (now + startsIn + Duration.ofHours(1)).toEpochMilli().toDouble(),
                ),
            ),
        ),
    )

    @Test
    fun `the alarm is set for the board's next change`() {
        val summary = summary(Duration.ofMinutes(30))
        HomeWidgetAlarms.schedule(context, summary, now)

        val expected = HomeWidgetBoard.changeDates(summary, now, now + Duration.ofHours(24), ZoneId.systemDefault()).first()
        assertEquals(expected.toEpochMilli(), alarms.nextScheduledAlarm?.triggerAtTime)
    }

    @Test
    fun `without a summary the alarm is cancelled`() {
        HomeWidgetAlarms.schedule(context, summary(Duration.ofMinutes(30)), now)
        HomeWidgetAlarms.schedule(context, null, now)

        assertNull(alarms.nextScheduledAlarm)
    }
}
