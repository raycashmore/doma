package com.doma.app.home

import android.content.Context
import com.doma.widget.WidgetRefreshWork
import com.doma.widget.loggedInMutation
import com.doma.widget.loggedInQuery
import dev.convex.android.ConvexClientWithAuth
import kotlinx.coroutines.flow.Flow

/** The Convex Home functions the app uses. Mutations throw when they are not saved. */
interface HomeClient {
    /**
     * The live board. The server reads the clock when the query runs, so callers pass a new
     * [refreshToken] from time to time to have today, overdue and later-today worked out again.
     */
    fun board(refreshToken: Long): Flow<Result<HomeBoard>>

    /** [dueDate] is `YYYY-MM-DD`. */
    suspend fun createNote(title: String, detail: String?, dueDate: String?)

    /** Replaces the note's fields: a null detail or due date clears it. */
    suspend fun updateNote(noteId: String, title: String, detail: String?, dueDate: String?)

    /** Hides the card for everyone in the household. */
    suspend fun archive(item: BoardItem)
}

/** Function names and argument keys mirror `packages/convex/convex/home`. */
class ConvexHomeClient(
    private val context: Context,
    private val convex: ConvexClientWithAuth<String>,
) : HomeClient {
    override fun board(refreshToken: Long) = convex.loggedInQuery(context) {
        // As a double: Convex reads a whole number as an int64, which `v.number()` rejects.
        convex.subscribe<HomeBoard>("home/activeBoard:activeBoard", mapOf("refreshToken" to refreshToken.toDouble()))
    }

    override suspend fun createNote(title: String, detail: String?, dueDate: String?) =
        save("home/manualNotes:createManualNote", noteArgs(title, detail, dueDate))

    override suspend fun updateNote(noteId: String, title: String, detail: String?, dueDate: String?) =
        save("home/manualNotes:updateManualNote", noteArgs(title, detail, dueDate) + ("noteId" to noteId))

    override suspend fun archive(item: BoardItem) =
        save("home/archives:archiveBoardItem", mapOf("occurrenceId" to item.id, "sourceKind" to item.archiveSourceKind))

    /** The server sends the widgets no signal for these, so the phone refreshes its own. */
    private suspend fun save(name: String, args: Map<String, String>) {
        convex.loggedInMutation(context, name, args)
        WidgetRefreshWork.enqueueNow(context)
    }

    /** Optional fields are left out rather than sent as null, which `v.optional` rejects. */
    private fun noteArgs(title: String, detail: String?, dueDate: String?): Map<String, String> = buildMap {
        put("title", title)
        detail?.let { put("detail", it) }
        dueDate?.let { put("dueDate", it) }
    }
}
