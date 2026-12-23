package com.doma.widget

import android.content.Context
import android.content.Intent
import android.net.Uri

/** Opens a list in the app: `doma://lists/<publicId>`, as an intent to [MainActivity]. */
object ListLink {
    fun intent(context: Context, publicId: String): Intent =
        Intent(Intent.ACTION_VIEW, Uri.Builder().scheme(SCHEME).authority(HOST).appendPath(publicId).build(), context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)

    fun publicId(intent: Intent): String? =
        intent.data?.takeIf { it.scheme == SCHEME && it.host == HOST }?.pathSegments?.singleOrNull()

    /** The list a new activity should open. A restored activity keeps its first intent, and so does one reopened from Recents. */
    fun launchedWith(intent: Intent, isRestored: Boolean): String? {
        val isReplayed = isRestored || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
        return if (isReplayed) null else publicId(intent)
    }

    private const val SCHEME = "doma"
    private const val HOST = "lists"
}
