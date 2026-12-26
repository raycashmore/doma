package com.doma.app.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.doma.app.LiveState
import com.doma.app.Saves
import com.doma.app.followLiveQuery
import com.doma.app.liveState
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filterIsInstance
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.mapNotNull
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.transformLatest
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/** [now] is the clock, in milliseconds since 1970. */
class HomeViewModel(
    private val client: HomeClient,
    private val saves: Saves,
    private val now: () -> Long = System::currentTimeMillis,
) : ViewModel() {
    private val retries = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    /**
     * Asked for again each minute, and on return to the app, since the server works out times when the
     * query runs. Each minute's query is followed by itself: a client that cancels its flow would
     * otherwise end only that minute's, unnoticed.
     */
    @OptIn(ExperimentalCoroutinesApi::class)
    val board: StateFlow<LiveState<HomeBoard>> =
        viewModelScope.liveState(minutes().flatMapLatest { minute -> followLiveQuery("Noticeboard", retries) { client.board(minute) } })
            .onEach(::boardChanged)
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(), LiveState.Loading)

    private val _openCard = MutableStateFlow<OpenCard?>(null)
    val openCard: StateFlow<OpenCard?> = _openCard.asStateFlow()

    private val _draft = MutableStateFlow<NoteDraft?>(null)

    /** The note being written or edited. */
    val draft: StateFlow<NoteDraft?> = _draft.asStateFlow()

    fun retry() {
        retries.tryEmit(Unit)
    }

    fun open(item: BoardItem) {
        _openCard.value = OpenCard(item)
    }

    fun closeCard() {
        _openCard.value = null
    }

    /**
     * Opens the card a widget asked for once the board holds it, which can be a moment after the board
     * on screen. It never covers a note being written, and waits afresh once that closes. Returns
     * false for a card that has not come.
     */
    @OptIn(ExperimentalCoroutinesApi::class)
    suspend fun openWhenReady(itemId: String): Boolean {
        val items = board.filterIsInstance<LiveState.Loaded<HomeBoard>>().map { it.value.items }
        val item = draft.map { it != null }.distinctUntilChanged().transformLatest { isWriting ->
            if (isWriting) return@transformLatest
            items.first()
            emit(withTimeoutOrNull(CARD_WAIT) { items.mapNotNull { shown -> shown.find { it.id == itemId } }.first() })
        }.first() ?: return false
        if (_openCard.value?.item?.id != itemId) open(item)
        return true
    }

    /** Hides the open card for the whole household. Its sheet stays until that is saved. */
    fun archive() {
        val card = _openCard.value?.takeIf { !it.isArchiving } ?: return
        val item = card.item
        card.isArchiving = true
        card.archiveFailed = false
        // The sheet reports its own failure while it is open.
        val message = { if (_openCard.value === card) null else "The card was not archived." }
        val save = saves.submit(message) { client.archive(item) }
        viewModelScope.launch {
            val saved = save.await()
            card.isArchiving = false
            card.archiveFailed = !saved
            if (saved) _openCard.compareAndSet(card, null)
        }
    }

    fun startNote() = write(editing = null)

    fun editNote(note: BoardItem.Note) {
        closeCard()
        write(note)
    }

    fun closeNote() {
        _draft.value = null
    }

    fun saveNote() {
        val draft = _draft.value?.takeIf { it.canSave } ?: return
        val title = draft.trimmedTitle
        val detail = draft.trimmedDetail
        val dueDate = draft.dueDate
        draft.isSaving = true
        draft.saveFailed = false
        val message = { if (_draft.value === draft) null else "“$title” was not saved." }
        val save = saves.submit(message) {
            if (draft.noteId == null) client.createNote(title, detail, dueDate) else client.updateNote(draft.noteId, title, detail, dueDate)
        }
        viewModelScope.launch {
            val saved = save.await()
            draft.isSaving = false
            draft.saveFailed = !saved
            // Closed while it was saving, so bring back what was written.
            if (saved) _draft.compareAndSet(draft, null) else _draft.compareAndSet(null, draft)
        }
    }

    private fun write(editing: BoardItem.Note?) {
        // The household's own date comes with the board.
        val board = (board.value as? LiveState.Loaded)?.value ?: return
        _draft.value = NoteDraft(HomeBoardPresentation(board).today ?: return, editing)
    }

    private fun boardChanged(state: LiveState<HomeBoard>) {
        val card = _openCard.value ?: return
        val items = (state as? LiveState.Loaded)?.value?.items ?: return
        // Archived elsewhere, or a new day began: its sheet has nothing left to show.
        card.item = items.firstOrNull { it.id == card.item.id } ?: return closeCard()
    }

    /** The current minute, now and as each one begins. */
    private fun minutes(): Flow<Long> = flow {
        while (true) {
            emit(now() / MINUTE_MS)
            delay(MINUTE_MS - now() % MINUTE_MS)
        }
    }

    private companion object {
        const val MINUTE_MS = 60_000L

        /** How long a card may take to arrive before it counts as gone. */
        val CARD_WAIT = 10.seconds
    }
}
