package com.doma.widget

import com.clerk.api.Clerk
import com.clerk.api.network.serialization.ClerkResult
import com.clerk.api.network.serialization.shortErrorMessageOrNull
import com.clerk.api.signin.SignIn
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first

sealed interface SignInResult {
    data object SignedIn : SignInResult

    /** Google sign-in is needed. [message] says why, when an attempt was refused. */
    data class NeedsGoogle(val message: String? = null) : SignInResult

    /** Sign-in could not start or finish; trying again from the start may work. */
    data class Failed(val message: String) : SignInResult
}

/** Signs this phone in with an approved Google account. Shared by the app and the widget's set-up. */
class DomaSignIn(private val account: DomaAccount) {
    /** Checks whether this phone is signed in, finishing a sign-in that a leftover Clerk session began. */
    suspend fun resume(): SignInResult {
        if (!Clerk.isInitialized.value && Clerk.initializationError.value != null) Clerk.reinitialize()
        if (awaitClerkInitialization() != null) {
            return SignInResult.Failed(
                "Doma sign-in could not start. Enable Clerk Native API in the Clerk Dashboard, then try again.",
            )
        }
        return when {
            account.isSignedIn -> SignInResult.SignedIn
            account.hasUnlinkedClerkSession() -> linkDevice()
            else -> SignInResult.NeedsGoogle()
        }
    }

    suspend fun withGoogle(): SignInResult {
        val result = runCatching { SignIn.authenticateWithGoogleOneTap(transferable = false) }
            .getOrElse { error -> return SignInResult.NeedsGoogle(googleSignInErrorMessage(error)) }
        return when (result) {
            is ClerkResult.Success -> {
                val sessionId = result.value.signIn?.createdSessionId ?: result.value.signUp?.createdSessionId
                    ?: return SignInResult.NeedsGoogle("Google did not complete a Doma session. Try again.")
                when (val activeSession = Clerk.auth.setActive(sessionId)) {
                    is ClerkResult.Success -> linkDevice()
                    is ClerkResult.Failure -> SignInResult.NeedsGoogle(activeSession.shortErrorMessageOrNull())
                }
            }

            is ClerkResult.Failure -> SignInResult.NeedsGoogle(result.shortErrorMessageOrNull())
        }
    }

    private suspend fun linkDevice(): SignInResult = when (account.linkFromClerk()) {
        DeviceLinkResult.Linked -> SignInResult.SignedIn
        DeviceLinkResult.Rejected ->
            SignInResult.NeedsGoogle("Doma could not verify this account. Use an approved Google account.")
        DeviceLinkResult.Unreachable ->
            SignInResult.Failed("Could not reach Doma to finish signing in. Check your connection and try again.")
    }

    private suspend fun awaitClerkInitialization(): Throwable? =
        combine(Clerk.isInitialized, Clerk.initializationError) { initialized, error -> initialized to error }
            .first { (initialized, error) -> initialized || error != null }
            .second
}

fun googleSignInErrorMessage(error: Throwable): String =
    if (error.message?.contains("Google One Tap Client ID") == true) {
        "Google sign-in is not configured for this Clerk environment."
    } else {
        "Google sign-in could not start. Try again."
    }
