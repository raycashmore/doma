package com.doma.app.lists

import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.doma.app.LiveState
import com.doma.app.ui.ConfirmDialog
import com.doma.app.ui.DomaScreen
import com.doma.app.ui.LoadingMessage
import com.doma.app.ui.StateMessage
import com.doma.widget.R
import kotlinx.coroutines.flow.collectLatest

/** One open list: tick items off, add them and edit them. [openedName] titles it until the list arrives. */
@Composable
fun ListItemsScreen(
    model: ListItemsViewModel,
    openedName: String,
    snackbars: SnackbarHostState,
    isOffline: Boolean,
    onBack: () -> Unit,
) {
    val isDefault by model.isDefault.collectAsStateWithLifecycle()
    val isGroceries by model.isGroceries.collectAsStateWithLifecycle()
    val isCategorising by model.categorisation.isRunning.collectAsStateWithLifecycle()
    val activity = LocalActivity.current
    val state by model.openList.collectAsStateWithLifecycle()
    val open = (state as? LiveState.Loaded)?.value

    LaunchedEffect(model) {
        // The newest change replaces the offer to undo the one before.
        model.undoOffer.collectLatest { offer ->
            if (offer == null) return@collectLatest
            if (snackbars.offerUndo(offer)) model.undo(offer) else model.undoOfferEnded(offer)
        }
    }
    LaunchedEffect(model) {
        // The next run takes the last one's report away.
        model.categorisation.report.collectLatest { report ->
            if (report == null) return@collectLatest
            snackbars.showReport(report.message)
            model.categorisation.reportShown(report)
        }
    }
    LifecycleStartEffect(model) {
        // A rotation stops the screen too, but the offer carries on after it.
        onStopOrDispose { if (activity?.isChangingConfigurations != true) model.finishDeletion() }
    }

    DomaScreen(
        title = { ListTitle(open?.list?.name ?: openedName, isShared = open?.list?.visibility == ListVisibility.Shared) },
        snackbars = snackbars,
        isOffline = isOffline,
        navigationIcon = {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "All lists") }
        },
        actions = {
            if (open != null) {
                ListMenu(
                    listName = open.list.name,
                    isDefault = isDefault,
                    isGroceries = isGroceries,
                    onRename = model::rename,
                    onMakeDefault = model::makeDefault,
                    onMakeGroceries = model::makeGroceries,
                    onDelete = {
                        model.deleteList()
                        onBack()
                    },
                    groupByMenu = if (open.properties.isEmpty()) null else { isExpanded, onClose ->
                        GroupByMenu(open, isExpanded, isCategorising, model::groupBy, model::categorise, onClose)
                    },
                )
            }
        },
        bottomBar = { if (open != null) AddItemBar(model.newItem, model::addItems) },
    ) {
        when (state) {
            LiveState.Loading -> LoadingMessage("Loading list")
            LiveState.Failed -> StateMessage(
                title = "This list could not be loaded",
                detail = "Check your connection. Doma keeps trying.",
                actionLabel = "Try again",
                onAction = model::retry,
            )
            is LiveState.Loaded -> when {
                open == null -> StateMessage("This list is unavailable", "It may have been deleted or is no longer shared.")
                open.activeItems.isEmpty() && open.completedItems.isEmpty() -> StateMessage("No items yet")
                else -> Column {
                    if (isCategorising) CategorisingRow()
                    // Keyed, so a new grouping starts from the top.
                    key(open.groupingProperty?.id) { Items(open, model) }
                }
            }
        }
    }

    ItemEditSheet(model.editing, onSave = model::saveEdit, onDelete = model::delete, onClose = model::closeEdit)
}

@Composable
private fun ListTitle(name: String, isShared: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
            name,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f, fill = false),
        )
        if (isShared) Icon(painterResource(R.drawable.ic_shared), contentDescription = "Shared", Modifier.size(20.dp), tint = LocalContentColor.current.copy(alpha = 0.6f))
    }
}

@Composable
private fun Items(open: OpenList, model: ListItemsViewModel) {
    val listState = rememberLazyListState()
    val drag = rememberDragToReorder(open.activeItems, DomaListItem::id, listState, model::move)

    @Composable
    fun ItemRow(item: DomaListItem, isCompleted: Boolean, moves: List<CustomAccessibilityAction> = emptyList()) = Column {
        SwipeToDelete(onDelete = { model.delete(item) }) {
            ListItemRow(
                item,
                isCompleted,
                onToggle = { if (isCompleted) model.putBack(item) else model.tickOff(item) },
                onEdit = { model.edit(item) },
                accessibilityActions = moves + CustomAccessibilityAction("Delete") {
                    model.delete(item)
                    true
                },
            )
        }
        HorizontalDivider(Modifier.padding(start = 56.dp), thickness = Dp.Hairline)
    }

    LazyColumn(Modifier.fillMaxSize(), listState) {
        // Always there, so a group that appears above the others is not left off the top of the screen.
        item(key = "top") { Spacer(Modifier.height(6.dp)) }
        if (open.groups == null) {
            itemsIndexed(drag.rows, key = { _, item -> item.id }) { index, item ->
                DraggableRow(drag, item.id) { ItemRow(item, isCompleted = false, moveActions(item.id, index, drag.rows.size, model::move)) }
            }
        } else {
            for (group in open.groups) {
                val collapseKey = "${open.groupingProperty?.id}:${group.id}"
                val isCollapsed = collapseKey in model.collapsedGroups
                item(key = "group ${group.id}") {
                    GroupHeader(group, isCollapsed, onToggle = { model.toggleGroup(collapseKey) }, Modifier.animateItem())
                }
                if (!isCollapsed) {
                    // Keyed by group too, so the list does not scroll after a row that moves to another.
                    items(group.items, key = { "${group.id} ${it.id}" }) { item -> Box(Modifier.animateItem()) { ItemRow(item, isCompleted = false) } }
                }
            }
        }
        if (open.completedItems.isNotEmpty()) {
            item(key = "completed-header") { CompletedHeader(open.completedItems.size, model::clearCompleted, Modifier.animateItem()) }
            // Keyed apart from the active rows: a row that kept its key would take the scroll position with it when ticked off.
            items(open.completedItems, key = { "completed ${it.id}" }) { item ->
                Box(Modifier.animateItem()) { ItemRow(item, isCompleted = true) }
            }
        }
    }
}

@Composable
private fun CategorisingRow() {
    Row(
        Modifier.padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 4.dp).semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
        Text("Categorising items…", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun CompletedHeader(count: Int, onClear: () -> Unit, modifier: Modifier) {
    var isConfirmingClear by rememberSaveable { mutableStateOf(false) }
    Row(
        modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SectionTitle("Completed", count, Modifier.weight(1f).semantics(mergeDescendants = true) { heading() })
        TextButton(onClick = { isConfirmingClear = true }, Modifier.semantics { contentDescription = "Clear completed items" }) {
            Text("Clear", color = MaterialTheme.colorScheme.secondary)
        }
    }
    if (isConfirmingClear) {
        ConfirmDialog(
            title = "Clear completed items?",
            detail = "This deletes every completed item in this list.",
            confirmLabel = "Clear completed",
            onConfirm = onClear,
            onClose = { isConfirmingClear = false },
        )
    }
}
