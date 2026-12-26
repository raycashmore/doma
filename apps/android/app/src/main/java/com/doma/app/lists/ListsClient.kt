package com.doma.app.lists

import android.content.Context
import com.doma.widget.ensureLoggedIn
import com.doma.widget.loggedInMutation
import com.doma.widget.loggedInQuery
import dev.convex.android.ConvexClientWithAuth
import dev.convex.android.WebSocketState
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

/** The Convex Lists functions the app uses. Mutations throw when they are not saved. */
interface ListsClient {
    /** Whether the live connection is up. */
    val isConnected: Flow<Boolean>

    /** In the signed-in person's own order. */
    fun visibleLists(): Flow<Result<List<DomaList>>>

    /** Null when the list is gone or not visible to the signed-in account. */
    fun items(listPublicId: String): Flow<Result<DomaListItems?>>

    /** Null when none is set, or it is gone or no longer visible. */
    fun defaultList(): Flow<Result<ChosenList?>>

    /** Where recipe ingredients and Paprika items go. */
    fun groceriesList(): Flow<Result<ChosenList?>>

    /** The property the signed-in person groups this list by. Null is manual order. */
    fun groupingPropertyId(listPublicId: String): Flow<Result<String?>>

    /** Returns the new list's public ID. */
    suspend fun createList(name: String, visibility: ListVisibility): String
    suspend fun renameList(publicId: String, name: String)
    suspend fun deleteList(publicId: String)

    /** Moves a list within its tab, for the signed-in person only. */
    suspend fun reorderList(publicId: String, targetIndex: Int)
    suspend fun setDefaultList(publicId: String)
    suspend fun setGroceriesList(publicId: String)

    /** For the signed-in person only. Null returns the list to manual order. */
    suspend fun setGroupingProperty(listPublicId: String, propertyId: String?)

    /** Has the server's AI sort the active items that have no category yet. Returns once it is done. */
    suspend fun categoriseUnassigned(listPublicId: String): CategorisationResult

    suspend fun addItems(listPublicId: String, titles: List<String>)
    suspend fun deleteItem(itemId: String)

    /** [targetIndex] is the item's place in the new active order. */
    suspend fun reorderItem(itemId: String, targetIndex: Int)
    suspend fun clearCompletedItems(listPublicId: String)
    suspend fun setCompleted(itemId: String, completed: Boolean)
    suspend fun renameItem(itemId: String, title: String)

    /** Empty notes clear the field. */
    suspend fun setItemNotes(itemId: String, notes: String)
}

/** Function names and argument keys mirror `packages/convex/convex/lists`. */
class ConvexListsClient(
    private val context: Context,
    private val convex: ConvexClientWithAuth<String>,
) : ListsClient {
    override val isConnected: Flow<Boolean> = convex.webSocketStateFlow.map { state -> state == WebSocketState.CONNECTED }

    override fun visibleLists() = loggedInQuery { convex.subscribe<List<DomaList>>("lists/queries:listVisibleToMe") }

    override fun items(listPublicId: String) = loggedInQuery {
        convex.subscribe<DomaListItems?>("lists/queries:getVisibleListItemsByPublicId", mapOf("publicId" to listPublicId))
    }

    override fun defaultList() = loggedInQuery { convex.subscribe<ChosenList?>("lists/queries:getDefaultList") }

    override fun groceriesList() = loggedInQuery { convex.subscribe<ChosenList?>("lists/groceries:getGroceriesList") }

    override fun groupingPropertyId(listPublicId: String) = loggedInQuery {
        convex.subscribe<String?>("lists/preferences:getActiveGroupingProperty", mapOf("listPublicId" to listPublicId))
    }

    override suspend fun createList(name: String, visibility: ListVisibility): String {
        convex.ensureLoggedIn(context).getOrThrow()
        val args = mapOf("name" to name, "visibility" to if (visibility == ListVisibility.Shared) "shared" else "personal")
        return convex.mutation<ChosenList>("lists/mutations:createList", args).publicId
    }

    override suspend fun renameList(publicId: String, name: String) =
        mutate("lists/mutations:renameList", mapOf("publicId" to publicId, "name" to name))

    override suspend fun deleteList(publicId: String) = mutate("lists/mutations:deleteList", mapOf("publicId" to publicId))

    // Indexes go as doubles: Convex reads a whole number as an int64, which `v.number()` rejects.
    override suspend fun reorderList(publicId: String, targetIndex: Int) =
        mutate("lists/preferences:reorderList", mapOf("publicId" to publicId, "targetIndex" to targetIndex.toDouble()))

    override suspend fun setDefaultList(publicId: String) = mutate("lists/bot:setDefaultList", mapOf("publicId" to publicId))

    override suspend fun setGroceriesList(publicId: String) =
        mutate("lists/groceries:setGroceriesList", mapOf("publicId" to publicId))

    override suspend fun setGroupingProperty(listPublicId: String, propertyId: String?) =
        mutate("lists/preferences:setActiveGroupingProperty", mapOf("listPublicId" to listPublicId, "propertyId" to propertyId))

    override suspend fun categoriseUnassigned(listPublicId: String): CategorisationResult {
        convex.ensureLoggedIn(context).getOrThrow()
        return convex.action<CategorisationResult>("lists/categorisation:autoCategoriseUnassignedItems", mapOf("listPublicId" to listPublicId))
    }

    override suspend fun addItems(listPublicId: String, titles: List<String>) =
        mutate("lists/mutations:createListItems", mapOf("listPublicId" to listPublicId, "titles" to titles))

    override suspend fun deleteItem(itemId: String) = mutate("lists/mutations:deleteListItem", mapOf("itemId" to itemId))

    override suspend fun reorderItem(itemId: String, targetIndex: Int) =
        mutate("lists/mutations:reorderListItem", mapOf("itemId" to itemId, "targetIndex" to targetIndex.toDouble()))

    override suspend fun clearCompletedItems(listPublicId: String) =
        mutate("lists/mutations:clearCompletedListItems", mapOf("listPublicId" to listPublicId))

    override suspend fun setCompleted(itemId: String, completed: Boolean) = mutate(
        if (completed) "lists/mutations:completeListItem" else "lists/mutations:uncompleteListItem",
        mapOf("itemId" to itemId),
    )

    override suspend fun renameItem(itemId: String, title: String) =
        mutate("lists/mutations:renameListItem", mapOf("itemId" to itemId, "title" to title))

    override suspend fun setItemNotes(itemId: String, notes: String) =
        mutate("lists/mutations:setListItemNotes", mapOf("itemId" to itemId, "notes" to notes))

    private fun <T> loggedInQuery(subscribe: () -> Flow<Result<T>>): Flow<Result<T>> = convex.loggedInQuery(context, subscribe)

    private suspend fun mutate(name: String, args: Map<String, Any?>) = convex.loggedInMutation(context, name, args)
}
