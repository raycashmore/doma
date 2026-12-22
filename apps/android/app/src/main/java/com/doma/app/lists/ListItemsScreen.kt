package com.doma.app.lists

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.doma.app.ui.DomaScreen
import com.doma.app.ui.LoadingMessage
import com.doma.app.ui.StateMessage
import com.doma.app.ui.current
import com.doma.tokens.DomaColors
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
    val state by model.openList.collectAsStateWithLifecycle()
    val open = (state as? LiveState.Loaded)?.value

    LaunchedEffect(model) {
        // The newest tick replaces the offer to undo the one before.
        model.undoOffer.collectLatest { item ->
            if (item == null) return@collectLatest
            val result = snackbars.showSnackbar("Ticked off “${item.title}”", "Undo", duration = SnackbarDuration.Short)
            if (result == SnackbarResult.ActionPerformed) model.putBack(item)
            model.undoOfferEnded(item)
        }
    }

    DomaScreen(
        title = { ListTitle(open?.list?.name ?: openedName, isShared = open?.list?.visibility == ListVisibility.Shared) },
        snackbars = snackbars,
        isOffline = isOffline,
        navigationIcon = {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "All lists") }
        },
        bottomBar = { if (open != null) AddItemBar(model.newItem, model::addItem) },
    ) {
        when (state) {
            LiveState.Loading -> LoadingMessage("Loading $openedName")
            LiveState.Failed -> StateMessage(
                title = "This list could not be loaded",
                detail = "Check your connection. Doma keeps trying.",
                actionLabel = "Try again",
                onAction = model::retry,
            )
            is LiveState.Loaded -> when {
                open == null -> StateMessage("This list is unavailable", "It may have been deleted or is no longer shared.")
                open.activeItems.isEmpty() && open.completedItems.isEmpty() -> StateMessage("No items yet")
                else -> Items(open, onTickOff = model::tickOff, onPutBack = model::putBack, onEdit = model::edit)
            }
        }
    }

    model.editing?.let { edit -> ItemEditSheet(edit, onSave = model::saveEdit, onClose = model::closeEdit) }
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
private fun Items(
    open: OpenList,
    onTickOff: (DomaListItem) -> Unit,
    onPutBack: (DomaListItem) -> Unit,
    onEdit: (DomaListItem) -> Unit,
) {
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(top = 6.dp)) {
        rows(open.activeItems, isCompleted = false, onTickOff, onEdit)
        if (open.completedItems.isNotEmpty()) {
            item(key = "completed-header") { CompletedHeader(open.completedItems.size, Modifier.animateItem()) }
            rows(open.completedItems, isCompleted = true, onPutBack, onEdit)
        }
    }
}

/** Keyed by section too: a row that kept its key would take the scroll position with it when ticked off. */
private fun LazyListScope.rows(
    items: List<DomaListItem>,
    isCompleted: Boolean,
    onToggle: (DomaListItem) -> Unit,
    onEdit: (DomaListItem) -> Unit,
) = items(items, key = { "$isCompleted ${it.id}" }) { item ->
    Column(Modifier.animateItem()) {
        ListItemRow(item, isCompleted, onToggle = { onToggle(item) }, onEdit = { onEdit(item) })
        HorizontalDivider(Modifier.padding(start = 56.dp), thickness = Dp.Hairline)
    }
}

@Composable
private fun CompletedHeader(count: Int, modifier: Modifier) {
    Row(
        modifier
            .fillMaxWidth()
            .padding(start = 20.dp, end = 20.dp, top = 20.dp, bottom = 8.dp)
            .semantics(mergeDescendants = true) { heading() },
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text("Completed", style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold, modifier = Modifier.alignByBaseline())
        Text(
            "$count",
            style = MaterialTheme.typography.bodyMedium,
            color = DomaColors.warmTextTertiary.current,
            modifier = Modifier.alignByBaseline(),
        )
    }
}
