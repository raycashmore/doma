package com.doma.app.home

import android.app.Application
import com.doma.app.LiveState
import com.doma.app.Saves
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.currentTime
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class HomeViewModelTest {
    private val dispatcher = UnconfinedTestDispatcher()
    private val client = FakeHomeClient(board())
    private lateinit var saves: Saves
    private lateinit var model: HomeViewModel
    private val note = board().card<BoardItem.Note>()

    @Before
    fun setMain() = Dispatchers.setMain(dispatcher)

    @After
    fun resetMain() = Dispatchers.resetMain()

    /** The clock starts 20 seconds into minute 100. */
    private fun openHome(test: suspend TestScope.() -> Unit) = runTest(dispatcher) {
        saves = Saves(backgroundScope) { 1 }
        model = HomeViewModel(client, saves, now = { 100 * 60_000L + 20_000 + currentTime })
        backgroundScope.launch { model.board.collect {} }
        test()
    }

    private fun serverShows(board: HomeBoard) {
        client.server.value = Result.success(board)
    }

    @Test
    fun `the board is asked for again as each minute begins`() = openHome {
        assertEquals(listOf(100L), client.refreshTokens)
        advanceTimeBy(40_001)
        assertEquals(listOf(100L, 101L), client.refreshTokens)
        advanceTimeBy(60_000)
        assertEquals(listOf(100L, 101L, 102L), client.refreshTokens)
        assertEquals(LiveState.Loaded(board()), model.board.value)
    }

    @Test
    fun `a board the client gives up on shows as failed`() = openHome {
        client.server.value = null
        client.isUnreadable = true
        model = HomeViewModel(client, saves, now = { currentTime })
        backgroundScope.launch { model.board.collect {} }
        assertEquals(LiveState.Failed, model.board.value)
    }

    @Test
    fun `archiving closes the card once it is saved`() = openHome {
        val gate = CompletableDeferred<Unit>()
        client.beforeSave = { gate.await() }
        model.open(note)
        model.archive()
        assertTrue(model.openCard.value!!.isArchiving)

        gate.complete(Unit)
        assertNull(model.openCard.value)
        assertEquals(listOf("archive manualNote manualNote:n1"), client.calls)
    }

    @Test
    fun `a failed archive keeps the card and says so`() = openHome {
        client.beforeSave = { throw IOException("offline") }
        model.open(note)
        model.archive()

        val card = model.openCard.value!!
        assertTrue(card.archiveFailed)
        assertFalse(card.isArchiving)
        assertNull(saves.nextFailure.first())
    }

    @Test
    fun `a failure after the sheet closes is still reported`() = openHome {
        val gate = CompletableDeferred<Unit>()
        client.beforeSave = {
            gate.await()
            throw IOException("offline")
        }
        model.open(note)
        model.archive()
        model.closeCard()
        gate.complete(Unit)

        assertEquals("The card was not archived.", saves.nextFailure.first()!!.message)
    }

    @Test
    fun `an open card follows edits and closes when it goes`() = openHome {
        model.open(note)
        serverShows(board(BOARD_JSON.replace("Return the form", "Return both forms")))
        assertEquals("Return both forms", (model.openCard.value!!.item as BoardItem.Note).title)

        serverShows(board().without(note.id))
        assertNull(model.openCard.value)
    }

    @Test
    fun `a note is written with its due date`() = openHome {
        model.startNote()
        val draft = model.draft.value!!
        draft.title.edit { append(" Plumber ") }
        draft.hasDueDate = true
        model.saveNote()

        // Offers the household's today first.
        assertEquals(listOf("create Plumber|null|2026-11-15"), client.calls)
        assertNull(model.draft.value)
    }

    @Test
    fun `editing takes the card's place and saves every field`() = openHome {
        model.open(note)
        model.editNote(note)
        assertNull(model.openCard.value)
        val draft = model.draft.value!!
        draft.detail.edit { append("In the blue folder") }
        draft.hasDueDate = false
        model.saveNote()

        assertEquals(listOf("update n1 Return the form|In the blue folder|null"), client.calls)
    }

    @Test
    fun `a note that was not saved stays open`() = openHome {
        client.beforeSave = { throw IOException("offline") }
        model.startNote()
        val draft = model.draft.value!!
        draft.title.edit { append("Plumber") }
        model.saveNote()

        assertEquals(draft, model.draft.value)
        assertTrue(draft.saveFailed)
        assertTrue(draft.canSave)
    }

    @Test
    fun `a note closed while saving comes back if it was not saved`() = openHome {
        val gate = CompletableDeferred<Unit>()
        client.beforeSave = {
            gate.await()
            throw IOException("offline")
        }
        model.startNote()
        val draft = model.draft.value!!
        draft.title.edit { append("Plumber") }
        model.saveNote()
        model.closeNote()
        gate.complete(Unit)

        assertEquals(draft, model.draft.value)
        assertTrue(draft.saveFailed)
    }

    @Test
    fun `a requested card opens once the board holds it`() = openHome {
        serverShows(board().without(note.id))
        val opened = async { model.openWhenReady(note.id) }
        advanceTimeBy(3_000)
        assertNull(model.openCard.value)

        serverShows(board())
        assertTrue(opened.await())
        assertEquals(note, model.openCard.value!!.item)
    }

    @Test
    fun `a requested card that has gone is not opened`() = openHome {
        assertFalse(model.openWhenReady("manualNote:gone"))
        assertNull(model.openCard.value)
    }

    @Test
    fun `a slow first load does not make a requested card gone`() = openHome {
        client.server.value = null
        model = HomeViewModel(client, saves, now = { currentTime })
        val opened = async { model.openWhenReady(note.id) }
        advanceTimeBy(30_000)

        serverShows(board())
        assertTrue(opened.await())
    }

    @Test
    fun `a requested card waits for the note being written`() = openHome {
        model.startNote()
        val opened = async { model.openWhenReady(note.id) }
        advanceTimeBy(30_000)
        assertNull(model.openCard.value)

        model.closeNote()
        assertTrue(opened.await())
        assertEquals(note.id, model.openCard.value!!.item.id)
    }

    @Test
    fun `a note started during the wait gives the card its time again`() = openHome {
        serverShows(board().without(note.id))
        val opened = async { model.openWhenReady(note.id) }
        advanceTimeBy(5_000)
        model.startNote()
        advanceTimeBy(30_000)
        model.closeNote()
        advanceTimeBy(5_000)

        serverShows(board())
        assertTrue(opened.await())
    }
}
