package com.doma.app.lists

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Items deleted here and hidden at once. The server cannot bring an item back, so its deletion is
 * sent only once undo is no longer on offer. A deleted item's ID never returns, so it stays hidden.
 */
class HeldDeletions(private val scope: CoroutineScope) {
    private val _hidden = MutableStateFlow<Set<String>>(emptySet())
    val hidden: StateFlow<Set<String>> = _hidden.asStateFlow()

    fun hide(itemId: String) = _hidden.update { it + itemId }

    fun show(itemId: String) = _hidden.update { it - itemId }

    /** Shows the item again if [save] fails. */
    fun follow(itemId: String, save: Deferred<Boolean>) {
        scope.launch { if (!save.await()) show(itemId) }
    }
}
