package com.doma.app.ui

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable

/** Asks before something that cannot be undone. [onClose] runs for either answer, before [onConfirm]. */
@Composable
fun ConfirmDialog(
    title: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onClose: () -> Unit,
    detail: String? = null,
    dismissLabel: String = "Cancel",
) {
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(title) },
        text = detail?.let { { Text(it) } },
        confirmButton = {
            TextButton(onClick = {
                onClose()
                onConfirm()
            }) { Text(confirmLabel, color = MaterialTheme.colorScheme.error) }
        },
        dismissButton = { TextButton(onClick = onClose) { Text(dismissLabel) } },
    )
}
