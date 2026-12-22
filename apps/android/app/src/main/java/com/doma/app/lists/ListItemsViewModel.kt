package com.doma.app.lists

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/** An open list as shown. */
data class OpenList(val list: DomaList, val activeItems: List<DomaListItem>, val hasCompletedItems: Boolean)

class ListItemsViewModel(
    private val listPublicId: String,
    private val client: ListsClient,
    private val saves: ListSaves,
    private val completions: HeldCompletions,
) : ViewModel() {
    private val retries = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)
    private val _undoOffer = MutableStateFlow<DomaListItem?>(null)

    /** Loaded with null when the list is gone or no longer visible. */
    val openList: StateFlow<LiveState<OpenList?>> = combine(
        viewModelScope.liveState("List items", retries) { client.items(listPublicId) }.onEach(::serverChanged),
        completions.held,
    ) { state, held ->
        when (state) {
            is LiveState.Loaded -> LiveState.Loaded(
                state.value?.let { items ->
                    val hasCompletedItems = items.completedItems.isNotEmpty() || items.activeItems.any { held[it.id]?.completed == true }
                    OpenList(items.list, items.activeItems(held), hasCompletedItems)
                },
            )
            LiveState.Loading -> LiveState.Loading
            LiveState.Failed -> LiveState.Failed
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(), LiveState.Loading)

    /** The item last ticked off, until its undo is taken or the offer ends. */
    val undoOffer: StateFlow<DomaListItem?> = _undoOffer.asStateFlow()

    val newItem = TextFieldState()

    var editing by mutableStateOf<ItemEdit?>(null)
        private set

    fun retry() {
        retries.tryEmit(Unit)
    }

    /** Clears the field at once so items can be typed in a row; text that was not saved comes back if the field is still empty. */
    fun addItem() {
        val title = newItem.text.toString().trim()
        if (title.isEmpty()) return
        newItem.clearText()
        val save = saves.submit({ "“$title” was not added." }) { client.addItem(listPublicId, title) }
        viewModelScope.launch {
            if (!save.await() && newItem.text.isEmpty()) newItem.setTextAndPlaceCursorAtEnd(title)
        }
    }

    fun tickOff(item: DomaListItem) {
        setCompleted(item, completed = true)
        _undoOffer.value = item
    }

    fun undoTickOff(item: DomaListItem) = setCompleted(item, completed = false)

    fun undoOfferEnded(item: DomaListItem) {
        _undoOffer.compareAndSet(item, null)
    }

    private fun setCompleted(item: DomaListItem, completed: Boolean) {
        val save = saves.submit({ "The change to “${item.title}” was not saved." }) { client.setCompleted(item.id, completed) }
        completions.hold(listPublicId, item.id, completed, save)
    }

    fun edit(item: DomaListItem) {
        editing = ItemEdit(item)
    }

    fun closeEdit() {
        editing = null
    }

    fun saveEdit() {
        val edit = editing?.takeIf { it.canSave } ?: return
        edit.isSaving = true
        edit.saveFailed = false
        // Once the editor is closed, nothing on screen would say so.
        val message = { if (editing === edit) null else "The change to “${edit.title.text}” was not saved." }
        val save = saves.submit(message, edit.pendingSave(client))
        viewModelScope.launch {
            val saved = save.await()
            edit.isSaving = false
            edit.saveFailed = !saved
            if (saved && editing === edit) editing = null
        }
    }

    private fun serverChanged(state: LiveState<DomaListItems?>) {
        val items = (state as? LiveState.Loaded)?.value ?: return
        completions.serverChanged(items)
        val edited = editing?.itemId ?: return
        // Deleted elsewhere while open here.
        if ((items.activeItems + items.completedItems).none { it.id == edited }) editing = null
    }
}
