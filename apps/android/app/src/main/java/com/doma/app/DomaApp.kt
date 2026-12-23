package com.doma.app

import androidx.compose.animation.EnterTransition
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.doma.app.lists.ListItemsScreen
import com.doma.app.lists.ListItemsViewModel
import com.doma.app.lists.ListsScreen
import com.doma.app.lists.ListsViewModel
import com.doma.app.lists.LiveState
import com.doma.app.lists.showFailure
import com.doma.app.ui.DomaTheme
import com.doma.app.ui.StateMessage
import com.doma.widget.DomaApplication
import com.doma.widget.WidgetRefreshWork
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.serialization.Serializable

@Serializable
private data object ListsRoute

@Serializable
private data class ListRoute(
    val publicId: String,
    /** Blank when only the ID is known, as from a widget. */
    val name: String = "",
    /** Opened by the app at launch, not by the person. */
    val isReopened: Boolean = false,
)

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
            snackbars.showFailure(failure.message)
            application.listSaves.failureShown(failure)
        }
    }

    var hasReopened by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        val lastListId = application.listsPlace.lastListId
        if (!hasReopened && application.listToOpen.value == null && lastListId != null) {
            navigation.navigate(ListRoute(lastListId, isReopened = true))
        }
        hasReopened = true
        application.listToOpen.filterNotNull().collect { publicId ->
            // Left alone when already open, so half-typed text stays.
            val open = navigation.currentBackStackEntry?.takeIf { it.destination.hasRoute<ListRoute>() }?.toRoute<ListRoute>()
            if (open?.publicId != publicId) navigation.navigate(ListRoute(publicId)) { popUpTo(ListsRoute) }
            application.listToOpen.compareAndSet(publicId, null)
        }
    }

    NavHost(navigation, startDestination = ListsRoute) {
        composable<ListsRoute> {
            val model = viewModel { ListsViewModel(application.listsClient, application.listSaves, application.listsPlace) }
            ListsScreen(
                model = model,
                snackbars = snackbars,
                isOffline = isOffline,
                onOpen = { list -> navigation.navigate(ListRoute(list.publicId, list.name)) { launchSingleTop = true } },
                onSignOut = application::signOut,
            )
        }
        composable<ListRoute>(
            // Reopening is where the app starts, not a move from the lists.
            enterTransition = { if (targetState.toRoute<ListRoute>().isReopened) EnterTransition.None else null },
        ) { entry ->
            val route = entry.toRoute<ListRoute>()
            val model = viewModel {
                ListItemsViewModel(
                    route.publicId,
                    application.listsClient,
                    application.listSaves,
                    application.heldCompletions,
                    application.heldDeletions,
                    application.heldOrders.of(route.publicId),
                    application.listsPlace,
                )
            }
            if (route.isReopened) {
                LaunchedEffect(model) {
                    // Gone since last time, so start from the lists instead.
                    val first = model.openList.first { it is LiveState.Loaded }
                    if (first == LiveState.Loaded(null)) navigation.popBackStack(ListsRoute, inclusive = false)
                }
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
