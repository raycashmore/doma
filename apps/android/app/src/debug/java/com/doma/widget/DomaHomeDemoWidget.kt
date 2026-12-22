package com.doma.widget

import android.content.Context
import androidx.glance.GlanceId
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.provideContent
import java.time.Duration
import java.time.Instant
import java.time.ZoneId

/** Debug builds only: the real Home board drawn from placeholder events, to check layouts on an emulator without signing in. */
class DomaHomeDemoWidget : GlanceAppWidget() {
    override val sizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val now = Instant.now()
        provideContent { HomeBoardContent(HomeWidgetBoard(sample(now), now, ZoneId.systemDefault()), "https://doma.example/lists") }
    }

    private fun sample(now: Instant): HomeWidgetSummary {
        fun event(id: String, title: String, startsIn: Duration, detail: String? = null) = HomeWidgetSummary.Event(
            id, title, detail, (now + startsIn).toEpochMilli().toDouble(), (now + startsIn + Duration.ofMinutes(30)).toEpochMilli().toDouble(),
        )
        return HomeWidgetSummary(
            thisWeek = HomeWidgetSummary.Week(
                listOf(
                    event("1", "Pick up Sam", Duration.ofMinutes(20), "Dancing"),
                    event("2", "Bins out", Duration.ofHours(3)),
                    event("3", "Swimming", Duration.ofHours(26)),
                    event("4", "Dentist", Duration.ofHours(50)),
                ),
            ),
            list = HomeWidgetSummary.GroceryList("sample", "Groceries", 8.0),
            note = HomeWidgetSummary.Note(HomeWidgetSummary.Note.Kind.manualNote, "sample", "Plumber Thursday morning"),
        )
    }
}

class DomaHomeDemoWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = DomaHomeDemoWidget()
}
