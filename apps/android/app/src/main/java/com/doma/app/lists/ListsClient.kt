package com.doma.app.lists

import android.content.Context
import com.doma.widget.ensureLoggedIn
import dev.convex.android.ConvexClientWithAuth
import dev.convex.android.WebSocketState
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.json.JsonElement

/** The Convex Lists functions the app uses. Mutations throw when they are not saved. */
interface ListsClient {
    /** Whether the live connection is up. */
    val isConnected: Flow<Boolean>

    /** In the signed-in person's own order. */
    fun visibleLists(): Flow<Result<List<DomaList>>>

    /** Null when the list is gone or not visible to the signed-in account. */
    fun items(listPublicId: String): Flow<Result<DomaListItems?>>

    suspend fun addItem(listPublicId: String, title: String)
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

    override suspend fun addItem(listPublicId: String, title: String) =
        mutate("lists/mutations:createListItems", mapOf("listPublicId" to listPublicId, "titles" to listOf(title)))

    override suspend fun setCompleted(itemId: String, completed: Boolean) = mutate(
        if (completed) "lists/mutations:completeListItem" else "lists/mutations:uncompleteListItem",
        mapOf("itemId" to itemId),
    )

    override suspend fun renameItem(itemId: String, title: String) =
        mutate("lists/mutations:renameListItem", mapOf("itemId" to itemId, "title" to title))

    override suspend fun setItemNotes(itemId: String, notes: String) =
        mutate("lists/mutations:setListItemNotes", mapOf("itemId" to itemId, "notes" to notes))

    private fun <T> loggedInQuery(subscribe: () -> Flow<Result<T>>): Flow<Result<T>> = flow {
        convex.ensureLoggedIn(context).getOrThrow()
        emitAll(subscribe())
    }

    private suspend fun mutate(name: String, args: Map<String, Any?>) {
        convex.ensureLoggedIn(context).getOrThrow()
        // Any reply will do: the live query brings the change back.
        convex.mutation<JsonElement>(name, args)
    }
}
