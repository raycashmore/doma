package com.doma.app.lists

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.filterNotNull

/** Records the calls. [beforeSave] can hold a save open or fail it. Tests push server values themselves. */
class FakeListsClient(initial: DomaListItems? = null) : ListsClient {
    val server = MutableStateFlow(initial?.let { Result.success<DomaListItems?>(it) })
    val calls = mutableListOf<String>()
    var beforeSave: suspend (String) -> Unit = {}

    override val isConnected: Flow<Boolean> = MutableStateFlow(true)
    override fun visibleLists(): Flow<Result<List<DomaList>>> = error("unused")
    override fun items(listPublicId: String): Flow<Result<DomaListItems?>> = server.filterNotNull()

    override suspend fun addItem(listPublicId: String, title: String) = save("add $title")
    override suspend fun setCompleted(itemId: String, completed: Boolean) = save(if (completed) "tick $itemId" else "untick $itemId")
    override suspend fun renameItem(itemId: String, title: String) = save("rename $itemId $title")
    override suspend fun setItemNotes(itemId: String, notes: String) = save("notes $itemId $notes")

    private suspend fun save(call: String) {
        beforeSave(call)
        calls += call
    }
}

val groceries = DomaList("list_1", "Groceries", ListVisibility.Shared)
val milk = DomaListItem("milk", "Milk")
val eggs = DomaListItem("eggs", "Eggs", notes = "Free range")

fun items(active: List<DomaListItem>, completed: List<DomaListItem> = emptyList()) = DomaListItems(groceries, active, completed)
