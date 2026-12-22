package com.doma.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.doma.app.ui.LoadingMessage
import com.doma.app.ui.StateMessage
import com.doma.widget.SignInResult

@Composable
fun SignInScreen(result: SignInResult?, onContinueWithGoogle: () -> Unit, onTryAgain: () -> Unit) {
    Surface {
        Box(Modifier.safeDrawingPadding()) {
            when (result) {
                // Signed in: the lists replace this screen in a moment.
                null, SignInResult.SignedIn -> LoadingMessage("Signing in")
                is SignInResult.NeedsGoogle -> StateMessage(
                    title = "Sign in to Doma",
                    detail = result.message ?: "Use an approved Google account.",
                    actionLabel = "Continue with Google",
                    onAction = onContinueWithGoogle,
                )
                is SignInResult.Failed -> StateMessage(
                    title = "Could not sign in",
                    detail = result.message,
                    actionLabel = "Try again",
                    onAction = onTryAgain,
                )
            }
        }
    }
}
