package com.doma.app.lists

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp

/** Tapping it shows or hides the group's items. */
@Composable
fun GroupHeader(group: ListItemGroup, isCollapsed: Boolean, onToggle: () -> Unit, modifier: Modifier = Modifier) {
    val turn by animateFloatAsState(if (isCollapsed) -90f else 0f, label = "Group arrow")
    Row(
        modifier
            .fillMaxWidth()
            .clickable(onClickLabel = if (isCollapsed) "Show items" else "Hide items", onClick = onToggle)
            .semantics {
                heading()
                stateDescription = if (isCollapsed) "Collapsed" else "Expanded"
            }
            .heightIn(min = 48.dp)
            .padding(horizontal = 20.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SectionTitle(group.label, group.items.size, Modifier.weight(1f))
        Icon(
            Icons.Default.KeyboardArrowDown,
            contentDescription = null,
            Modifier.size(20.dp).rotate(turn),
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
