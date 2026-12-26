package com.doma.app.home

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.time.LocalDate

/**
 * A shared note being written, or [editing] an existing one, checked against the same limits as
 * `packages/convex/convex/home/manualNotes.ts`. [today] is the household's, offered as the first due date.
 */
class NoteDraft(today: LocalDate, editing: BoardItem.Note? = null) {
    /** Set when editing an existing note. */
    val noteId = editing?.noteId
    val title = TextFieldState(editing?.title.orEmpty())
    val detail = TextFieldState(editing?.detail.orEmpty())

    private val savedDueDate = editing?.dueDate?.let(HomeBoardPresentation::date)
    var hasDueDate by mutableStateOf(savedDueDate != null)

    /** The day picked, kept while [hasDueDate] is off. */
    var pickedDate: LocalDate by mutableStateOf(savedDueDate ?: today)

    var isSaving by mutableStateOf(false)
    var saveFailed by mutableStateOf(false)

    val trimmedTitle: String get() = title.text.trim().toString()
    val trimmedDetail: String? get() = detail.text.trim().toString().ifEmpty { null }

    /** `YYYY-MM-DD`. */
    val dueDate: String? get() = pickedDate.takeIf { hasDueDate }?.toString()

    /** Why the note can't be saved yet. Lengths are in UTF-16 units, as the server counts them, so an emoji counts as two. */
    val problem: String?
        get() = when {
            trimmedTitle.isEmpty() -> "Add a title."
            trimmedTitle.length > TITLE_LIMIT -> "Keep the title to $TITLE_LIMIT characters."
            (trimmedDetail?.length ?: 0) > DETAIL_LIMIT -> "Keep the detail to $DETAIL_LIMIT characters."
            else -> null
        }

    private val original = contents

    val hasChanges: Boolean get() = contents != original
    val canSave: Boolean get() = !isSaving && problem == null

    private val contents get() = Triple(title.text.toString(), detail.text.toString(), dueDate)

    private companion object {
        const val TITLE_LIMIT = 80
        const val DETAIL_LIMIT = 1_000
    }
}
