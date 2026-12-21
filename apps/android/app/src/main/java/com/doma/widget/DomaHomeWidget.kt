package com.doma.widget

import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.os.Build
import android.os.SystemClock
import android.widget.RemoteViews
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.LocalSize
import androidx.glance.action.Action
import androidx.glance.action.clickable
import androidx.glance.appwidget.AndroidRemoteViews
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.currentState
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxHeight
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.doma.tokens.DomaColorPair
import com.doma.tokens.DomaColors
import java.time.Instant
import java.time.ZoneId
import java.util.Locale
import kotlin.math.floor

/** The Home widget: what's next, the rest of the week, the Groceries count and the top note, as on iOS. */
class DomaHomeWidget : GlanceAppWidget() {
    // Exact, so LocalSize is the real size: rows are fitted to it, as Glance has no ViewThatFits.
    override val sizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val application = context.applicationContext as DomaApplication
        provideContent {
            // The summary lives in the encrypted store; this revision makes saves to it redraw the widget.
            currentState(WidgetGlanceState.revision)
            val summary = application.widgetStateStore.readHomeSummary()
            when {
                !application.account.isSignedIn -> HomeMessage("Signed out", "Open Doma to sign in.", HomeWidgetLinks.app(context))
                summary == null -> HomeMessage("Couldn't load", "Doma will try again soon.", HomeWidgetLinks.app(context))
                else -> HomeBoardContent(HomeWidgetBoard(summary, Instant.now(), ZoneId.systemDefault()), application.configuration.listsPwaUrl)
            }
        }
    }

    internal companion object {
        /** Narrower than this is the small layout. */
        val MEDIUM_WIDTH = 250.dp
    }
}

class DomaHomeWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = DomaHomeWidget()

    // Placed, or the phone restarted (which clears alarms): fetch a fresh summary, which redraws and sets the next alarm.
    override fun onUpdate(context: Context, appWidgetManager: android.appwidget.AppWidgetManager, appWidgetIds: IntArray) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        WidgetRefreshWork.enqueueNow(context)
    }

    override fun onDisabled(context: Context) {
        super.onDisabled(context)
        HomeWidgetAlarms.cancel(context)
    }
}

/** Redraws every Home widget from the saved summary and sets the alarm for its next change. */
suspend fun redrawHomeWidgets(application: DomaApplication) {
    val ids = GlanceAppWidgetManager(application).getGlanceIds(DomaHomeWidget::class.java)
    if (ids.isEmpty()) return HomeWidgetAlarms.cancel(application)
    ids.forEach { id ->
        updateAppWidgetState(application, id) { it[WidgetGlanceState.revision] = (it[WidgetGlanceState.revision] ?: 0) + 1 }
        DomaHomeWidget().update(application, id)
    }
    val summary = if (application.account.isSignedIn) application.widgetStateStore.readHomeSummary() else null
    HomeWidgetAlarms.schedule(application, summary)
}

private fun color(pair: DomaColorPair) = ColorProvider(day = Color(pair.light), night = Color(pair.dark))

private object HomeStyle {
    val background = color(DomaColors.warmBgCard)
    val tile = color(DomaColors.warmBgCardSoft)
    val primary = color(DomaColors.warmTextPrimary)
    val secondary = color(DomaColors.warmTextSecondary)
    val accent = color(DomaColors.warmAccent)
    val ring = color(DomaColors.checkRing)

    val inset = 8.dp
    val gap = 6.dp
    val tilePadding = 10.dp
    val lineTileHeight = 38.dp
    val corner = 14.dp

    val kicker = 11.sp
    val detail = 12.sp
    val supporting = 14.sp
    val sectionHeader = 15.sp
    val displayInline = 17.sp
    val displaySmall = 28.sp
}

/** How much a line of text at [size] takes, at the phone's font size: Glance has no ViewThatFits. */
@Composable
private fun lineHeight(size: TextUnit): Dp = (size.value * LocalContext.current.resources.configuration.fontScale * 1.3f).dp

@Composable
internal fun HomeBoardContent(board: HomeWidgetBoard, listsPwaUrl: String) {
    val context = LocalContext.current
    val isSmall = LocalSize.current.width < DomaHomeWidget.MEDIUM_WIDTH
    val root = GlanceModifier.fillMaxSize().background(HomeStyle.background).padding(HomeStyle.inset)
    if (board.isAllClear) {
        return Box(modifier = root.clickable(actionStartActivity(HomeWidgetLinks.home(context, listsPwaUrl)))) {
            HomeTile(GlanceModifier.fillMaxSize(), fills = true) { HomeAllClear() }
        }
    }
    val columns = if (isSmall) listOf(board.smallTiles) else board.mediumColumns
    // A small widget has one tap target, so it opens what its first tile is about.
    val whole = if (isSmall) columns.first().first().let { destination(context, listsPwaUrl, board, it) } else null
    Row(modifier = whole?.let { root.clickable(actionStartActivity(it)) } ?: root) {
        columns.forEachIndexed { index, column ->
            if (index > 0) Spacer(GlanceModifier.width(HomeStyle.gap))
            Column(modifier = GlanceModifier.defaultWeight().fillMaxHeight()) {
                column.forEachIndexed { row, tile ->
                    if (row > 0) Spacer(GlanceModifier.height(HomeStyle.gap))
                    val action = if (isSmall) null else actionStartActivity(destination(context, listsPwaUrl, board, tile))
                    val size = if (row == 0) GlanceModifier.defaultWeight() else GlanceModifier.height(lineTileHeight())
                    HomeTile(size, fills = row == 0, action = action) {
                        HomeBoardTile(board, tile, leads = row == 0, others = column.size - 1)
                    }
                }
            }
        }
    }
}

private fun destination(context: Context, listsPwaUrl: String, board: HomeWidgetBoard, tile: HomeWidgetBoard.Tile): Intent = when (tile) {
    HomeWidgetBoard.Tile.Next, HomeWidgetBoard.Tile.Week -> HomeWidgetLinks.calendar(board.next?.startInstant ?: board.date)
    HomeWidgetBoard.Tile.List -> board.list?.let { HomeWidgetLinks.list(context, listsPwaUrl, it) } ?: HomeWidgetLinks.app(context)
    HomeWidgetBoard.Tile.Note -> board.note?.let { HomeWidgetLinks.note(context, listsPwaUrl, it) } ?: HomeWidgetLinks.app(context)
}

/** A soft tile. One that fills takes the height its column leaves; the rest are one-line tiles of one height. */
@Composable
private fun HomeTile(size: GlanceModifier, fills: Boolean, action: Action? = null, content: @Composable () -> Unit) {
    val sized = size.fillMaxWidth().background(HomeStyle.tile).cornerRadius(HomeStyle.corner)
        .padding(horizontal = HomeStyle.tilePadding, vertical = if (fills) 8.dp else 0.dp)
    Box(
        modifier = action?.let { sized.clickable(it) } ?: sized,
        contentAlignment = if (fills) Alignment.TopStart else Alignment.CenterStart,
    ) { content() }
}

@Composable
private fun lineTileHeight(): Dp = HomeStyle.lineTileHeight * LocalContext.current.resources.configuration.fontScale.coerceAtLeast(1f)

@Composable
private fun HomeBoardTile(board: HomeWidgetBoard, tile: HomeWidgetBoard.Tile, leads: Boolean, others: Int) {
    // The height this tile has: the column's, less the one-line tiles below it.
    val height = LocalSize.current.height - HomeStyle.inset * 2 - (lineTileHeight() + HomeStyle.gap) * others - 16.dp
    when (tile) {
        HomeWidgetBoard.Tile.Next -> board.next?.let { HomeNextTile(board, it, height) }
        HomeWidgetBoard.Tile.Week -> if (leads) HomeWeekTile(board, height) else HomeWeekLine(board)
        HomeWidgetBoard.Tile.List -> board.list?.let { HomeListTile(it, isLarge = leads) }
        HomeWidgetBoard.Tile.Note -> board.note?.let { HomeNoteTile(it, isLarge = leads) }
    }
}

private fun format() = HomeWidgetFormat(ZoneId.systemDefault(), Locale.getDefault())

@Composable
private fun HomeKicker(title: String, dot: Boolean = false) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        if (dot) {
            HomeNoteDot()
            Spacer(GlanceModifier.width(6.dp))
        }
        Text(title.uppercase(), maxLines = 1, style = TextStyle(fontSize = HomeStyle.kicker, color = HomeStyle.secondary))
    }
}

@Composable
private fun HomeNoteDot() {
    Box(modifier = GlanceModifier.size(6.dp).cornerRadius(3.dp).background(HomeStyle.accent)) {}
}

/**
 * Today's next event: the kicker with a live countdown, the clock time, then the title. Once under
 * way, the countdown is to its end and the time is when it ends. Daily requirements show one row
 * per person instead, and when the rows don't fit, the time shrinks to one line.
 */
@Composable
private fun HomeNextTile(board: HomeWidgetBoard, event: HomeWidgetSummary.Event, height: Dp) {
    val end = board.nextEnd ?: event.endInstant
    val underWay = event.startInstant <= board.date
    val clock = format().nextClock(event.startInstant, end, board.date)
    val rows = board.requirementRows
    val kicker = lineHeight(HomeStyle.kicker)
    val rowHeight = lineHeight(HomeStyle.supporting)
    val largeFits = kicker + lineHeight(HomeStyle.displaySmall) + rowHeight * rows.size <= height
    // One sentence for TalkBack, as iOS reads its kicker as one Text.
    val spoken = listOfNotNull(
        if (underWay) "Now" else "Next",
        rows.takeIf { it.isNotEmpty() }?.joinToString(", ") { listOfNotNull(it.who, it.what).joinToString(" ") } ?: event.title,
        listOfNotNull(clock.lead ?: "at", "${clock.time} ${clock.period}").joinToString(" "),
    ).joinToString(", ")
    Column(modifier = GlanceModifier.semantics { contentDescription = spoken }) {
        HomeCountdown(underWay, if (underWay) end else event.startInstant, board.date)
        if (rows.isEmpty() || largeFits) {
            HomeLargeClock(clock)
        } else {
            Text(
                listOfNotNull(clock.lead, "${clock.time}${clock.period}").joinToString(" "),
                maxLines = 1,
                style = TextStyle(fontSize = HomeStyle.displayInline, color = HomeStyle.accent),
            )
        }
        if (rows.isEmpty()) {
            Text(event.title, maxLines = 1, style = TextStyle(fontSize = HomeStyle.sectionHeader, fontWeight = FontWeight.Medium, color = HomeStyle.primary))
            event.detail?.let { Text(it, maxLines = 1, style = TextStyle(fontSize = HomeStyle.detail, color = HomeStyle.secondary)) }
        } else {
            val clockHeight = if (largeFits) lineHeight(HomeStyle.displaySmall) else lineHeight(HomeStyle.displayInline)
            val shown = floor((height - kicker - clockHeight).value / rowHeight.value).toInt().coerceIn(1, rows.size)
            rows.take(shown).forEach { row ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    row.who?.let {
                        Text(it, maxLines = 1, style = TextStyle(fontSize = HomeStyle.detail, fontWeight = FontWeight.Bold, color = HomeStyle.secondary))
                        Spacer(GlanceModifier.width(7.dp))
                    }
                    Text(row.what, maxLines = 1, style = TextStyle(fontSize = HomeStyle.supporting, fontWeight = FontWeight.Bold, color = HomeStyle.primary))
                }
            }
        }
    }
}

/** "NEXT · 56:12" or "NOW · ENDS 29:40": the launcher counts the chronometer down between redraws, without the app. */
@Composable
private fun HomeCountdown(underWay: Boolean, target: Instant, now: Instant) {
    val context = LocalContext.current
    val countdown = RemoteViews(context.packageName, R.layout.doma_home_countdown).apply {
        val base = SystemClock.elapsedRealtime() + (target.toEpochMilli() - now.toEpochMilli())
        setChronometer(R.id.doma_home_countdown, base, null, true)
        setChronometerCountDown(R.id.doma_home_countdown, true)
        val secondary = DomaColors.warmTextSecondary
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // The launcher picks the colour for the current theme, as Glance's day/night colours do.
            setColorInt(R.id.doma_home_countdown, "setTextColor", secondary.light.toInt(), secondary.dark.toInt())
        } else {
            val night = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
            setTextColor(R.id.doma_home_countdown, (if (night) secondary.dark else secondary.light).toInt())
        }
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(
            if (underWay) "NOW · ENDS " else "NEXT · ",
            maxLines = 1,
            style = TextStyle(fontSize = HomeStyle.kicker, color = HomeStyle.secondary),
        )
        AndroidRemoteViews(countdown)
    }
}

@Composable
private fun HomeLargeClock(clock: HomeWidgetFormat.NextClock) {
    Row(verticalAlignment = Alignment.Bottom) {
        clock.lead?.let {
            Text(it, maxLines = 1, style = TextStyle(fontSize = HomeStyle.displayInline, color = HomeStyle.secondary))
            Spacer(GlanceModifier.width(6.dp))
        }
        Text(clock.time, maxLines = 1, style = TextStyle(fontSize = HomeStyle.displaySmall, color = HomeStyle.accent))
        Spacer(GlanceModifier.width(2.dp))
        Text(clock.period, maxLines = 1, style = TextStyle(fontSize = HomeStyle.displayInline, color = HomeStyle.accent))
    }
}

/** The events after Next, as many rows as fit. */
@Composable
private fun HomeWeekTile(board: HomeWidgetBoard, height: Dp) {
    val rowHeight = lineHeight(HomeStyle.supporting) + 2.dp
    val shown = floor((height - lineHeight(HomeStyle.kicker) - 3.dp).value / rowHeight.value).toInt().coerceIn(1, board.week.size.coerceAtLeast(1))
    val format = format()
    val leadWidth = lineHeight(HomeStyle.detail) * 2.3f
    Column {
        HomeKicker("This week")
        Spacer(GlanceModifier.height(3.dp))
        board.week.take(shown).forEach { event ->
            Row(modifier = GlanceModifier.padding(bottom = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                // One width for "10:30" or "Wed", so the titles line up as in iOS's grid.
                Text(
                    format.rowLead(event, board.date),
                    maxLines = 1,
                    modifier = GlanceModifier.width(leadWidth),
                    style = TextStyle(fontSize = HomeStyle.detail, color = HomeStyle.secondary),
                )
                Spacer(GlanceModifier.width(6.dp))
                Text(event.title, maxLines = 1, style = TextStyle(fontSize = HomeStyle.supporting, color = HomeStyle.primary))
            }
        }
    }
}

/** This week in a one-line tile: its first event only. */
@Composable
private fun HomeWeekLine(board: HomeWidgetBoard) {
    val event = board.week.firstOrNull() ?: return
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(format().rowLead(event, board.date), maxLines = 1, style = TextStyle(fontSize = HomeStyle.detail, color = HomeStyle.secondary))
        Spacer(GlanceModifier.width(8.dp))
        Text(event.title, maxLines = 1, style = TextStyle(fontSize = HomeStyle.supporting, color = HomeStyle.primary))
    }
}

/** The list's name and how many items are still to get. */
@Composable
private fun HomeListTile(list: HomeWidgetSummary.GroceryList, isLarge: Boolean) {
    Row(
        modifier = GlanceModifier.fillMaxWidth().semantics { contentDescription = "${list.name}, ${list.count} to get" },
        verticalAlignment = if (isLarge) Alignment.Top else Alignment.CenterVertically,
    ) {
        Box(modifier = GlanceModifier.size(12.dp).cornerRadius(6.dp).background(HomeStyle.ring)) {}
        Spacer(GlanceModifier.width(6.dp))
        Text(list.name, maxLines = 1, modifier = GlanceModifier.defaultWeight(), style = TextStyle(fontSize = HomeStyle.supporting, color = HomeStyle.primary))
        Text(
            list.count.toString(),
            maxLines = 1,
            style = TextStyle(fontSize = if (isLarge) HomeStyle.displaySmall else HomeStyle.sectionHeader, color = HomeStyle.accent),
        )
    }
}

/** The top note: one line under another tile, or as many lines as fit when it leads. */
@Composable
private fun HomeNoteTile(note: HomeWidgetSummary.Note, isLarge: Boolean) {
    if (isLarge) {
        Column {
            HomeKicker("Note", dot = true)
            Spacer(GlanceModifier.height(4.dp))
            Text(note.title, style = TextStyle(fontSize = HomeStyle.supporting, color = HomeStyle.primary))
        }
    } else {
        Row(verticalAlignment = Alignment.CenterVertically) {
            HomeNoteDot()
            Spacer(GlanceModifier.width(8.dp))
            Text(note.title, maxLines = 1, style = TextStyle(fontSize = HomeStyle.supporting, color = HomeStyle.primary))
        }
    }
}

@Composable
private fun HomeAllClear() {
    Column(modifier = GlanceModifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
        Text("All clear", style = TextStyle(fontSize = HomeStyle.displaySmall, color = HomeStyle.primary))
        Text("Nothing booked, listed or pinned this week", style = TextStyle(fontSize = HomeStyle.detail, color = HomeStyle.secondary))
    }
}

@Composable
internal fun HomeMessage(title: String, detail: String, open: Intent) {
    Box(modifier = GlanceModifier.fillMaxSize().background(HomeStyle.background).padding(HomeStyle.inset).clickable(actionStartActivity(open))) {
        HomeTile(GlanceModifier.fillMaxSize(), fills = true) {
            Column {
                Text(title, style = TextStyle(fontSize = HomeStyle.sectionHeader, fontWeight = FontWeight.Medium, color = HomeStyle.primary))
                Spacer(GlanceModifier.height(4.dp))
                Text(detail, style = TextStyle(fontSize = HomeStyle.detail, color = HomeStyle.secondary))
            }
        }
    }
}
