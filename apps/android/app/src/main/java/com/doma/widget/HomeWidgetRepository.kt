package com.doma.widget

import java.time.Instant
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeout

/** Fetches the Home widget's summary. A failure keeps the last one, so its events still leave as they finish. */
class HomeWidgetRepository(private val application: DomaApplication) {
    /** False on a transient failure, so the refresh retries. */
    suspend fun refresh(isCurrent: () -> Boolean): Boolean = runCatching {
        // The query reads the clock, so a token from the current minute avoids a cached older result.
        val token = (Instant.now().toEpochMilli() / 60_000).toDouble()
        val summary = loggedIn({ application.convexClient.ensureLoggedIn(application) }) {
            withTimeout(QUERY_TIMEOUT_MS) {
                application.convexClient
                    .subscribe<HomeWidgetSummary>("home/widgetSummary:homeWidgetSummary", args = mapOf("refreshToken" to token))
                    .first()
                    .getOrThrow()
            }
        }
        application.widgetStateStore.saveHomeSummary(summary, isCurrent)
    }.isSuccess

    private companion object {
        const val QUERY_TIMEOUT_MS = 10_000L
    }
}
