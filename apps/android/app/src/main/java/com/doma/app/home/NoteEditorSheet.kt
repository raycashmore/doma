package com.doma.app.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import com.doma.app.ui.DomaSheet

/** Writes or edits a shared note while [draft] is set. Nothing is sent until Save. */
@Composable
fun NoteEditorSheet(draft: NoteDraft?, onSave: () -> Unit, onClose: () -> Unit) {
    // A save under way finishes by itself and the fields are locked, so closing then loses nothing.
    DomaSheet(draft, onClose, hasUnsavedChanges = { it.hasChanges && !it.isSaving }) { current, requestClose ->
        NoteForm(current, onSave, onCancel = requestClose)
    }
}

@Composable
private fun NoteForm(draft: NoteDraft, onSave: () -> Unit, onCancel: () -> Unit) {
    val sentences = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences)
    Text(
        if (draft.noteId == null) "New note" else "Edit note",
        style = MaterialTheme.typography.headlineSmall,
        modifier = Modifier.semantics { heading() },
    )
    OutlinedTextField(draft.title, Modifier.fillMaxWidth(), readOnly = draft.isSaving, label = { Text("Title") }, keyboardOptions = sentences)
    OutlinedTextField(
        draft.detail,
        Modifier.fillMaxWidth(),
        readOnly = draft.isSaving,
        label = { Text("Detail") },
        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3),
        keyboardOptions = sentences,
    )
    DueDateField(draft)
    val problem = draft.problem?.takeIf { draft.hasChanges }
    if (problem != null || draft.saveFailed) {
        Text(
            problem ?: "The note was not saved. Try again.",
            color = if (problem != null) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        )
    }
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp, Alignment.End), Alignment.CenterVertically) {
        TextButton(onClick = onCancel) { Text("Cancel") }
        Button(onClick = onSave, enabled = draft.canSave) { Text(if (draft.isSaving) "Saving…" else "Save") }
    }
}
