package com.doma.widget

import android.content.Context
import android.content.Intent
import android.net.Uri

/** A place in the app that a widget opens, sent as an intent to [MainActivity]. */
sealed interface DomaLink {
    /** `doma://lists/<publicId>` */
    data class OpenList(val publicId: String) : DomaLink

    /** `doma://home`, the noticeboard. */
    data object Home : DomaLink

    /** `doma://home/<board item id>`, one noticeboard card, such as `manualNote:<id>`. */
    data class Card(val boardItemId: String) : DomaLink

    fun intent(context: Context): Intent {
        val uri = Uri.Builder().scheme(SCHEME)
        when (this) {
            is OpenList -> uri.authority(LISTS).appendPath(publicId)
            Home -> uri.authority(HOME)
            is Card -> uri.authority(HOME).appendPath(boardItemId)
        }
        return Intent(Intent.ACTION_VIEW, uri.build(), context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }

    companion object {
        private const val SCHEME = "doma"
        private const val LISTS = "lists"
        private const val HOME = "home"

        fun of(intent: Intent): DomaLink? {
            val uri = intent.data?.takeIf { it.scheme == SCHEME } ?: return null
            val path = uri.pathSegments
            return when {
                uri.host == LISTS && path.size == 1 -> OpenList(path.single())
                uri.host == HOME && path.isEmpty() -> Home
                uri.host == HOME && path.size == 1 -> Card(path.single())
                else -> null
            }
        }

        /** The link a new activity should follow. A restored activity keeps its first intent, and so does one reopened from Recents. */
        fun launchedWith(intent: Intent, isRestored: Boolean): DomaLink? {
            val isReplayed = isRestored || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
            return if (isReplayed) null else of(intent)
        }
    }
}
