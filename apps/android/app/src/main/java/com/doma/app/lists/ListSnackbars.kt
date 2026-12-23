package com.doma.app.lists

import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.SnackbarVisuals

private class UndoVisuals(val offer: UndoOffer) : SnackbarVisuals {
    override val message = offer.message
    override val actionLabel = "Undo"
    override val duration = SnackbarDuration.Short
    override val withDismissAction = false
}

/** Returns whether the person took the undo. */
suspend fun SnackbarHostState.offerUndo(offer: UndoOffer): Boolean = showSnackbar(UndoVisuals(offer)) == SnackbarResult.ActionPerformed

/**
 * Takes the place of a tick's undo offer rather than waiting behind it. A deletion is final once its
 * offer ends, so the failure waits for that one.
 */
suspend fun SnackbarHostState.showFailure(message: String) {
    val current = currentSnackbarData
    if ((current?.visuals as? UndoVisuals)?.offer !is UndoOffer.Deleted) current?.dismiss()
    showSnackbar(message)
}
