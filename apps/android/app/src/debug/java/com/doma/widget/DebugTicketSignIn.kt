package com.doma.widget

import com.clerk.api.Clerk
import com.clerk.api.network.serialization.ClerkResult
import com.clerk.api.network.serialization.shortErrorMessageOrNull

/** Signs in with a Clerk development ticket, since an emulator has no approved Google account. */
suspend fun DomaApplication.signInWithTicket(ticket: String): SignInResult {
    val resumed = signIn.resume()
    if (resumed !is SignInResult.NeedsGoogle) return resumed
    val sessionId = when (val result = Clerk.auth.signInWithTicket(ticket)) {
        is ClerkResult.Success -> result.value.createdSessionId
        is ClerkResult.Failure -> return SignInResult.Failed("Ticket refused: ${result.shortErrorMessageOrNull()} ${result.throwable}")
    } ?: return SignInResult.Failed("The ticket did not complete a sign-in.")
    if (Clerk.auth.setActive(sessionId) !is ClerkResult.Success) return SignInResult.Failed("The session did not start.")
    return signIn.resume()
}
