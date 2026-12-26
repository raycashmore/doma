package com.doma.app.home

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** The card whose sheet is open. [item] follows the live board, so an edit made elsewhere shows. */
class OpenCard(item: BoardItem) {
    var item by mutableStateOf(item)
    var isArchiving by mutableStateOf(false)
    var archiveFailed by mutableStateOf(false)
}
