package com.doma.app.lists

import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/**
 * A dragged order shown at once and kept until the live list confirms it, so a row does not flick
 * back when a save returns before its update arrives. A port of the iOS `HeldOrder`.
 */
class HeldOrder(private val scope: CoroutineScope) {
    private val _ids = MutableStateFlow<List<String>?>(null)
    val ids: StateFlow<List<String>?> = _ids.asStateFlow()

    private var savesInFlight = 0

    /** Updates that arrived, all saves done, without the held order. */
    private var unconfirmedUpdates = 0
    private var releaseTimer: Job? = null

    fun hold(ids: List<String>, save: Deferred<Boolean>) {
        _ids.value = ids
        unconfirmedUpdates = 0
        releaseTimer?.cancel()
        savesInFlight++
        scope.launch {
            val saved = save.await()
            savesInFlight--
            // Any later drag was worked out from the order that failed, so it goes too.
            if (!saved) return@launch release()
            if (savesInFlight > 0 || _ids.value == null) return@launch
            // The confirming update may have arrived before the save returned, so none may follow.
            releaseTimer = scope.launch {
                delay(LONGEST_HOLD)
                release()
            }
        }
    }

    /** Call with the order each live value gives. */
    fun serverChanged(serverIds: List<String>) {
        val held = _ids.value ?: return
        if (serverIds == held) return release()
        if (savesInFlight > 0) return
        unconfirmedUpdates++
        // One update can still be older than the save. A second, or rows added or removed by someone
        // else, means the server has moved on.
        if (serverIds.toSet() != held.toSet() || unconfirmedUpdates >= 2) release()
    }

    private fun release() {
        _ids.value = null
        releaseTimer?.cancel()
    }

    private companion object {
        val LONGEST_HOLD = 2.seconds
    }
}

/** These rows in the order of [ids]. Rows it does not name go last. */
fun <T> List<T>.inOrder(ids: List<String>?, id: (T) -> String): List<T> {
    if (ids == null) return this
    val byId = associateBy(id)
    val named = ids.toSet()
    return ids.mapNotNull(byId::get) + filter { id(it) !in named }
}

/** Null when [id] is already at [targetIndex] or cannot go there. */
fun List<String>.moving(id: String, targetIndex: Int): List<String>? {
    val from = indexOf(id)
    if (from < 0 || from == targetIndex || targetIndex !in indices) return null
    return toMutableList().apply { add(targetIndex, removeAt(from)) }
}
