package com.doma.app.lists

import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/** A grouping shown at once and kept until the live query confirms it, so the list does not flick back. */
class HeldGrouping(private val scope: CoroutineScope) {
    /** [propertyId] is null for manual order. Compared by identity: picking the same one again is a new choice. */
    class Choice(val propertyId: String?)

    private val _choice = MutableStateFlow<Choice?>(null)
    val choice: StateFlow<Choice?> = _choice.asStateFlow()

    /** The saved choice whose confirmation is still to come. */
    private var saved: Choice? = null

    fun hold(propertyId: String?, save: Deferred<Boolean>) {
        val choice = Choice(propertyId)
        _choice.value = choice
        scope.launch {
            // A failed save shows the server's choice again, unless a later pick is waiting.
            if (!save.await()) return@launch release(choice)
            saved = choice
            // The confirming update may have arrived before the save returned, so none may follow.
            delay(LONGEST_HOLD)
            release(choice)
        }
    }

    /** Call with each live value. */
    fun serverChanged(propertyId: String?) {
        saved?.let { if (it.propertyId == propertyId) release(it) }
    }

    private fun release(choice: Choice) {
        _choice.compareAndSet(choice, null)
    }

    private companion object {
        val LONGEST_HOLD = 2.seconds
    }
}
