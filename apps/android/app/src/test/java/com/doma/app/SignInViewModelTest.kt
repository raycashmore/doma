package com.doma.app

import com.doma.widget.SignInResult
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class SignInViewModelTest {
    @Before
    fun setMain() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun resetMain() = Dispatchers.resetMain()

    @Test
    fun `a sign-in that finishes after a sign-out starts again instead of spinning`() {
        val linking = CompletableDeferred<SignInResult>()
        val attempts = ArrayDeque<suspend () -> SignInResult>(listOf({ linking.await() }, { SignInResult.NeedsGoogle() }))
        val model = SignInViewModel(resume = { attempts.removeFirst()() }, withGoogle = { error("unused") }, onSignedIn = {})

        // The screen calls this each time the result changes while signed out.
        model.startIfFinished()
        linking.complete(SignInResult.SignedIn)
        model.startIfFinished()

        assertEquals(SignInResult.NeedsGoogle(), model.result)
    }
}
