package com.doma.app.lists

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** A list being named, until it is created. */
class NewList {
    val name = TextFieldState()
    var visibility by mutableStateOf(ListVisibility.Personal)
    var isSaving by mutableStateOf(false)
    var saveFailed by mutableStateOf(false)

    val trimmedName: String get() = name.text.toString().trim()
    val canCreate: Boolean get() = !isSaving && trimmedName.isNotEmpty()
}
