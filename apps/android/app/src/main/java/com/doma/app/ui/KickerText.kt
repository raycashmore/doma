package com.doma.app.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import java.util.Locale

/** A small capitals line above a title, spoken as it was written. */
@Composable
fun KickerText(text: String, modifier: Modifier = Modifier, color: Color = MaterialTheme.colorScheme.onSurfaceVariant) {
    Text(
        text.uppercase(Locale.ENGLISH),
        style = MaterialTheme.typography.kicker,
        color = color,
        modifier = modifier.semantics { contentDescription = text },
    )
}
