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

private class ReportVisuals(override val message: String) : SnackbarVisuals {
    override val actionLabel = null
    override val duration = SnackbarDuration.Long
    override val withDismissAction = false
}

/** Takes the place of a report on screen. Returns whether the person took it. */
suspend fun SnackbarHostState.offerUndo(offer: UndoOffer): Boolean {
    currentSnackbarData?.takeIf { it.visuals is ReportVisuals }?.dismiss()
    return showSnackbar(UndoVisuals(offer)) == SnackbarResult.ActionPerformed
}

/**
 * Takes the place of a tick's undo offer rather than waiting behind it. A deletion is final once its
 * offer ends, so the failure waits for that one.
 */
suspend fun SnackbarHostState.showFailure(message: String) {
    dismissTickOffer()
    showSnackbar(message)
}

/** What something the person asked for did. It waits behind a failure, which is shown only once, and a deletion's undo. */
suspend fun SnackbarHostState.showReport(message: String) {
    dismissTickOffer()
    showSnackbar(ReportVisuals(message))
}

private fun SnackbarHostState.dismissTickOffer() {
    currentSnackbarData?.takeIf { (it.visuals as? UndoVisuals)?.offer is UndoOffer.TickedOff }?.dismiss()
}
