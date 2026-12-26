package com.doma.app.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

/** Whether the note has a due date, and which. */
@Composable
fun DueDateField(draft: NoteDraft) {
    var isPicking by rememberSaveable { mutableStateOf(false) }
    Row(
        Modifier
            .fillMaxWidth()
            .toggleable(draft.hasDueDate, enabled = !draft.isSaving, role = Role.Switch, onValueChange = { draft.hasDueDate = it })
            .heightIn(min = 48.dp),
        Arrangement.SpaceBetween,
        Alignment.CenterVertically,
    ) {
        Text("Due date", style = MaterialTheme.typography.bodyLarge)
        Switch(draft.hasDueDate, onCheckedChange = null, enabled = !draft.isSaving)
    }
    if (draft.hasDueDate) {
        val day = HomeBoardPresentation.dueDate(draft.pickedDate)
        OutlinedButton(
            onClick = { isPicking = true },
            modifier = Modifier.fillMaxWidth().semantics { contentDescription = "Change due date, $day" },
            enabled = !draft.isSaving,
        ) { Text(day) }
    }
    if (isPicking) {
        DueDateDialog(
            draft.pickedDate,
            onPick = {
                draft.pickedDate = it
                isPicking = false
            },
            onClose = { isPicking = false },
        )
    }
}

/** The picker works in UTC midnights, whatever the phone's own zone. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DueDateDialog(date: LocalDate, onPick: (LocalDate) -> Unit, onClose: () -> Unit) {
    val state = rememberDatePickerState(date.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli())
    DatePickerDialog(
        onDismissRequest = onClose,
        confirmButton = {
            val picked = state.selectedDateMillis
            TextButton(
                onClick = { if (picked != null) onPick(Instant.ofEpochMilli(picked).atZone(ZoneOffset.UTC).toLocalDate()) },
                enabled = picked != null,
            ) { Text("OK") }
        },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    ) { DatePicker(state) }
}
