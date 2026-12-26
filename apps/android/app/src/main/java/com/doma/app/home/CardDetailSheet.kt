package com.doma.app.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.doma.app.ui.ConfirmDialog
import com.doma.app.ui.DomaSheet
import com.doma.app.ui.current
import com.doma.tokens.DomaColors

/** Everything [card] holds, with Archive, Edit for a note, and Open Spending for a spending insight unless that is null. */
@Composable
fun CardDetailSheet(
    card: OpenCard?,
    presentation: HomeBoardPresentation,
    onEdit: (BoardItem.Note) -> Unit,
    onOpenSpending: (() -> Unit)?,
    onArchive: () -> Unit,
    onClose: () -> Unit,
) {
    DomaSheet(card, onClose) { current, _ ->
        val item = current.item
        CardHeading(item, presentation)
        if (item is BoardItem.SpendingInsight) Text(item.detail, style = MaterialTheme.typography.bodyLarge)
        val facts = presentation.facts(item)
        if (facts.isNotEmpty()) FactList(facts)
        CardActions(current, onEdit, onOpenSpending, onArchive)
    }
}

@Composable
private fun CardHeading(item: BoardItem, presentation: HomeBoardPresentation) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        CardKicker(item, presentation)
        Text(presentation.title(item), style = MaterialTheme.typography.displaySmall, modifier = Modifier.semantics { heading() })
        lead(item)?.let { Text(it, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}

@Composable
private fun lead(item: BoardItem): AnnotatedString? {
    val linkStyle = SpanStyle(color = MaterialTheme.colorScheme.onSurface)
    return when (item) {
        is BoardItem.Today -> when {
            item.morning.isNotEmpty() || item.laterToday.isNotEmpty() || item.watchouts.isNotEmpty() -> null
            item.briefingStatus == BoardItem.Today.BriefingStatus.Missing -> AnnotatedString("Nothing else today.")
            else -> AnnotatedString("Nothing needs attention in the morning briefing.")
        }
        is BoardItem.Meals -> null
        is BoardItem.Note -> item.detail?.let(::AnnotatedString)
        is BoardItem.EmailNotice -> AnnotatedString(item.detail)
        is BoardItem.SpendingInsight -> AnnotatedString(item.title)
        is BoardItem.PostedNotice -> remember(item, linkStyle) {
            item.richDetail?.let { noticeText(it, linkStyle) } ?: item.detail?.let(::AnnotatedString)
        }
    }
}

@Composable
private fun CardActions(card: OpenCard, onEdit: (BoardItem.Note) -> Unit, onOpenSpending: (() -> Unit)?, onArchive: () -> Unit) {
    var isConfirmingArchive by rememberSaveable { mutableStateOf(false) }
    val item = card.item
    if (card.archiveFailed) {
        Text(
            "The card was not archived. Try again.",
            color = MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        )
    }
    Column(Modifier.padding(top = 4.dp), Arrangement.spacedBy(10.dp)) {
        if (item is BoardItem.Note) {
            CardAction("Edit note", isEnabled = !card.isArchiving) { onEdit(item) }
        }
        if (item is BoardItem.SpendingInsight && onOpenSpending != null) {
            CardAction("Open Spending", isEnabled = !card.isArchiving, onClick = onOpenSpending)
        }
        CardAction(if (card.isArchiving) "Archiving…" else "Archive", isEnabled = !card.isArchiving) { isConfirmingArchive = true }
    }
    if (isConfirmingArchive) {
        ConfirmDialog(
            title = "Archive this card?",
            detail = "It leaves the noticeboard for everyone in the household.",
            confirmLabel = "Archive",
            onConfirm = onArchive,
            onClose = { isConfirmingArchive = false },
        )
    }
}

@Composable
private fun CardAction(label: String, isEnabled: Boolean, onClick: () -> Unit) {
    OutlinedButton(
        onClick,
        Modifier.fillMaxWidth().heightIn(min = 50.dp),
        enabled = isEnabled,
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = DomaColors.warmBgCard.current,
            contentColor = MaterialTheme.colorScheme.onSurface,
        ),
    ) { Text(label, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold) }
}
