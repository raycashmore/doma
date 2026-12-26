package com.doma.app.lists

import com.doma.app.Saves
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.map
import org.robolectric.RuntimeEnvironment

/** Records the calls. [beforeSave] can hold a save open or fail it. Tests push server values themselves. */
class FakeListsClient(initial: DomaListItems? = null) : ListsClient {
    val server = MutableStateFlow(initial?.let { Result.success<DomaListItems?>(it) })
    val calls = mutableListOf<String>()
    var beforeSave: suspend (String) -> Unit = {}

    override val isConnected: Flow<Boolean> = MutableStateFlow(true)
    val lists = MutableStateFlow<Result<List<DomaList>>?>(null)
    val default = MutableStateFlow<ChosenList?>(null)
    val groceriesChoice = MutableStateFlow<ChosenList?>(null)

    val grouping = MutableStateFlow<String?>(null)
    var categorisation = CategorisationResult("idle")

    override fun visibleLists(): Flow<Result<List<DomaList>>> = lists.filterNotNull()
    override fun defaultList(): Flow<Result<ChosenList?>> = default.map { Result.success(it) }
    override fun groceriesList(): Flow<Result<ChosenList?>> = groceriesChoice.map { Result.success(it) }

    override fun groupingPropertyId(listPublicId: String): Flow<Result<String?>> = grouping.map { Result.success(it) }

    override suspend fun createList(name: String, visibility: ListVisibility): String {
        save("create $visibility $name")
        return "list_new"
    }

    override suspend fun renameList(publicId: String, name: String) = save("rename list $publicId $name")
    override suspend fun deleteList(publicId: String) = save("delete list $publicId")
    override suspend fun reorderList(publicId: String, targetIndex: Int) = save("move list $publicId $targetIndex")
    override suspend fun setDefaultList(publicId: String) = save("default $publicId")
    override suspend fun setGroceriesList(publicId: String) = save("groceries $publicId")
    override suspend fun setGroupingProperty(listPublicId: String, propertyId: String?) = save("group by $propertyId")
    override suspend fun categoriseUnassigned(listPublicId: String): CategorisationResult {
        save("categorise")
        return categorisation
    }

    override fun items(listPublicId: String): Flow<Result<DomaListItems?>> = server.filterNotNull()

    override suspend fun addItems(listPublicId: String, titles: List<String>) = save("add ${titles.joinToString("|")}")
    override suspend fun deleteItem(itemId: String) = save("delete $itemId")
    override suspend fun reorderItem(itemId: String, targetIndex: Int) = save("move $itemId $targetIndex")
    override suspend fun clearCompletedItems(listPublicId: String) = save("clear completed")
    override suspend fun setCompleted(itemId: String, completed: Boolean) = save(if (completed) "tick $itemId" else "untick $itemId")
    override suspend fun renameItem(itemId: String, title: String) = save("rename $itemId $title")
    override suspend fun setItemNotes(itemId: String, notes: String) = save("notes $itemId $notes")

    private suspend fun save(call: String) {
        beforeSave(call)
        calls += call
    }
}

val groceries = DomaList("list_1", "Groceries", ListVisibility.Shared)
val errands = DomaList("list_2", "Errands", ListVisibility.Personal)
val milk = DomaListItem("milk", "Milk")
val eggs = DomaListItem("eggs", "Eggs", notes = "Free range")

val section = DomaListProperty(
    "section",
    "Section",
    ListPropertyKind.Select,
    listOf(ListPropertyOption("produce", "Produce"), ListPropertyOption("dairy", "Dairy")),
    categorisationInstruction = "Sort by supermarket section",
)
val urgent = DomaListProperty("urgent", "Urgent", ListPropertyKind.Checkbox)

fun DomaListItem.inSection(optionId: String) = copy(propertyValues = listOf(ListItemPropertyValue("section", selectOptionId = optionId)))

/** Milk is in Dairy and Eggs is Unassigned. */
val sectioned = items(active = listOf(milk.inSection("dairy"), eggs)).copy(properties = listOf(section, urgent))

fun items(active: List<DomaListItem>, completed: List<DomaListItem> = emptyList()) = DomaListItems(groceries, active, completed)

fun listModel(client: ListsClient, scope: CoroutineScope, saves: Saves = Saves(scope) { 1 }) = ListItemsViewModel(
    groceries.publicId,
    client,
    saves,
    HeldCompletions(scope),
    HeldDeletions(scope),
    HeldOrder(scope),
    Categorisation(scope) { 1 },
    ListsPlace(RuntimeEnvironment.getApplication()),
)

fun listsModel(client: ListsClient) =
    ListsViewModel(client, Saves(CoroutineScope(Dispatchers.Main)) { 1 }, ListsPlace(RuntimeEnvironment.getApplication()))
