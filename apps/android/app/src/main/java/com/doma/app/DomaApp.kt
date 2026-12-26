package com.doma.app

import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.doma.app.ui.DomaTheme
import com.doma.app.ui.StateMessage
import com.doma.widget.DomaApplication
import com.doma.widget.WidgetRefreshWork

/** The whole app: sign-in until this phone holds a Doma login, then Home and Lists. */
@Composable
fun DomaApp(application: DomaApplication) {
    DomaTheme {
        if (!application.configuration.isConfigured) {
            Surface { StateMessage("Doma is not set up", "Add Doma client configuration to local.properties.") }
            return@DomaTheme
        }
        val isSignedIn by application.deviceLogin.linked.collectAsStateWithLifecycle()
        if (isSignedIn) {
            SignedInApp(application)
        } else {
            val model = viewModel {
                SignInViewModel(
                    resume = application.signIn::resume,
                    withGoogle = application.signIn::withGoogle,
                    onSignedIn = { WidgetRefreshWork.enqueueNow(application) },
                )
            }
            // The model outlives a sign-in, which can also finish after a sign-out.
            LaunchedEffect(model.result) { model.startIfFinished() }
            SignInScreen(model.result, model::continueWithGoogle, model::start)
        }
    }
}
