package com.doma.app.lists

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/** A change that was not saved. [madeIn] is the session it was made under. */
class SaveFailure(val message: String, val madeIn: Int)

/**
 * Sends changes one at a time, in the order they were made, so quick changes land in order. They
 * run in [scope], which outlives the screens, so leaving a list does not drop its last change.
 * [session] changes when the signed-in login ends; a change made under an earlier one is not sent.
 */
class ListSaves(private val scope: CoroutineScope, private val session: () -> Int) {
    private val inOrder = Mutex()
    private val failures = MutableStateFlow<List<SaveFailure>>(emptyList())

    /** The oldest failure the person has not been told about. It stays until [failureShown]. */
    val nextFailure: Flow<SaveFailure?> =
        failures.map { waiting -> waiting.firstOrNull { it.madeIn == session() } }.distinctUntilChanged()

    fun failureShown(failure: SaveFailure) = failures.update { it - failure }

    /** Call from the main thread. Completes with whether [save] succeeded; [failureMessage] may be null to stay quiet. */
    fun submit(failureMessage: () -> String?, save: suspend () -> Unit): Deferred<Boolean> {
        val madeIn = session()
        // Undispatched, so each change joins the queue before the next one is made.
        return scope.async(start = CoroutineStart.UNDISPATCHED) {
            inOrder.withLock {
                if (session() != madeIn) return@withLock false
                try {
                    save()
                    true
                } catch (exception: CancellationException) {
                    throw exception
                } catch (_: Exception) {
                    failureMessage()?.let { message -> failures.update { it + SaveFailure(message, madeIn) } }
                    false
                }
            }
        }
    }
}
