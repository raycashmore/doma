package com.doma.app

import android.graphics.Color
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.LocalActivity
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.EnterTransition
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.navigation
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.doma.app.home.HomeScreen
import com.doma.app.home.HomeViewModel
import com.doma.app.lists.ListItemsScreen
import com.doma.app.lists.ListItemsViewModel
import com.doma.app.lists.ListsScreen
import com.doma.app.lists.ListsViewModel
import com.doma.app.lists.showFailure
import com.doma.widget.DomaApplication
import com.doma.widget.DomaLink
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.serialization.Serializable

@Serializable
private data object HomeRoute

/** The Lists tab: all lists, and the open one above them. */
@Serializable
private data object ListsTabRoute

@Serializable
private data object ListsRoute

@Serializable
private data class ListRoute(
    val publicId: String,
    /** Blank when only the ID is known, as from a widget. */
    val name: String = "",
    /** Opened by the app on the first visit to Lists, not by the person. */
    val isReopened: Boolean = false,
)

/** Home and Lists, in two tabs. It opens on Home; Back from Lists returns there. */
@Composable
fun SignedInApp(application: DomaApplication) {
    val navigation = rememberNavController()
    val snackbars = remember { SnackbarHostState() }
    val isOffline by application.isOffline.collectAsStateWithLifecycle(false)
    val current by navigation.currentBackStackEntryAsState()
    LightSystemBarIcons()

    LaunchedEffect(Unit) {
        application.saves.nextFailure.filterNotNull().collect { failure ->
            snackbars.showFailure(failure.message)
            application.saves.failureShown(failure)
        }
    }

    var hasVisitedLists by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        application.linkToOpen.filterNotNull().collect { link ->
            application.cardToOpen.value = (link as? DomaLink.Card)?.boardItemId
            when (link) {
                DomaLink.Home, is DomaLink.Card -> navigation.showTab(DomaTab.Home)
                is DomaLink.OpenList -> {
                    navigation.showTab(DomaTab.Lists)
                    hasVisitedLists = true
                    // Left alone when already open, so half-typed text stays.
                    if (navigation.openListId != link.publicId) navigation.navigate(ListRoute(link.publicId)) { popUpTo(ListsRoute) }
                }
            }
            application.linkToOpen.compareAndSet(link, null)
        }
    }

    fun select(tab: DomaTab) {
        // Again from inside a tab, back to its first screen.
        if (tab == navigation.tab) {
            if (tab == DomaTab.Lists) navigation.popBackStack(ListsRoute, inclusive = false)
            return
        }
        // Moving on gives up a card still being waited for.
        application.cardToOpen.value = null
        navigation.showTab(tab)
        if (tab == DomaTab.Lists && !hasVisitedLists) {
            hasVisitedLists = true
            application.listsPlace.lastListId?.let { navigation.navigate(ListRoute(it, isReopened = true)) }
        }
    }

    Scaffold(
        bottomBar = { DomaTabBar(if (current.isInLists) DomaTab.Lists else DomaTab.Home, ::select) },
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
    ) { padding ->
        // Consumed, so a screen's own bar rises by only what the keyboard covers above the tabs.
        NavHost(navigation, startDestination = HomeRoute, Modifier.padding(padding).consumeWindowInsets(padding)) {
            composable<HomeRoute> {
                val model = viewModel { HomeViewModel(application.homeClient, application.saves) }
                HomeScreen(
                    model = model,
                    cardToOpen = application.cardToOpen,
                    budgetUrl = application.configuration.budgetUrl,
                    snackbars = snackbars,
                    isOffline = isOffline,
                    onSignOut = application::signOut,
                )
            }
            navigation<ListsTabRoute>(startDestination = ListsRoute) {
                composable<ListsRoute> {
                    val model = viewModel { ListsViewModel(application.listsClient, application.saves, application.listsPlace) }
                    ListsScreen(
                        model = model,
                        snackbars = snackbars,
                        isOffline = isOffline,
                        onOpen = { list -> navigation.navigate(ListRoute(list.publicId, list.name)) { launchSingleTop = true } },
                        onSignOut = application::signOut,
                    )
                }
                composable<ListRoute>(
                    // Reopening is where Lists starts, not a move from all lists.
                    enterTransition = { if (targetState.toRoute<ListRoute>().isReopened) EnterTransition.None else null },
                ) { entry ->
                    val route = entry.toRoute<ListRoute>()
                    val model = viewModel {
                        ListItemsViewModel(
                            route.publicId,
                            application.listsClient,
                            application.saves,
                            application.heldCompletions,
                            application.heldDeletions,
                            application.heldOrders.of(route.publicId),
                            application.categorisations.of(route.publicId),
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
    }
}

/** Over the dark header and tab bar. Signed out, they follow the phone's light or dark mode again. */
@Composable
private fun LightSystemBarIcons() {
    val activity = LocalActivity.current as? ComponentActivity ?: return
    DisposableEffect(activity) {
        val dark = SystemBarStyle.dark(Color.TRANSPARENT)
        activity.enableEdgeToEdge(statusBarStyle = dark, navigationBarStyle = dark)
        onDispose { activity.enableEdgeToEdge() }
    }
}

private val NavBackStackEntry?.isInLists: Boolean
    get() = this?.destination?.hierarchy?.any { it.hasRoute<ListsTabRoute>() } == true

private val NavHostController.tab: DomaTab get() = if (currentBackStackEntry.isInLists) DomaTab.Lists else DomaTab.Home

private val NavHostController.openListId: String?
    get() = currentBackStackEntry?.takeIf { it.destination.hasRoute<ListRoute>() }?.toRoute<ListRoute>()?.publicId

/** Moves to [tab] as it was left. */
private fun NavHostController.showTab(tab: DomaTab) {
    if (tab == this.tab) return
    navigate(if (tab == DomaTab.Home) HomeRoute else ListsTabRoute) {
        popUpTo<HomeRoute> { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}
