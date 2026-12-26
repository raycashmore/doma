package com.doma.app.lists

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.doma.app.ui.current
import com.doma.tokens.DomaColors

/** A section's name and how many items it holds. */
@Composable
fun SectionTitle(title: String, count: Int, modifier: Modifier = Modifier) {
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
            title,
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.weight(1f, fill = false).alignByBaseline(),
        )
        Text(
            "$count",
            style = MaterialTheme.typography.bodyMedium,
            color = DomaColors.warmTextTertiary.current,
            modifier = Modifier.alignByBaseline(),
        )
    }
}
