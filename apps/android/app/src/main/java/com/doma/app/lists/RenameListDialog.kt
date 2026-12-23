package com.doma.app.lists

import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable

@Composable
fun RenameListDialog(currentName: String, onRename: (String) -> Unit, onClose: () -> Unit) {
    val name = rememberTextFieldState(currentName)
    val rename = {
        if (name.text.isNotBlank()) {
            onClose()
            if (name.text.trim() != currentName) onRename(name.text.toString())
        }
    }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text("Rename list") },
        text = { ListNameField(name, onDone = rename) },
        confirmButton = { TextButton(onClick = rename, enabled = name.text.isNotBlank()) { Text("Save") } },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    )
}
