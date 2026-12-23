package com.doma.app.lists

import android.content.Context
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Where the person was in Lists, kept so the app reopens there. */
class ListsPlace(context: Context) {
    private val preferences = context.getSharedPreferences("lists-place", Context.MODE_PRIVATE)
    private val _tab = MutableStateFlow(if (preferences.getBoolean(IS_PERSONAL, false)) ListVisibility.Personal else ListVisibility.Shared)

    /** Follows the last list opened, so going back from it shows the tab it is in. */
    val tab: StateFlow<ListVisibility> = _tab.asStateFlow()

    val lastListId: String? get() = preferences.getString(LAST_LIST, null)

    @Synchronized
    fun opened(list: DomaList) {
        preferences.edit { putString(LAST_LIST, list.publicId) }
        showTab(list.visibility)
    }

    fun showTab(visibility: ListVisibility) {
        preferences.edit { putBoolean(IS_PERSONAL, visibility == ListVisibility.Personal) }
        _tab.value = visibility
    }

    /** For a list that is gone. */
    @Synchronized
    fun forget(listPublicId: String) {
        if (lastListId == listPublicId) preferences.edit { remove(LAST_LIST) }
    }

    fun clear() {
        preferences.edit { clear() }
        _tab.value = ListVisibility.Shared
    }

    private companion object {
        const val LAST_LIST = "last_list_public_id"
        const val IS_PERSONAL = "is_personal_tab"
    }
}
