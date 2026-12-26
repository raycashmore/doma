package com.doma.app.lists

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.doma.app.LiveState
import com.doma.app.Saves
import com.doma.app.liveState
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.transform
import kotlinx.coroutines.launch

/** An open list as shown. */
data class OpenList(
    val list: DomaList,
    val activeItems: List<DomaListItem>,
    val completedItems: List<DomaListItem>,
    val properties: List<DomaListProperty>,
    /** Null shows manual order, the only order items can be dragged in. */
    val groupingProperty: DomaListProperty?,
) {
    val groups: List<ListItemGroup>? = groupingProperty?.let { activeItems.groupedBy(it) }

    /** The property the server's AI sorts items into, if one is set up. */
    val categorisedProperty: DomaListProperty? = properties.firstOrNull { it.isCategorised }

    /** How many items the AI could sort. Null when it is not set up. */
    val unassignedCount: Int? = categorisedProperty?.let { property ->
        activeItems.count { item -> item.propertyValues.none { it.propertyId == property.id } }
    }
}

class ListItemsViewModel(
    private val listPublicId: String,
    private val client: ListsClient,
    private val saves: Saves,
    private val completions: HeldCompletions,
    private val deletions: HeldDeletions,
    private val order: HeldOrder,
    val categorisation: Categorisation,
    private val place: ListsPlace,
) : ViewModel() {
    private val retries = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)
    private val _undoOffer = MutableStateFlow<UndoOffer?>(null)
    private val heldGrouping = HeldGrouping(viewModelScope)
    private var hasOpened = false

    private val grouping: Flow<LiveState<String?>> = combine(
        viewModelScope.liveState("List grouping", retries) { client.groupingPropertyId(listPublicId) }
            .transform { saved ->
                // Sent on first, so releasing the held choice never shows the one before it.
                emit(saved)
                if (saved is LiveState.Loaded) heldGrouping.serverChanged(saved.value)
            },
        heldGrouping.choice,
    ) { saved, held -> if (held == null) saved else LiveState.Loaded(held.propertyId) }

    /** Loaded with null when the list is gone or no longer visible. */
    val openList: StateFlow<LiveState<OpenList?>> = combine(
        viewModelScope.liveState("List items", retries) { client.items(listPublicId) }.onEach(::serverChanged),
        completions.held,
        deletions.hidden,
        order.ids,
        grouping,
    ) { state, held, hidden, order, grouping ->
        when (state) {
            // Waits for the grouping, so the list does not open in one order and jump to another.
            is LiveState.Loaded -> if (grouping == LiveState.Loading) LiveState.Loading else LiveState.Loaded(
                state.value?.let { items ->
                    OpenList(
                        items.list,
                        items.activeItems(held).filter { it.id !in hidden }.inOrder(order, DomaListItem::id),
                        items.completedItems(held).filter { it.id !in hidden },
                        items.properties,
                        // A deleted property groups nothing, so the list falls back to manual order.
                        items.properties.find { it.id == (grouping as? LiveState.Loaded)?.value },
                    )
                },
            )
            LiveState.Loading -> LiveState.Loading
            LiveState.Failed -> LiveState.Failed
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(), LiveState.Loading)

    /** Until its undo is taken, another change replaces it, or the offer ends. */
    val undoOffer: StateFlow<UndoOffer?> = _undoOffer.asStateFlow()

    val isDefault: StateFlow<Boolean> = isChosen("Default list") { client.defaultList() }
    val isGroceries: StateFlow<Boolean> = isChosen("Groceries list") { client.groceriesList() }

    /** Groups whose items are hidden, for as long as the list stays open. */
    var collapsedGroups by mutableStateOf(emptySet<String>())
        private set

    val newItem = TextFieldState()

    var editing by mutableStateOf<ItemEdit?>(null)
        private set

    fun retry() {
        retries.tryEmit(Unit)
    }

    /** Clears the field at once so items can be typed in a row; text that was not saved comes back if the field is still empty. */
    fun addItems() {
        val text = newItem.text.toString().trim()
        val titles = submittedTitles(text)
        if (titles.isEmpty()) return
        newItem.clearText()
        val message = if (titles.size == 1) "“${titles.single()}” was not added." else "${titles.size} items were not added."
        val save = saves.submit({ message }) { client.addItems(listPublicId, titles) }
        viewModelScope.launch {
            if (!save.await() && newItem.text.isEmpty()) newItem.setTextAndPlaceCursorAtEnd(text)
        }
    }

    fun tickOff(item: DomaListItem) {
        offerUndo(UndoOffer.TickedOff(item))
        setCompleted(item, completed = true)
    }

    fun putBack(item: DomaListItem) {
        setCompleted(item, completed = false)
        _undoOffer.value?.let { offer -> if (offer is UndoOffer.TickedOff && offer.item.id == item.id) undoOfferEnded(offer) }
    }

    /** Hides the item. It is deleted for good when the undo offer ends. */
    fun delete(item: DomaListItem) {
        if (editing?.itemId == item.id) editing = null
        // The editor's button can be tapped again while the sheet slides away.
        if (item.id in deletions.hidden.value) return
        deletions.hide(item.id)
        offerUndo(UndoOffer.Deleted(item))
    }

    fun undo(offer: UndoOffer) {
        if (!_undoOffer.compareAndSet(offer, null)) return
        when (offer) {
            is UndoOffer.TickedOff -> setCompleted(offer.item, completed = false)
            is UndoOffer.Deleted -> deletions.show(offer.item.id)
        }
    }

    fun undoOfferEnded(offer: UndoOffer) {
        if (!_undoOffer.compareAndSet(offer, null) || offer !is UndoOffer.Deleted) return
        val save = saves.submit({ "“${offer.item.title}” was not deleted." }) { client.deleteItem(offer.item.id) }
        deletions.follow(offer.item.id, save)
    }

    /** Call when the person leaves the list or the app: a deletion still waiting on its undo is sent. */
    fun finishDeletion() {
        _undoOffer.value?.let { offer -> if (offer is UndoOffer.Deleted) undoOfferEnded(offer) }
    }

    private fun offerUndo(offer: UndoOffer) {
        finishDeletion()
        _undoOffer.value = offer
    }

    fun move(itemId: String, targetIndex: Int) {
        val shown = (openList.value as? LiveState.Loaded)?.value ?: return
        val reordered = shown.activeItems.map { it.id }.moving(itemId, targetIndex) ?: return
        // The server still counts an item whose deletion is waiting.
        finishDeletion()
        order.hold(reordered, saves.submit({ "The new order was not saved." }) { client.reorderItem(itemId, targetIndex) })
    }

    /** Null returns to manual order. */
    fun groupBy(propertyId: String?) {
        heldGrouping.hold(propertyId, saves.submit({ "The grouping was not saved." }) { client.setGroupingProperty(listPublicId, propertyId) })
    }

    fun toggleGroup(key: String) {
        collapsedGroups = if (key in collapsedGroups) collapsedGroups - key else collapsedGroups + key
    }

    /** Groups by the categorised property once items land in it, as iOS and the web do. */
    fun categorise() {
        val property = (openList.value as? LiveState.Loaded)?.value?.categorisedProperty ?: return
        // An item whose deletion is waiting is not sent to the AI.
        finishDeletion()
        val changesSoFar = saves.submit({ null }) {}
        // Not one of [saves]: the AI can take several seconds, and a tick must not wait behind it.
        categorisation.start(
            categorise = {
                // False only when the login has ended: the next person did not ask for this.
                check(changesSoFar.await())
                client.categoriseUnassigned(listPublicId)
            },
            onCategorised = { groupBy(property.id) },
        )
    }

    fun clearCompleted() {
        // Nothing cleared can be undone.
        _undoOffer.value?.let(::undoOfferEnded)
        saves.submit({ "Completed items were not cleared." }) { client.clearCompletedItems(listPublicId) }
    }

    fun rename(name: String) {
        saves.submit({ "The list was not renamed." }) { client.renameList(listPublicId, name.trim()) }
    }

    fun makeDefault() {
        saves.submit({ "The default list was not changed." }) { client.setDefaultList(listPublicId) }
    }

    fun makeGroceries() {
        saves.submit({ "The Groceries list was not changed." }) { client.setGroceriesList(listPublicId) }
    }

    /** Leave the screen as well, or it will say the list is unavailable. */
    fun deleteList() {
        val name = (openList.value as? LiveState.Loaded)?.value?.list?.name ?: return
        _undoOffer.value?.let(::undoOfferEnded)
        saves.submit({ "“$name” was not deleted." }) {
            client.deleteList(listPublicId)
            place.forget(listPublicId)
        }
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

    private fun isChosen(name: String, subscribe: () -> Flow<Result<ChosenList?>>): StateFlow<Boolean> =
        viewModelScope.liveState(name, retries, subscribe)
            .map { (it as? LiveState.Loaded)?.value?.publicId == listPublicId }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(), false)

    private fun serverChanged(state: LiveState<DomaListItems?>) {
        if (state !is LiveState.Loaded) return
        val items = state.value
        if (items == null) {
            place.forget(listPublicId)
            editing = null
            _undoOffer.value = null
            return
        }
        if (!hasOpened) {
            hasOpened = true
            place.opened(items.list)
        }
        completions.serverChanged(items)
        val hidden = deletions.hidden.value
        order.serverChanged(items.activeItems(completions.held.value).map { it.id }.filter { it !in hidden })

        // Deleted elsewhere while open or waiting here.
        val ids = (items.activeItems + items.completedItems).map { it.id }
        if (editing?.itemId?.let { it !in ids } == true) editing = null
        _undoOffer.value?.let { offer -> if (offer.item.id !in ids) _undoOffer.compareAndSet(offer, null) }
    }
}
