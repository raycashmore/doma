package com.doma.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SheetValue
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/**
 * A form in a sheet, shown while [value] is set. However it is cleared, the sheet slides away before
 * it leaves the screen. Closing while [hasUnsavedChanges] asks first; [content] gets that same close.
 */
@Composable
fun <T : Any> DomaSheet(
    value: T?,
    onClose: () -> Unit,
    hasUnsavedChanges: (T) -> Boolean = { false },
    content: @Composable ColumnScope.(value: T, requestClose: () -> Unit) -> Unit,
) {
    var shown by remember { mutableStateOf(value) }
    // Also when the slide ends, since the same value can come back during it.
    LaunchedEffect(value, shown) { if (value != null) shown = value }
    shown?.let { current ->
        key(current) {
            SlidingSheet(isClosing = value !== current, hasUnsavedChanges(current), onClose, onHidden = { if (shown === current) shown = null }) { requestClose ->
                content(current, requestClose)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SlidingSheet(
    isClosing: Boolean,
    hasUnsavedChanges: Boolean,
    onClose: () -> Unit,
    onHidden: () -> Unit,
    content: @Composable ColumnScope.(requestClose: () -> Unit) -> Unit,
) {
    var isConfirmingDiscard by rememberSaveable { mutableStateOf(false) }
    val wouldLoseChanges by rememberUpdatedState(hasUnsavedChanges && !isClosing)
    val requestClose = { if (wouldLoseChanges) isConfirmingDiscard = true else onClose() }
    val sheet = rememberModalBottomSheetState(
        skipPartiallyExpanded = true,
        // A swipe down springs back while there is something to lose, and asks.
        confirmValueChange = { value ->
            val stays = value == SheetValue.Hidden && wouldLoseChanges
            if (stays) isConfirmingDiscard = true
            !stays
        },
    )
    LaunchedEffect(isClosing) {
        if (!isClosing) return@LaunchedEffect
        // A touch can interrupt the slide; the sheet still has to go.
        try {
            sheet.hide()
        } finally {
            onHidden()
        }
    }
    ModalBottomSheet(onDismissRequest = requestClose, sheetState = sheet) {
        // Before the sheet's own back gesture, which would leave it shrunk when closing is refused.
        BackHandler(enabled = wouldLoseChanges) { isConfirmingDiscard = true }
        Column(
            Modifier.verticalScroll(rememberScrollState()).padding(start = 20.dp, end = 20.dp, bottom = 20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) { content(requestClose) }
    }
    if (isConfirmingDiscard) {
        ConfirmDialog(
            title = "Discard your changes?",
            confirmLabel = "Discard",
            dismissLabel = "Keep editing",
            onConfirm = onClose,
            onClose = { isConfirmingDiscard = false },
        )
    }
}
