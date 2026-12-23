package com.doma.app.lists

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import com.doma.app.ui.DomaSheet

/** Edits an item's title and notes while [edit] is set. */
@Composable
fun ItemEditSheet(edit: ItemEdit?, onSave: () -> Unit, onDelete: (DomaListItem) -> Unit, onClose: () -> Unit) {
    // A save under way finishes by itself and the fields are locked, so closing then loses nothing.
    DomaSheet(edit, onClose, hasUnsavedChanges = { it.hasChanges && !it.isSaving }) { current, requestClose ->
        ItemEditForm(current, onSave, onDelete = { onDelete(current.item) }, onCancel = requestClose)
    }
}

@Composable
private fun ItemEditForm(edit: ItemEdit, onSave: () -> Unit, onDelete: () -> Unit, onCancel: () -> Unit) {
    val sentences = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences)
    OutlinedTextField(edit.title, Modifier.fillMaxWidth(), readOnly = edit.isSaving, label = { Text("Title") }, keyboardOptions = sentences)
    OutlinedTextField(edit.notes, Modifier.fillMaxWidth(), readOnly = edit.isSaving, label = { Text("Notes") }, keyboardOptions = sentences)
    if (edit.saveFailed) {
        Text(
            "Some changes were not saved. Save to try again.",
            color = MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        )
    }
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        IconButton(
            onClick = onDelete,
            // Lines the icon up with the fields.
            modifier = Modifier.offset(x = (-12).dp),
            enabled = !edit.isSaving,
            colors = IconButtonDefaults.iconButtonColors(contentColor = MaterialTheme.colorScheme.error),
        ) { Icon(Icons.Default.Delete, contentDescription = "Delete item") }
        Spacer(Modifier.weight(1f))
        TextButton(onClick = onCancel) { Text("Close") }
        Button(onClick = onSave, enabled = edit.canSave) { Text(if (edit.isSaving) "Saving…" else "Save") }
    }
}
