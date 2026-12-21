package com.doma.widget

import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.CalendarContract
import java.net.URI
import java.time.Instant

/** Where the Home widget's tiles open. The list and the note open Doma on the web until the app has native screens (RAY-323, RAY-325). */
object HomeWidgetLinks {
    /** The phone's calendar, at [at]. */
    fun calendar(at: Instant): Intent = Intent(
        Intent.ACTION_VIEW,
        ContentUris.withAppendedId(CalendarContract.CONTENT_URI.buildUpon().appendPath("time").build(), at.toEpochMilli()),
    ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    fun list(context: Context, listsPwaUrl: String, list: HomeWidgetSummary.GroceryList): Intent =
        web(context, listUrl(listsPwaUrl, list.publicId))

    fun note(context: Context, listsPwaUrl: String, note: HomeWidgetSummary.Note): Intent =
        web(context, noteUrl(listsPwaUrl, note))

    /** Doma Home on the web, as iOS opens its Home board. */
    fun home(context: Context, listsPwaUrl: String): Intent = web(context, homeUrl(listsPwaUrl))

    /** Doma's own screen, for a widget with no summary to open. */
    fun app(context: Context): Intent = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    private fun web(context: Context, url: String?): Intent =
        url?.let { Intent(Intent.ACTION_VIEW, Uri.parse(it)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) } ?: app(context)
}

/** The list at the Lists PWA's `/l/<publicId>`; its slug is optional there. */
fun listUrl(listsPwaUrl: String, publicId: String): String? =
    webBase(listsPwaUrl)?.let { base -> base.resolvePath("${base.rawPath.orEmpty().trimEnd('/')}/l/$publicId") }

/**
 * The web Home zone sits at the root of the domain the Lists zone shares. An email notice opens
 * its own page; a note opens the noticeboard.
 */
fun noteUrl(listsPwaUrl: String, note: HomeWidgetSummary.Note): String? = webBase(listsPwaUrl)?.resolvePath(
    if (note.kind == HomeWidgetSummary.Note.Kind.emailNotice) "/notices/${note.id}" else "/",
)

fun homeUrl(listsPwaUrl: String): String? = webBase(listsPwaUrl)?.resolvePath("/")

private fun webBase(url: String): URI? {
    val base = runCatching { URI(url.trimEnd('/')) }.getOrNull() ?: return null
    return base.takeIf { it.scheme in setOf("http", "https") && !it.host.isNullOrBlank() }
}

private fun URI.resolvePath(path: String): String? = runCatching { URI(scheme, rawAuthority, path, null, null).toASCIIString() }.getOrNull()
