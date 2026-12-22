package com.doma.app

import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.doma.app.lists.ListItemsScreen
import com.doma.app.lists.ListItemsViewModel
import com.doma.app.lists.ListsScreen
import com.doma.app.lists.ListsViewModel
import com.doma.app.ui.DomaTheme
import com.doma.app.ui.StateMessage
import com.doma.widget.DomaApplication
import com.doma.widget.WidgetRefreshWork
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.serialization.Serializable

@Serializable
private data object ListsRoute

@Serializable
private data class ListRoute(val publicId: String, val name: String)

/** The whole app: sign-in until this phone holds a Doma login, then the lists. */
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

@Composable
private fun SignedInApp(application: DomaApplication) {
    val navigation = rememberNavController()
    val snackbars = remember { SnackbarHostState() }
    val isOffline by application.isOffline.collectAsStateWithLifecycle(false)

    LaunchedEffect(Unit) {
        application.listSaves.nextFailure.filterNotNull().collect { failure ->
            // Takes the place of an undo offer rather than waiting behind it.
            snackbars.currentSnackbarData?.dismiss()
            snackbars.showSnackbar(failure.message)
            application.listSaves.failureShown(failure)
        }
    }

    NavHost(navigation, startDestination = ListsRoute) {
        composable<ListsRoute> {
            val model = viewModel { ListsViewModel(application.listsClient) }
            val lists by model.lists.collectAsStateWithLifecycle()
            ListsScreen(
                lists = lists,
                snackbars = snackbars,
                isOffline = isOffline,
                onOpen = { list -> navigation.navigate(ListRoute(list.publicId, list.name)) { launchSingleTop = true } },
                onRetry = model::retry,
                onSignOut = application::signOut,
            )
        }
        composable<ListRoute> { entry ->
            val route = entry.toRoute<ListRoute>()
            val model = viewModel {
                ListItemsViewModel(route.publicId, application.listsClient, application.listSaves, application.heldCompletions)
            }
            ListItemsScreen(
                model = model,
                openedName = route.name,
                snackbars = snackbars,
                isOffline = isOffline,
                onBack = { navigation.popBackStack(ListsRoute, inclusive = false) },
            )
        }
    }
}
