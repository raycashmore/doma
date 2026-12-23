package com.doma.app.lists

import kotlinx.coroutines.CoroutineScope

/** The item order held for each list. It outlives a list's screen, so reopening the list shows the same order. */
class HeldOrders(private val scope: CoroutineScope) {
    private val orders = mutableMapOf<String, HeldOrder>()

    /** Call from the main thread. */
    fun of(listPublicId: String): HeldOrder = orders.getOrPut(listPublicId) { HeldOrder(scope) }
}
