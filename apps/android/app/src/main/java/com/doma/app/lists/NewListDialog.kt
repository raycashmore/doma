package com.doma.app.lists

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

@Composable
fun NewListDialog(draft: NewList, onCreate: () -> Unit, onClose: () -> Unit) {
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text("New list") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                ListNameField(draft.name, onDone = onCreate, readOnly = draft.isSaving)
                VisibilityPicker(draft.visibility, { draft.visibility = it }, Modifier.fillMaxWidth(), enabled = !draft.isSaving)
                Text(
                    if (draft.visibility == ListVisibility.Shared) "Everyone in the household can see and edit this list." else "Only you can see this list.",
                )
                if (draft.saveFailed) {
                    Text(
                        "The list was not created. Try again.",
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                    )
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onCreate, enabled = draft.canCreate) { Text(if (draft.isSaving) "Creating…" else "Create") }
        },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    )
}
