package com.doma.app.lists

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.doma.app.ui.DomaSheet

/** Names a new list while [draft] is set. */
@Composable
fun NewListSheet(draft: NewList?, onCreate: () -> Unit, onClose: () -> Unit) {
    DomaSheet(draft, onClose) { current, requestClose -> NewListForm(current, onCreate, onCancel = requestClose) }
}

@Composable
private fun NewListForm(draft: NewList, onCreate: () -> Unit, onCancel: () -> Unit) {
    Text("New list", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
    ListNameField(draft.name, onDone = onCreate, readOnly = draft.isSaving)
    VisibilityPicker(draft.visibility, { draft.visibility = it }, Modifier.fillMaxWidth(), enabled = !draft.isSaving)
    Text(
        if (draft.visibility == ListVisibility.Shared) "Everyone in the household can see and edit this list." else "Only you can see this list.",
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
    if (draft.saveFailed) {
        Text(
            "The list was not created. Try again.",
            color = MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        )
    }
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp, Alignment.End), Alignment.CenterVertically) {
        TextButton(onClick = onCancel) { Text("Cancel") }
        Button(onClick = onCreate, enabled = draft.canCreate) { Text(if (draft.isSaving) "Creating…" else "Create") }
    }
}
