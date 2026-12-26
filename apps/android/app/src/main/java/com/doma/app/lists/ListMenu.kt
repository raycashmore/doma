package com.doma.app.lists

import androidx.compose.foundation.layout.Box
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import com.doma.app.ui.ConfirmDialog

/** The open list's settings. [groupByMenu] draws the grouping choices, for a list that has any. */
@Composable
fun ListMenu(
    listName: String,
    isDefault: Boolean,
    isGroceries: Boolean,
    onRename: (String) -> Unit,
    onMakeDefault: () -> Unit,
    onMakeGroceries: () -> Unit,
    onDelete: () -> Unit,
    groupByMenu: (@Composable (isExpanded: Boolean, onClose: () -> Unit) -> Unit)?,
) {
    var isOpen by remember { mutableStateOf(false) }
    var isChoosingGrouping by remember { mutableStateOf(false) }
    var isRenaming by rememberSaveable { mutableStateOf(false) }
    var isConfirmingDelete by rememberSaveable { mutableStateOf(false) }

    @Composable
    fun Choice(label: String, isChosen: Boolean = false, color: Color = Color.Unspecified, onChoose: () -> Unit) = DropdownMenuItem(
        text = { Text(label, color = color) },
        trailingIcon = if (isChosen) ({ Icon(Icons.Default.Check, contentDescription = null) }) else null,
        enabled = !isChosen,
        onClick = {
            isOpen = false
            onChoose()
        },
    )

    Box {
        IconButton(onClick = { isOpen = true }) { Icon(Icons.Default.MoreVert, contentDescription = "List settings") }
        DropdownMenu(expanded = isOpen, onDismissRequest = { isOpen = false }) {
            if (groupByMenu != null) Choice("Group by") { isChoosingGrouping = true }
            Choice("Rename") { isRenaming = true }
            Choice(if (isDefault) "Default list" else "Set as default", isDefault, onChoose = onMakeDefault)
            Choice(if (isGroceries) "Groceries list" else "Set as Groceries list", isGroceries, onChoose = onMakeGroceries)
            Choice("Delete list", color = MaterialTheme.colorScheme.error) { isConfirmingDelete = true }
        }
        groupByMenu?.invoke(isChoosingGrouping) { isChoosingGrouping = false }
    }
    if (isRenaming) RenameListDialog(listName, onRename, onClose = { isRenaming = false })
    if (isConfirmingDelete) {
        ConfirmDialog(
            title = "Delete $listName?",
            detail = "This permanently deletes the list and its items.",
            confirmLabel = "Delete list",
            onConfirm = onDelete,
            onClose = { isConfirmingDelete = false },
        )
    }
}
