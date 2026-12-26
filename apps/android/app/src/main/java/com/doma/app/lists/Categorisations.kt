package com.doma.app.lists

import kotlinx.coroutines.CoroutineScope

/** Auto categorise for each list, for the signed-in person. It outlives a list's screen, so leaving the list does not drop the result. */
class Categorisations(private val scope: CoroutineScope, private val session: () -> Int) {
    private val lists = mutableMapOf<Pair<Int, String>, Categorisation>()

    /** Call from the main thread. */
    fun of(listPublicId: String): Categorisation = lists.getOrPut(session() to listPublicId) { Categorisation(scope, session) }
}
