package com.doma.app.lists

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.doma.app.ui.DomaScreen
import com.doma.app.ui.LoadingMessage
import com.doma.app.ui.StateMessage

/** All lists, one tab for shared and one for personal. */
@Composable
fun ListsScreen(
    lists: LiveState<List<DomaList>>,
    snackbars: SnackbarHostState,
    isOffline: Boolean,
    onOpen: (DomaList) -> Unit,
    onRetry: () -> Unit,
    onSignOut: () -> Unit,
) {
    DomaScreen(
        title = { Text("Lists", style = MaterialTheme.typography.headlineMedium) },
        snackbars = snackbars,
        isOffline = isOffline,
        actions = { AppMenu(onSignOut) },
    ) {
        when (lists) {
            LiveState.Loading -> LoadingMessage("Loading lists")
            LiveState.Failed -> StateMessage(
                title = "Lists are unavailable",
                detail = "Check your connection. Doma keeps trying.",
                actionLabel = "Try again",
                onAction = onRetry,
            )
            is LiveState.Loaded -> ListsByVisibility(lists.value, onOpen)
        }
    }
}

@Composable
private fun ListsByVisibility(lists: List<DomaList>, onOpen: (DomaList) -> Unit) {
    var visibility by rememberSaveable { mutableStateOf(ListVisibility.Shared) }
    val shown = lists.filter { it.visibility == visibility }
    Column {
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 20.dp, bottom = 8.dp)) {
            ListVisibility.entries.forEachIndexed { index, option ->
                SegmentedButton(
                    selected = option == visibility,
                    onClick = { visibility = option },
                    shape = SegmentedButtonDefaults.itemShape(index, ListVisibility.entries.size),
                ) { Text(option.name) }
            }
        }
        if (shown.isEmpty()) {
            StateMessage(if (visibility == ListVisibility.Shared) "No shared lists" else "No personal lists")
        } else {
            LazyColumn(Modifier.fillMaxSize()) {
                items(shown, key = { it.publicId }) { list ->
                    Text(
                        list.name,
                        style = MaterialTheme.typography.bodyLarge,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(onClickLabel = "Open list") { onOpen(list) }
                            .heightIn(min = 56.dp)
                            .wrapContentHeight(Alignment.CenterVertically)
                            .padding(horizontal = 20.dp, vertical = 12.dp),
                    )
                    HorizontalDivider(Modifier.padding(start = 20.dp))
                }
            }
        }
    }
}
