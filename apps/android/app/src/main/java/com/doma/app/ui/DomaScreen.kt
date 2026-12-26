package com.doma.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.doma.tokens.DomaColors

/** A cream sheet under the dark header, as on iOS and the web. [title] takes its style from the header, with [kicker] above it. [isOffline] adds a line saying so. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DomaScreen(
    title: @Composable () -> Unit,
    snackbars: SnackbarHostState,
    isOffline: Boolean,
    kicker: String? = null,
    navigationIcon: @Composable () -> Unit = {},
    actions: @Composable RowScope.() -> Unit = {},
    bottomBar: @Composable () -> Unit = {},
    content: @Composable () -> Unit,
) {
    val scroll = TopAppBarDefaults.exitUntilCollapsedScrollBehavior()
    Scaffold(
        // In landscape the phone's buttons can sit at the side, where they need the dark behind them.
        modifier = Modifier
            .background(DomaColors.warmBgDark.current)
            .windowInsetsPadding(WindowInsets.navigationBars.only(WindowInsetsSides.Horizontal))
            .nestedScroll(scroll.nestedScrollConnection),
        topBar = {
            DomaHeader(title, scroll.state, navigationIcon, actions, kicker)
        },
        bottomBar = {
            Surface {
                Box(Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom))) { bottomBar() }
            }
        },
        snackbarHost = { SnackbarHost(snackbars) },
        containerColor = DomaColors.warmBgDark.current,
    ) { padding ->
        Surface(
            modifier = Modifier.fillMaxSize().padding(top = padding.calculateTopPadding()),
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        ) {
            Column(
                Modifier
                    .padding(bottom = padding.calculateBottomPadding())
                    .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)),
            ) {
                if (isOffline) {
                    Text(
                        "Offline. Changes save when you reconnect.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 20.dp, end = 20.dp, top = 16.dp)
                            .semantics { liveRegion = LiveRegionMode.Polite },
                    )
                }
                Box(Modifier.weight(1f)) { content() }
            }
        }
    }
}
