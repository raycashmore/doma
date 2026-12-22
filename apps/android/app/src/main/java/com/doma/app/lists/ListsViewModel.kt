package com.doma.app.lists

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.StateFlow

class ListsViewModel(client: ListsClient) : ViewModel() {
    private val retries = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    val lists: StateFlow<LiveState<List<DomaList>>> =
        viewModelScope.liveState("Visible lists", retries) { client.visibleLists() }

    fun retry() {
        retries.tryEmit(Unit)
    }
}
