package com.doma.widget

import android.content.Context

/**
 * The last Clerk session this phone finished with. Clerk's own sign-out can fail, so its ID is kept
 * to stop a leftover session from signing the phone back in.
 */
class SpentClerkSession(context: Context) {
    private val preferences = context.getSharedPreferences("spent-clerk-session", Context.MODE_PRIVATE)

    fun remember(sessionId: String) = preferences.edit().putString(KEY, sessionId).apply()

    fun matches(sessionId: String): Boolean = preferences.getString(KEY, null) == sessionId

    private companion object {
        const val KEY = "id"
    }
}
