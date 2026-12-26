package com.doma.app

import android.util.Log
import kotlin.time.Duration
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.channelFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.withTimeoutOrNull

sealed interface LiveState<out T> {
    data object Loading : LiveState<Nothing>

    /** Nothing has arrived yet and the last attempt failed. It keeps trying. */
    data object Failed : LiveState<Nothing>

    data class Loaded<T>(val value: T) : LiveState<T>
}

/**
 * Follows a live query, subscribing again after a failure and backing off up to 30 seconds. An
 * emission from [retryNow] skips the wait.
 */
fun <T> followLiveQuery(name: String, retryNow: Flow<Unit>, subscribe: () -> Flow<Result<T>>): Flow<Result<T>> =
    channelFlow {
        var wait = FIRST_WAIT
        while (true) {
            val failure = try {
                subscribe().collect { result ->
                    send(Result.success(result.getOrThrow()))
                    wait = FIRST_WAIT
                }
                IllegalStateException("The subscription ended")
            } catch (exception: CancellationException) {
                // The Convex client also cancels its own flow, when it cannot decode a value.
                ensureActive()
                exception
            } catch (exception: Exception) {
                exception
            }
            // The type only: a message could quote household data.
            Log.w("DomaLiveQuery", "$name failed: ${failure::class.simpleName}")
            send(Result.failure(failure))
            withTimeoutOrNull(wait) { retryNow.first() }
            wait = minOf(wait * 2, LONGEST_WAIT)
        }
    }

/**
 * [followLiveQuery] as screen state. It pauses while nothing shows it, and once a value has arrived
 * a failure never takes it off the screen.
 */
fun <T> CoroutineScope.liveState(name: String, retryNow: Flow<Unit>, subscribe: () -> Flow<Result<T>>): StateFlow<LiveState<T>> =
    liveState(followLiveQuery(name, retryNow, subscribe))

/** The same for [results] already followed. */
fun <T> CoroutineScope.liveState(results: Flow<Result<T>>): StateFlow<LiveState<T>> {
    var shown: LiveState<T> = LiveState.Loading
    return results
        .map { result ->
            shown = result.fold(
                onSuccess = { value -> LiveState.Loaded(value) },
                onFailure = { if (shown is LiveState.Loaded) shown else LiveState.Failed },
            )
            shown
        }
        .stateIn(this, SharingStarted.WhileSubscribed(KEEP_AFTER_HIDDEN_MS), LiveState.Loading)
}

private val FIRST_WAIT: Duration = 2.seconds
private val LONGEST_WAIT: Duration = 30.seconds

/** Long enough to outlast a rotation. */
private const val KEEP_AFTER_HIDDEN_MS = 5_000L
