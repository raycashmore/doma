package com.doma.app.home

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.doma.app.eventually
import com.doma.app.signedInToLocalBackend
import java.util.UUID
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Checks the noticeboard's models and arguments against Convex. Run with `scripts/test-live.sh`.
 * Notes cannot be deleted, so the archived fixture note stays in the local backend.
 */
@RunWith(AndroidJUnit4::class)
class LiveHomeContractTest {
    @Test
    fun aNoteIsAddedEditedAndArchived() = runBlocking {
        val home = signedInToLocalBackend().homeClient
        val title = "Android fixture note ${UUID.randomUUID().toString().take(8)}"
        fun HomeBoard.note() = items.filterIsInstance<BoardItem.Note>().find { it.title == title }

        home.createNote(title, "Fixture detail", "2026-01-02")
        val created = eventually(home.board(0)) { it.note() != null }.note()!!
        assertEquals("Fixture detail" to "2026-01-02", created.detail to created.dueDate)
        assertEquals(DueState.Overdue, created.dueState)

        // Leaving out the detail and due date clears them.
        home.updateNote(created.noteId, title, detail = null, dueDate = null)
        eventually(home.board(0)) { board -> board.note()?.let { it.detail == null && it.dueDate == null } == true }

        home.archive(created)
        eventually(home.board(0)) { it.note() == null }
        Unit
    }
}
