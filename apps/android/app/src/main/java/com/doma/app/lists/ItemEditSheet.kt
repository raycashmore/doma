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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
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

/**
 * Edits an item's title and notes while [edit] is set. However it is cleared, the sheet slides away
 * before it leaves the screen.
 */
@Composable
fun ItemEditSheet(edit: ItemEdit?, onSave: () -> Unit, onClose: () -> Unit) {
    var shown by remember { mutableStateOf(edit) }
    LaunchedEffect(edit) { if (edit != null) shown = edit }
    shown?.let { current ->
        key(current) {
            EditSheet(current, isClosing = edit !== current, onSave = onSave, onClose = onClose, onHidden = { shown = null })
        }
    }
}

/** Closing with unsaved edits asks first. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EditSheet(edit: ItemEdit, isClosing: Boolean, onSave: () -> Unit, onClose: () -> Unit, onHidden: () -> Unit) {
    var isConfirmingDiscard by rememberSaveable { mutableStateOf(false) }
    // A save under way finishes by itself and the fields are locked, so closing then loses nothing.
    val wouldLoseEdits by rememberUpdatedState(edit.hasChanges && !edit.isSaving && !isClosing)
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
    LaunchedEffect(isClosing) {
        if (!isClosing) return@LaunchedEffect
        // A touch can interrupt the slide; the sheet still has to go.
        try {
            sheet.hide()
        } finally {
            onHidden()
        }
    }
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
