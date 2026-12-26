package com.doma.app.home

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.doma.app.ui.current
import com.doma.tokens.DomaColors

/** Labelled facts in a bordered card, each value at the row's end. */
@Composable
fun FactList(facts: List<HomeBoardPresentation.Line>) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = DomaColors.warmBgCard.current,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(horizontal = 16.dp)) {
            facts.forEachIndexed { index, fact ->
                if (index > 0) HorizontalDivider()
                FactRow(fact)
            }
        }
    }
}

@Composable
private fun FactRow(fact: HomeBoardPresentation.Line) {
    val row = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}.padding(vertical = 12.dp)
    val style = MaterialTheme.typography.bodyMedium
    val labelColor = MaterialTheme.colorScheme.onSurfaceVariant
    if (stacksLabels()) {
        Column(row, Arrangement.spacedBy(2.dp)) {
            Text(fact.label, style = style, color = labelColor)
            Text(fact.text, style = style)
        }
    } else {
        Row(row, Arrangement.spacedBy(16.dp)) {
            Text(fact.label, style = style, color = labelColor)
            Text(fact.text, style = style, textAlign = TextAlign.End, modifier = Modifier.weight(1f))
        }
    }
}
