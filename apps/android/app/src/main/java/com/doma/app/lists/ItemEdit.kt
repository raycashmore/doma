package com.doma.app.lists

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/**
 * One item's edits until they are saved. Only a field changed here is written, so a household
 * member's edit to the other survives. A retry after a partial save sends only what remains.
 */
class ItemEdit(val item: DomaListItem) {
    val itemId = item.id
    val title = TextFieldState(item.title)
    val notes = TextFieldState(item.notes.orEmpty())
    private var savedTitle by mutableStateOf(item.title.trim())
    private var savedNotes by mutableStateOf(item.notes.orEmpty().trim())

    var isSaving by mutableStateOf(false)
    var saveFailed by mutableStateOf(false)

    private val editedTitle get() = title.text.toString().trim()
    private val editedNotes get() = notes.text.toString().trim()

    val hasChanges: Boolean get() = editedTitle != savedTitle || editedNotes != savedNotes
    val canSave: Boolean get() = !isSaving && editedTitle.isNotEmpty() && hasChanges

    /** The writes this edit needs now. */
    fun pendingSave(client: ListsClient): suspend () -> Unit {
        val newTitle = editedTitle.takeIf { it != savedTitle }
        val newNotes = editedNotes.takeIf { it != savedNotes }
        return {
            if (newTitle != null) {
                client.renameItem(itemId, newTitle)
                savedTitle = newTitle
            }
            if (newNotes != null) {
                client.setItemNotes(itemId, newNotes)
                savedNotes = newNotes
            }
        }
    }
}
