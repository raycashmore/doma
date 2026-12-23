package com.doma.app.lists

import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.unit.dp
import sh.calvin.reorderable.ReorderableItem
import sh.calvin.reorderable.ReorderableLazyListState
import sh.calvin.reorderable.rememberReorderableLazyListState

/** Rows that can be dragged after a press and hold. [rows] is the order to draw, which follows the finger. */
class DragToReorder<T>(val rows: List<T>, val state: ReorderableLazyListState, val onDrop: (id: String) -> Unit)

/** Each row's key in [listState] must be its [id]. [onMove] gets a dropped row's new place. */
@Composable
fun <T> rememberDragToReorder(
    items: List<T>,
    id: (T) -> String,
    listState: LazyListState,
    onMove: (id: String, targetIndex: Int) -> Unit,
): DragToReorder<T> {
    var dragged by remember { mutableStateOf<List<String>?>(null) }
    val currentItems by rememberUpdatedState(items)
    fun shownIds() = currentItems.inOrder(dragged, id).map(id)

    val state = rememberReorderableLazyListState(listState) { from, to ->
        val ids = shownIds()
        ids.moving(from.key as String, ids.indexOf(to.key))?.let { dragged = it }
    }
    // The dropped order stays up until the new items bring it, so the row does not flick back.
    LaunchedEffect(items) { if (!state.isAnyItemDragging) dragged = null }

    return DragToReorder(items.inOrder(dragged, id), state) { droppedId ->
        val target = shownIds().indexOf(droppedId)
        if (target < 0 || currentItems.map(id).indexOf(droppedId) == target) dragged = null else onMove(droppedId, target)
    }
}

@Composable
fun LazyItemScope.DraggableRow(drag: DragToReorder<*>, id: String, content: @Composable () -> Unit) {
    val haptics = LocalHapticFeedback.current
    ReorderableItem(drag.state, key = id) { isDragging ->
        Surface(
            modifier = Modifier.longPressDraggableHandle(
                onDragStarted = { haptics.performHapticFeedback(HapticFeedbackType.LongPress) },
                onDragStopped = { drag.onDrop(id) },
            ),
            shadowElevation = if (isDragging) 6.dp else 0.dp,
            content = content,
        )
    }
}

/** What TalkBack and Switch Access offer in place of dragging the row at [index]. */
fun moveActions(id: String, index: Int, count: Int, onMove: (id: String, targetIndex: Int) -> Unit): List<CustomAccessibilityAction> =
    listOfNotNull(
        moveAction("Move up", id, index - 1, onMove).takeIf { index > 0 },
        moveAction("Move down", id, index + 1, onMove).takeIf { index < count - 1 },
    )

private fun moveAction(label: String, id: String, targetIndex: Int, onMove: (String, Int) -> Unit) =
    CustomAccessibilityAction(label) {
        onMove(id, targetIndex)
        true
    }
