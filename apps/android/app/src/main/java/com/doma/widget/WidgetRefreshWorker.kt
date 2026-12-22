package com.doma.widget

import android.annotation.SuppressLint
import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.WorkerParameters

/**
 * Counts refresh requests against completed refreshes, so a request that arrives while a refresh is
 * running is never dropped, and a burst of requests costs at most one more refresh.
 * It uses commit() so a count is on disk before its caller moves on.
 */
@SuppressLint("ApplySharedPref")
class WidgetRefreshRequests(context: Context) {
    private val preferences = context.applicationContext.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

    fun request() = synchronized(LOCK) {
        preferences.edit().putLong(REQUESTED, requested() + 1).commit()
    }

    /** The request count this refresh covers, or null when an earlier refresh already covered them all. */
    fun pending(): Long? = synchronized(LOCK) { requested().takeIf { requested -> requested > completed() } }

    fun complete(covered: Long) = synchronized(LOCK) {
        if (covered > completed()) preferences.edit().putLong(COMPLETED, covered).commit()
    }

    private fun requested() = preferences.getLong(REQUESTED, 0)

    private fun completed() = preferences.getLong(COMPLETED, 0)

    private companion object {
        /** Shared by every instance: each caller makes its own. */
        val LOCK = Any()
        const val PREFERENCES = "doma-widget-refresh-requests"
        const val REQUESTED = "requested"
        const val COMPLETED = "completed"
    }
}

object WidgetRefreshWork {
    fun enqueueNow(context: Context) {
        WidgetRefreshRequests(context).request()
        val request = OneTimeWorkRequestBuilder<WidgetRefreshWorker>()
            .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
            .addTag(WidgetRefreshWorker.ON_DEMAND_TAG)
            .build()
        // Appending queues behind a running refresh instead of dropping the request; the queued runs
        // that find nothing new return at once.
        WorkManager.getInstance(context).enqueueUniqueWork(WORK_NAME, ExistingWorkPolicy.APPEND_OR_REPLACE, request)
    }

    private const val WORK_NAME = "doma-widget-refresh-now"
}

class WidgetRefreshWorker(
    context: Context,
    parameters: WorkerParameters,
) : CoroutineWorker(context, parameters) {
    override suspend fun doWork(): Result {
        val application = applicationContext as DomaApplication
        val requests = WidgetRefreshRequests(application)
        // The periodic run always refreshes; an on-demand run only when a request is still uncovered.
        val covered = requests.pending()
        if (covered == null && tags.contains(ON_DEMAND_TAG)) return Result.success()

        if (!application.widgetRefreshCoordinator.refreshWidgets()) return Result.retry()
        covered?.let(requests::complete)
        return Result.success()
    }

    internal companion object {
        const val ON_DEMAND_TAG = "doma-widget-refresh-on-demand"
    }
}
