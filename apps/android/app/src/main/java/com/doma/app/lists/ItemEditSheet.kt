package com.doma.app.lists

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SheetValue
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp

/** Edits an item's title and notes. Closing with unsaved edits asks first. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ItemEditSheet(edit: ItemEdit, onSave: () -> Unit, onClose: () -> Unit) {
    var isConfirmingDiscard by rememberSaveable { mutableStateOf(false) }
    // A save under way finishes by itself and the fields are locked, so closing then loses nothing.
    val wouldLoseEdits by rememberUpdatedState(edit.hasChanges && !edit.isSaving)
    val requestClose = { if (wouldLoseEdits) isConfirmingDiscard = true else onClose() }
    val sheet = rememberModalBottomSheetState(
        skipPartiallyExpanded = true,
        // A swipe down springs back while there is something to lose, and asks.
        confirmValueChange = { value ->
            val stays = value == SheetValue.Hidden && wouldLoseEdits
            if (stays) isConfirmingDiscard = true
            !stays
        },
    )
    ModalBottomSheet(onDismissRequest = requestClose, sheetState = sheet) {
        // Before the sheet's own back gesture, which would leave it shrunk when closing is refused.
        BackHandler(enabled = wouldLoseEdits) { isConfirmingDiscard = true }
        ItemEditForm(edit, onSave = onSave, onCancel = requestClose)
    }
    if (isConfirmingDiscard) {
        AlertDialog(
            onDismissRequest = { isConfirmingDiscard = false },
            title = { Text("Discard your changes?") },
            confirmButton = {
                TextButton(onClick = {
                    isConfirmingDiscard = false
                    onClose()
                }) { Text("Discard") }
            },
            dismissButton = { TextButton(onClick = { isConfirmingDiscard = false }) { Text("Keep editing") } },
        )
    }
}

@Composable
fun ItemEditForm(edit: ItemEdit, onSave: () -> Unit, onCancel: () -> Unit) {
    Column(
        Modifier.verticalScroll(rememberScrollState()).padding(start = 20.dp, end = 20.dp, bottom = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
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
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TextButton(onClick = onCancel) { Text("Close") }
            Button(onClick = onSave, enabled = edit.canSave) { Text(if (edit.isSaving) "Saving…" else "Save") }
        }
    }
}
