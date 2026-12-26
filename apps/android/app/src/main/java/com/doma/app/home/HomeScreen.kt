package com.doma.app.home

import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.doma.app.AppMenu
import com.doma.app.LiveState
import com.doma.app.ui.DomaScreen
import com.doma.app.ui.LoadingMessage
import com.doma.app.ui.StateMessage
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch

/** The noticeboard: what needs the household's attention today. [cardToOpen] is cleared once its card opens or proves gone. */
@Composable
fun HomeScreen(
    model: HomeViewModel,
    cardToOpen: MutableStateFlow<String?>,
    budgetUrl: String?,
    snackbars: SnackbarHostState,
    isOffline: Boolean,
    onSignOut: () -> Unit,
) {
    val state by model.board.collectAsStateWithLifecycle()
    val openCard by model.openCard.collectAsStateWithLifecycle()
    val draft by model.draft.collectAsStateWithLifecycle()
    val board = (state as? LiveState.Loaded)?.value
    val presentation = remember(board) { board?.let(::HomeBoardPresentation) }
    val context = LocalContext.current
    val isStillOffline by rememberUpdatedState(isOffline)

    LaunchedEffect(model) {
        cardToOpen.collectLatest { itemId ->
            // Cleared: whatever was being waited for is no longer wanted.
            if (itemId == null) return@collectLatest
            val hasOpened = model.openWhenReady(itemId)
            if (!hasOpened) {
                val message = if (isStillOffline) "You're offline, so that card can't be found." else "That card is no longer on the noticeboard."
                // On its own, since clearing the request ends this block.
                this@LaunchedEffect.launch { snackbars.showSnackbar(message) }
            }
            cardToOpen.compareAndSet(itemId, null)
        }
    }

    DomaScreen(
        title = { Text("Noticeboard") },
        kicker = presentation?.headerDate,
        snackbars = snackbars,
        isOffline = isOffline,
        actions = {
            // The household's own date comes with the board.
            IconButton(onClick = model::startNote, enabled = board != null) { Icon(Icons.Default.Add, contentDescription = "Add note") }
            AppMenu(onSignOut)
        },
    ) {
        when {
            presentation != null -> BoardCards(presentation, model::open)
            state == LiveState.Failed -> StateMessage(
                title = "Household noticeboard is unavailable",
                detail = "Check your connection. Doma keeps trying.",
                actionLabel = "Try again",
                onAction = model::retry,
            )
            else -> LoadingMessage("Loading noticeboard")
        }
    }

    if (presentation != null) {
        CardDetailSheet(
            openCard,
            presentation,
            onEdit = model::editNote,
            onOpenSpending = budgetUrl?.let { url ->
                {
                    model.closeCard()
                    CustomTabsIntent.Builder().build().launchUrl(context, Uri.parse(url))
                }
            },
            onArchive = model::archive,
            onClose = model::closeCard,
        )
    }
    NoteEditorSheet(draft, onSave = model::saveNote, onClose = model::closeNote)
}
