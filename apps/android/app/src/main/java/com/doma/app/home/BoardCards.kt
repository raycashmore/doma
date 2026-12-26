package com.doma.app.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

/** Today and Meals, then what needs attention. */
@Composable
fun BoardCards(presentation: HomeBoardPresentation, onOpen: (BoardItem) -> Unit) {
    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        items(presentation.leadCards, key = { it.id }) { BoardCard(it, presentation, onOpen = { onOpen(it) }, Modifier.animateItem()) }
        item(key = "needs-attention") {
            Text(
                "Needs attention",
                style = MaterialTheme.typography.bodyLarge,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.animateItem().padding(start = 4.dp, top = 12.dp).semantics { heading() },
            )
        }
        if (presentation.attentionCards.isEmpty()) {
            item(key = "nothing-else") {
                Text(
                    if (presentation.leadCards.isEmpty()) "Nothing needs attention right now." else "Nothing else needs attention right now.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.animateItem().padding(start = 4.dp),
                )
            }
        }
        items(presentation.attentionCards, key = { it.id }) { BoardCard(it, presentation, onOpen = { onOpen(it) }, Modifier.animateItem()) }
    }
}
