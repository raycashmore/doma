package com.doma.app.home

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.doma.app.ui.KickerText
import com.doma.app.ui.cardHeadline
import com.doma.app.ui.current
import com.doma.tokens.DomaColors

/** One noticeboard card: a short, fixed amount of each item, with the rest in its sheet. */
@Composable
fun BoardCard(item: BoardItem, presentation: HomeBoardPresentation, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    Surface(
        onClick = onOpen,
        modifier = modifier.fillMaxWidth().semantics { role = Role.Button },
        shape = RoundedCornerShape(16.dp),
        color = DomaColors.warmBgCard.current,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(16.dp), Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                CardKicker(item, presentation, Modifier.weight(1f))
                Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = DomaColors.warmTextTertiary.current)
            }
            when (item) {
                is BoardItem.Today -> TodayPreview(item, presentation)
                is BoardItem.Meals -> LabelledLines(presentation.mealLines(item))
                is BoardItem.Note -> TitledPreview(item.title, item.detail)
                is BoardItem.EmailNotice -> TitledPreview(item.title, item.detail)
                is BoardItem.SpendingInsight -> TitledPreview(presentation.spendingTitle(item), item.title)
                is BoardItem.PostedNotice -> TitledPreview(item.title, item.detail)
            }
        }
    }
}

/** Why the card is there, in the accent when it is urgent. */
@Composable
fun CardKicker(item: BoardItem, presentation: HomeBoardPresentation, modifier: Modifier = Modifier) = KickerText(
    presentation.kicker(item),
    modifier,
    color = if (presentation.isUrgent(item)) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurfaceVariant,
)

@Composable
private fun TodayPreview(today: BoardItem.Today, presentation: HomeBoardPresentation) {
    val lines = presentation.todayLines(today)
    // Without a briefing the kicker already says "Today", as the meals card's kicker titles it.
    if (today.briefingStatus != BoardItem.Today.BriefingStatus.Missing) {
        Text(today.headline, style = MaterialTheme.typography.cardHeadline, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
    LabelledLines(lines.take(HomeBoardPresentation.TODAY_PREVIEW_COUNT), more = lines.size - HomeBoardPresentation.TODAY_PREVIEW_COUNT)
}

@Composable
private fun TitledPreview(title: String, detail: String?) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, style = MaterialTheme.typography.titleLarge, maxLines = 2, overflow = TextOverflow.Ellipsis)
        if (!detail.isNullOrEmpty()) {
            Text(
                detail,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/** A label beside each value, or above it when [stacksLabels]. [more] says how many lines are left out. */
@Composable
private fun LabelledLines(lines: List<HomeBoardPresentation.Line>, more: Int = 0) {
    val stacks = stacksLabels()
    // iOS uses 88, where "School lunch" would wrap here.
    val labelWidth = with(LocalDensity.current) { 96.sp.toDp() }
    val style = MaterialTheme.typography.bodyMedium
    val secondary = MaterialTheme.colorScheme.onSurfaceVariant
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        lines.forEach { line ->
            if (stacks) {
                Column {
                    Text(line.label, style = style, color = secondary)
                    Text(line.text, style = style, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(line.label, style = style, color = secondary, modifier = Modifier.width(labelWidth))
                    Text(line.text, style = style, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
        if (more > 0) {
            Text(
                "$more more today",
                style = style,
                fontWeight = FontWeight.SemiBold,
                color = secondary,
                modifier = Modifier.padding(start = if (stacks) 0.dp else labelWidth + 10.dp),
            )
        }
    }
}

/** At large text sizes a label sits above its value, so neither is squeezed. */
@Composable
fun stacksLabels(): Boolean = LocalDensity.current.fontScale >= 1.5f
