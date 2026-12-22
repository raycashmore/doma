package com.doma.app.lists

import android.app.Application
import java.io.IOException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class LiveQueryTest {
    private val retryNow = MutableSharedFlow<Unit>(extraBufferCapacity = 1)
    private var attempts = 0

    /** Each subscription runs the next of [steps]; the last one repeats. */
    private fun subscriptions(vararg steps: Flow<Result<String>>): () -> Flow<Result<String>> = {
        steps[minOf(attempts++, steps.size - 1)]
    }

    /** Emits [value] when there is one, then fails or stays open. */
    private fun subscription(value: String?, thenFails: Boolean = false) = flow<Result<String>> {
        if (value != null) emit(Result.success(value))
        if (thenFails) emit(Result.failure(IOException("offline")))
        awaitCancellation()
    }

    private val failing = subscription(value = null, thenFails = true)
    private val working = subscription("lists")

    @Test
    fun `a failure before any value shows, then recovers by itself`() = runTest {
        val state = backgroundScope.liveState("test", retryNow, subscriptions(failing, working))
        backgroundScope.launch { state.collect {} }

        runCurrent()
        assertEquals(LiveState.Failed, state.value)

        advanceTimeBy(2_100)
        assertEquals(LiveState.Loaded("lists"), state.value)
    }

    @Test
    fun `a value stays on screen through a later failure and a return to the app`() = runTest {
        val dropped = subscription("lists", thenFails = true)
        val state = backgroundScope.liveState("test", retryNow, subscriptions(dropped, failing))

        val firstVisit = backgroundScope.launch { state.collect {} }
        advanceTimeBy(10_000)
        assertEquals(LiveState.Loaded("lists"), state.value)

        firstVisit.cancel()
        advanceTimeBy(60_000)
        backgroundScope.launch { state.collect {} }
        advanceTimeBy(10_000)
        assertEquals(LiveState.Loaded("lists"), state.value)
    }

    @Test
    fun `trying again skips the wait`() = runTest {
        val state = backgroundScope.liveState("test", retryNow, subscriptions(failing, working))
        backgroundScope.launch { state.collect {} }
        runCurrent()

        retryNow.tryEmit(Unit)
        runCurrent()

        assertEquals(LiveState.Loaded("lists"), state.value)
    }

    @Test
    fun `a subscription the client cancels itself is a failure, not the end`() = runTest {
        val undecodable = callbackFlow<Result<String>> { cancel("error handling data from FFI") }
        val state = backgroundScope.liveState("test", retryNow, subscriptions(undecodable, working))
        backgroundScope.launch { state.collect {} }

        advanceTimeBy(2_100)

        assertEquals(LiveState.Loaded("lists"), state.value)
    }
}
