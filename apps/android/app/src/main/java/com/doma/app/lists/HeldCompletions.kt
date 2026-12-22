package com.doma.app.lists

import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Ticks shown at once and kept until the live list confirms them, so a row does not flick back when
 * a save returns before its update arrives. A failed save puts the server's state back.
 */
class HeldCompletions(private val scope: CoroutineScope) {
    data class Held(val listPublicId: String, val completed: Boolean, val savesInFlight: Int)

    private val _held = MutableStateFlow<Map<String, Held>>(emptyMap())
    val held: StateFlow<Map<String, Held>> = _held.asStateFlow()

    /** The list on screen, as the server last sent it. */
    private var server: DomaListItems? = null

    fun hold(listPublicId: String, itemId: String, completed: Boolean, save: Deferred<Boolean>) {
        // Removed first, so the newest tick is always last.
        _held.update { it - itemId + (itemId to Held(listPublicId, completed, savesInFlight = (it[itemId]?.savesInFlight ?: 0) + 1)) }
        scope.launch {
            val saved = save.await()
            val current = _held.value[itemId] ?: return@launch
            val settled = current.copy(savesInFlight = current.savesInFlight - 1)
            _held.update { it + (itemId to settled) }
            // A later tick of the same item decides what shows while it is still saving.
            if (settled.savesInFlight > 0) return@launch
            if (!saved) return@launch release(itemId)
            releaseConfirmed()
            // The server may have moved on without ever showing this state here.
            delay(LONGEST_HOLD)
            if (_held.value[itemId] === settled) release(itemId)
        }
    }

    /** Call with each live value. */
    fun serverChanged(items: DomaListItems) {
        server = items
        releaseConfirmed()
    }

    private fun releaseConfirmed() {
        val items = server ?: return
        _held.update { holds ->
            holds.filterNot { (itemId, held) ->
                held.savesInFlight == 0 &&
                    held.listPublicId == items.list.publicId &&
                    (if (held.completed) items.activeItems else items.completedItems).none { it.id == itemId }
            }
        }
    }

    private fun release(itemId: String) = _held.update { it - itemId }

    private companion object {
        val LONGEST_HOLD = 2.seconds
    }
}

/** The items still to do, with [held] ticks applied. A reopened item goes last, as the server puts it. */
fun DomaListItems.activeItems(held: Map<String, HeldCompletions.Held>): List<DomaListItem> =
    activeItems.filter { held[it.id]?.completed != true } + completedItems.filter { held[it.id]?.completed == false }

/** The items ticked off, with [held] ticks applied. The newest goes first, as the server puts it. */
fun DomaListItems.completedItems(held: Map<String, HeldCompletions.Held>): List<DomaListItem> {
    val tickedHere = held.filterValues { it.completed }.keys.reversed()
    return tickedHere.mapNotNull { id -> activeItems.find { it.id == id } } + completedItems.filter { held[it.id]?.completed != false }
}
