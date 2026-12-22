package com.doma.widget

import android.content.Context
import androidx.glance.appwidget.GlanceAppWidgetManager
import com.google.android.gms.tasks.Tasks
import com.google.firebase.messaging.FirebaseMessaging

class WidgetRefreshCoordinator(
    private val application: DomaApplication,
) {
    private suspend fun registerAuthenticatedDevice(isCurrent: () -> Boolean): Boolean {
        if (!isCurrent()) return false
        val fcmToken = runCatching { Tasks.await(FirebaseMessaging.getInstance().token) }.getOrNull() ?: return false
        if (!isCurrent()) return false
        return runCatching {
            loggedIn({ application.convexClient.ensureLoggedIn(application) }) {
                application.convexClient.mutation(
                    name = "lists/widgetDevices:register",
                    args = mapOf(
                        "installationId" to application.widgetStateStore.installationId(),
                        "fcmToken" to fcmToken,
                    ),
                )
            }
        }.isSuccess
    }

    /** Refreshes every placed widget: the selected lists and the Home summary. False asks for a retry. */
    suspend fun refreshWidgets(): Boolean {
        if (!application.configuration.isConfigured) return true
        val hasHomeWidget = GlanceAppWidgetManager(application).getGlanceIds(DomaHomeWidget::class.java).isNotEmpty()
        val hasSelections = application.widgetStateStore.readSelections().isNotEmpty()
        // Signed out with only the Home widget: nothing to fetch, and clearing the device again
        // would end a sign-in under way. It just shows "Signed out". A login refused elsewhere (the
        // Convex client forgets it itself) still owes one clear, which removes the saved summary.
        if (!hasSelections && (!hasHomeWidget || !application.deviceLogin.isLinked())) {
            if (hasHomeWidget && application.widgetStateStore.readHomeSummary() != null) {
                application.account.clearDevice(forgetLogin = false)
            } else if (hasHomeWidget) {
                redrawHomeWidgets(application)
            }
            return true
        }
        // Whatever happens, the Home widget redraws from its saved summary and sets its next alarm,
        // so a refresh that fails (no signal after a restart) never leaves it frozen.
        return try {
            refresh(hasHomeWidget)
        } finally {
            redrawHomeWidgets(application)
        }
    }

    private suspend fun refresh(hasHomeWidget: Boolean): Boolean {
        val deviceLogin = application.deviceLogin
        // A sign-out or a new sign-in during this refresh ends it: nothing it fetched may be saved.
        val session = deviceLogin.session()
        val isCurrent = { deviceLogin.session() == session }
        when (deviceLogin.token()) {
            is DeviceTokenResult.Issued -> Unit
            DeviceTokenResult.Unreachable, DeviceTokenResult.Superseded -> return false
            // Refused or gone: nothing on this phone may keep showing the household's lists. The
            // refused login is already forgotten; a login linked since is left alone.
            DeviceTokenResult.Rejected, DeviceTokenResult.NotLinked -> {
                if (deviceLogin.isLinked()) return false
                application.account.clearDevice(forgetLogin = false)
                return true
            }
        }
        var hasTransientFailure = application.configuration.firebase.isConfigured && !registerAuthenticatedDevice(isCurrent)
        application.widgetStateStore.readSelections()
            .map { selection -> selection.listPublicId }
            .distinct()
            .forEach { publicId ->
                if (application.widgetSnapshotRepository.refreshList(publicId, isCurrent) is SnapshotRefreshResult.TransientFailure) {
                    hasTransientFailure = true
                }
            }
        if (hasHomeWidget && !application.homeWidgetRepository.refresh(isCurrent)) hasTransientFailure = true
        updateAllWidgets()
        return !hasTransientFailure && isCurrent()
    }

    private suspend fun updateAllWidgets() {
        val context = application.applicationContext
        val manager = GlanceAppWidgetManager(context)
        manager.getGlanceIds(DomaListWidget::class.java).forEach { glanceId ->
            refreshDomaWidget(context, glanceId)
        }
    }
}
