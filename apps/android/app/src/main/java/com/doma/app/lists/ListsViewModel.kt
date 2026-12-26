package com.doma.app.lists

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.doma.app.LiveState
import com.doma.app.Saves
import com.doma.app.liveState
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class ListsViewModel(
    private val client: ListsClient,
    private val saves: Saves,
    private val place: ListsPlace,
) : ViewModel() {
    private val retries = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)
    private val orders = ListVisibility.entries.associateWith { HeldOrder(viewModelScope) }

    val tab: StateFlow<ListVisibility> = place.tab

    /** The lists in the open tab. */
    val lists: StateFlow<LiveState<List<DomaList>>> = combine(
        viewModelScope.liveState("Visible lists", retries) { client.visibleLists() }.onEach(::serverChanged),
        place.tab,
        orders.getValue(ListVisibility.Shared).ids,
        orders.getValue(ListVisibility.Personal).ids,
    ) { state, tab, shared, personal ->
        if (state !is LiveState.Loaded) return@combine state
        val order = if (tab == ListVisibility.Shared) shared else personal
        LiveState.Loaded(state.value.filter { it.visibility == tab }.inOrder(order, DomaList::publicId))
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(), LiveState.Loading)

    var newList by mutableStateOf<NewList?>(null)
        private set

    /** A list just created, waiting to be opened. */
    var created by mutableStateOf<DomaList?>(null)
        private set

    fun retry() {
        retries.tryEmit(Unit)
    }

    fun showTab(visibility: ListVisibility) = place.showTab(visibility)

    fun move(listPublicId: String, targetIndex: Int) {
        val shown = (lists.value as? LiveState.Loaded)?.value ?: return
        val reordered = shown.map { it.publicId }.moving(listPublicId, targetIndex) ?: return
        val save = saves.submit({ "The new order was not saved." }) { client.reorderList(listPublicId, targetIndex) }
        orders.getValue(tab.value).hold(reordered, save)
    }

    fun startNewList() {
        newList = NewList()
    }

    fun closeNewList() {
        newList = null
    }

    /** Opens the list once it exists, unless the person has closed the form by then. */
    fun createList() {
        val draft = newList?.takeIf { it.canCreate } ?: return
        val name = draft.trimmedName
        val visibility = draft.visibility
        draft.isSaving = true
        draft.saveFailed = false
        var publicId: String? = null
        val message = { if (newList === draft) null else "“$name” was not created." }
        val save = saves.submit(message) { publicId = client.createList(name, visibility) }
        viewModelScope.launch {
            val saved = save.await()
            draft.isSaving = false
            draft.saveFailed = !saved
            if (saved && newList === draft) {
                newList = null
                created = publicId?.let { DomaList(it, name, visibility) }
            }
        }
    }

    fun createdOpened() {
        created = null
    }

    private fun serverChanged(state: LiveState<List<DomaList>>) {
        val lists = (state as? LiveState.Loaded)?.value ?: return
        orders.forEach { (visibility, order) ->
            order.serverChanged(lists.filter { it.visibility == visibility }.map { it.publicId })
        }
    }
}
