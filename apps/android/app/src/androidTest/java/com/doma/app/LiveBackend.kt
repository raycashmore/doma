package com.doma.app

import androidx.test.platform.app.InstrumentationRegistry
import com.doma.widget.BuildConfig
import com.doma.widget.DomaApplication
import com.doma.widget.SignInResult
import com.doma.widget.signInWithTicket
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals

/** The app, signed in to a local backend. The ticket works once, so later tests reuse the sign-in. */
suspend fun signedInToLocalBackend(): DomaApplication {
    check(BuildConfig.DOMA_CONVEX_URL.startsWith("http://127.0.0.1:")) { "Live tests run only against a local backend" }
    val application = InstrumentationRegistry.getInstrumentation().targetContext.applicationContext as DomaApplication
    if (!application.account.isSignedIn) {
        val ticket = InstrumentationRegistry.getArguments().getString("ticket").orEmpty()
        assertEquals(SignInResult.SignedIn, application.signInWithTicket(ticket))
    }
    return application
}

/** The first value of a live query that [matches]. */
suspend fun <T> eventually(query: Flow<Result<T>>, matches: (T) -> Boolean): T =
    withTimeout(15_000) { query.map { it.getOrThrow() }.filter(matches).first() }
