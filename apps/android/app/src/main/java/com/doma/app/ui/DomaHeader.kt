package com.doma.app.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ProvideTextStyle
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.TopAppBarState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.doma.tokens.DomaColors

/**
 * The dark header, sized as on iOS: a slim bar with the large serif [title] close beneath it. As
 * [state] collapses, the large title slides away and a small one appears in the bar. Material's own
 * large top bar has a fixed height that leaves a gap above the title. [kicker] is a small line above
 * the large title, such as the date, which slides away with it.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DomaHeader(
    title: @Composable () -> Unit,
    state: TopAppBarState,
    navigationIcon: @Composable () -> Unit,
    actions: @Composable RowScope.() -> Unit,
    kicker: String? = null,
) {
    val isCollapsed by remember(state) { derivedStateOf { state.collapsedFraction > 0.5f } }
    val onHeader = DomaColors.warmTextOnDark.current
    Column(Modifier.background(DomaColors.warmBgDark.current)) {
        TopAppBar(
            title = {
                AnimatedVisibility(isCollapsed, enter = fadeIn(), exit = fadeOut()) {
                    Box(Modifier.semantics(mergeDescendants = true) { heading() }) { title() }
                }
            },
            navigationIcon = navigationIcon,
            actions = actions,
            expandedHeight = 48.dp,
            colors = TopAppBarDefaults.topAppBarColors(
                containerColor = Color.Transparent,
                titleContentColor = onHeader,
                navigationIconContentColor = onHeader,
                actionIconContentColor = onHeader,
            ),
        )
        Column(
            Modifier
                .fillMaxWidth()
                .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal))
                .clipToBounds()
                .layout { measurable, constraints ->
                    val placeable = measurable.measure(constraints)
                    state.heightOffsetLimit = -placeable.height.toFloat()
                    // A restored offset can be longer than the title, after the text size went down.
                    val offset = state.heightOffset.toInt().coerceAtLeast(-placeable.height)
                    layout(placeable.width, placeable.height + offset) { placeable.place(0, offset) }
                }
                .graphicsLayer { alpha = 1f - state.collapsedFraction }
                .then(if (isCollapsed) Modifier.clearAndSetSemantics {} else Modifier.semantics(mergeDescendants = true) { heading() })
                .padding(start = 20.dp, end = 20.dp, top = 4.dp, bottom = 14.dp),
        ) {
            CompositionLocalProvider(LocalContentColor provides onHeader) {
                if (kicker != null) KickerText(kicker, Modifier.padding(bottom = 2.dp), color = onHeader.copy(alpha = 0.7f))
                ProvideTextStyle(MaterialTheme.typography.headlineMedium, title)
            }
        }
    }
}
