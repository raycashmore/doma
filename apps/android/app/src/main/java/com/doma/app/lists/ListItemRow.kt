package com.doma.app.lists

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.Placeholder
import androidx.compose.ui.text.PlaceholderVerticalAlign
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.doma.app.ui.current
import com.doma.tokens.DomaColors
import com.doma.widget.R

/** The ring ticks the item off or back on; the rest of the row opens it for editing. */
@Composable
fun ListItemRow(
    item: DomaListItem,
    isCompleted: Boolean,
    onToggle: () -> Unit,
    onEdit: () -> Unit,
    accessibilityActions: List<CustomAccessibilityAction>,
    modifier: Modifier = Modifier,
) {
    Row(modifier.fillMaxWidth().padding(start = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier
                .size(48.dp)
                .toggleable(value = isCompleted, role = Role.Checkbox, onValueChange = { onToggle() })
                .semantics { contentDescription = if (isCompleted) "Put back ${item.title}" else "Tick off ${item.title}" },
            contentAlignment = Alignment.Center,
        ) {
            CompletionRing(isCompleted)
        }
        Column(
            Modifier
                .weight(1f)
                .clickable(onClickLabel = "Edit", onClick = onEdit)
                .semantics { customActions = accessibilityActions }
                .heightIn(min = 48.dp)
                .padding(end = 20.dp, top = 8.dp, bottom = 8.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
        ) {
            Text(
                titleText(item),
                inlineContent = if (item.isFromPaprika) paprikaMark else emptyMap(),
                style = MaterialTheme.typography.bodyLarge,
                color = if (isCompleted) DomaColors.warmTextTertiary.current else MaterialTheme.colorScheme.onSurface,
                textDecoration = if (isCompleted) TextDecoration.LineThrough else null,
            )
            if (!isCompleted && !item.notes.isNullOrBlank()) {
                Text(
                    item.notes,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

/** The mark follows the last word, so it wraps with the title. */
private fun titleText(item: DomaListItem) = buildAnnotatedString {
    append(item.title)
    if (item.isFromPaprika) {
        append(" ")
        appendInlineContent(PAPRIKA_MARK, alternateText = ", from Paprika")
    }
}

private const val PAPRIKA_MARK = "paprika"

private val paprikaMark = mapOf(
    PAPRIKA_MARK to InlineTextContent(Placeholder(0.8.em, 0.8.em, PlaceholderVerticalAlign.TextCenter)) {
        Icon(painterResource(R.drawable.ic_basket), contentDescription = null, tint = DomaColors.warmTextTertiary.current)
    },
)

@Composable
private fun CompletionRing(isCompleted: Boolean) {
    if (isCompleted) {
        Box(Modifier.size(22.dp).background(MaterialTheme.colorScheme.secondary, CircleShape), contentAlignment = Alignment.Center) {
            Icon(Icons.Default.Check, contentDescription = null, Modifier.size(16.dp), tint = DomaColors.warmBgCard.current)
        }
    } else {
        Box(Modifier.size(22.dp).border(1.5.dp, MaterialTheme.colorScheme.outline, CircleShape))
    }
}
