package com.doma.app.lists

import androidx.compose.foundation.layout.Column
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics

/** How the open list groups its items, and sorting the Unassigned ones with AI where that is set up. */
@Composable
fun GroupByMenu(
    open: OpenList,
    isExpanded: Boolean,
    isCategorising: Boolean,
    onGroupBy: (propertyId: String?) -> Unit,
    onCategorise: () -> Unit,
    onClose: () -> Unit,
) {
    @Composable
    fun Choice(label: String, propertyId: String?) {
        val isChosen = open.groupingProperty?.id == propertyId
        DropdownMenuItem(
            text = { Text(label) },
            onClick = {
                onClose()
                if (!isChosen) onGroupBy(propertyId)
            },
            modifier = Modifier.semantics { selected = isChosen },
            trailingIcon = if (isChosen) ({ Icon(Icons.Default.Check, contentDescription = null) }) else null,
        )
    }

    DropdownMenu(expanded = isExpanded, onDismissRequest = onClose) {
        Choice("Manual order", propertyId = null)
        open.properties.forEach { Choice(it.name, it.id) }
        open.unassignedCount?.let { count ->
            HorizontalDivider()
            DropdownMenuItem(
                text = {
                    Column {
                        Text("Auto categorise")
                        Text(if (count == 1) "1 Unassigned item" else "$count Unassigned items", style = MaterialTheme.typography.bodySmall)
                    }
                },
                onClick = {
                    onClose()
                    onCategorise()
                },
                enabled = count > 0 && !isCategorising,
            )
        }
    }
}
