package com.doma.app.lists

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.doma.app.AppMenu
import com.doma.app.LiveState
import com.doma.app.ui.DomaScreen
import com.doma.app.ui.LoadingMessage
import com.doma.app.ui.StateMessage

/** All lists, one tab for shared and one for personal. */
@Composable
fun ListsScreen(
    model: ListsViewModel,
    snackbars: SnackbarHostState,
    isOffline: Boolean,
    onOpen: (DomaList) -> Unit,
    onSignOut: () -> Unit,
) {
    val state by model.lists.collectAsStateWithLifecycle()
    val tab by model.tab.collectAsStateWithLifecycle()

    LaunchedEffect(model.created) {
        model.created?.let { list ->
            model.createdOpened()
            onOpen(list)
        }
    }

    DomaScreen(
        title = { Text("Lists") },
        snackbars = snackbars,
        isOffline = isOffline,
        actions = {
            IconButton(onClick = model::startNewList) { Icon(Icons.Default.Add, contentDescription = "New list") }
            AppMenu(onSignOut)
        },
    ) {
        when (val lists = state) {
            LiveState.Loading -> LoadingMessage("Loading lists")
            LiveState.Failed -> StateMessage(
                title = "Lists are unavailable",
                detail = "Check your connection. Doma keeps trying.",
                actionLabel = "Try again",
                onAction = model::retry,
            )
            is LiveState.Loaded -> Column {
                VisibilityPicker(tab, model::showTab, Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 20.dp, bottom = 8.dp))
                if (lists.value.isEmpty()) {
                    StateMessage(if (tab == ListVisibility.Shared) "No shared lists" else "No personal lists")
                } else {
                    // A tab of its own, so neither a scroll position nor a drag carries over.
                    key(tab) { ListRows(lists.value, onOpen, model::move) }
                }
            }
        }
    }

    NewListSheet(model.newList, onCreate = model::createList, onClose = model::closeNewList)
}

@Composable
private fun ListRows(lists: List<DomaList>, onOpen: (DomaList) -> Unit, onMove: (String, Int) -> Unit) {
    val listState = rememberLazyListState()
    val drag = rememberDragToReorder(lists, DomaList::publicId, listState, onMove)
    LazyColumn(Modifier.fillMaxSize(), listState) {
        itemsIndexed(drag.rows, key = { _, list -> list.publicId }) { index, list ->
            DraggableRow(drag, list.publicId) {
                Column {
                    Text(
                        list.name,
                        style = MaterialTheme.typography.bodyLarge,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(onClickLabel = "Open list") { onOpen(list) }
                            .semantics { customActions = moveActions(list.publicId, index, drag.rows.size, onMove) }
                            .heightIn(min = 48.dp)
                            .wrapContentHeight(Alignment.CenterVertically)
                            .padding(horizontal = 20.dp, vertical = 8.dp),
                    )
                    HorizontalDivider(Modifier.padding(start = 20.dp))
                }
            }
        }
    }
}
