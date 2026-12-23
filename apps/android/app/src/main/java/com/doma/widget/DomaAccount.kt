package com.doma.widget

import android.os.Build
import androidx.glance.appwidget.GlanceAppWidgetManager
import com.clerk.api.Clerk
import com.clerk.api.network.serialization.ClerkResult
import com.clerk.api.session.GetTokenOptions
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Signing this phone in and out. Clerk is used only to sign in and link the device; the Clerk session
 * then ends and the app follows the device login. Signing out clears the phone first, so it is
 * immediate offline, and then tells the server as far as the network allows.
 */
class DomaAccount(
    private val application: DomaApplication,
    private val deviceLogin: DomaDeviceLogin,
    private val http: DomaConvexHttp,
) {
    private val spentSession = SpentClerkSession(application)

    val isSignedIn: Boolean
        get() = deviceLogin.isLinked()

    /** Links this device from the active Clerk session, then ends that session. */
    suspend fun linkFromClerk(): DeviceLinkResult {
        val clerkToken = when (
            val result = runCatching {
                Clerk.auth.getToken(GetTokenOptions(template = CONVEX_JWT_TEMPLATE, skipCache = true))
            }.getOrNull()
        ) {
            is ClerkResult.Success -> result.value
            else -> return DeviceLinkResult.Unreachable
        }
        val linked = deviceLogin.link(clerkToken, Build.MODEL.take(MAX_LABEL_LENGTH))
        // A refused account must not come straight back with the same Clerk session.
        if (linked != DeviceLinkResult.Unreachable) endClerkSession()
        return linked
    }

    /** Whether a Clerk session is waiting to be linked. One left over from an earlier login is ended instead. */
    suspend fun hasUnlinkedClerkSession(): Boolean {
        val session = Clerk.activeSession ?: return false
        if (!spentSession.matches(session.id)) return true
        endClerkSession()
        return false
    }

    suspend fun signOut() {
        val login = deviceLogin.currentLogin()
        val installationId = application.widgetStateStore.readInstallationId()
        clearDevice(forgetLogin = true)

        val (credential, heldToken) = login ?: return
        // Outlives the screen, so leaving it does not cancel the server half.
        application.backgroundScope.launch { signOutOnServer(credential, heldToken, installationId) }
    }

    private suspend fun signOutOnServer(credential: DeviceCredential, heldToken: String?, installationId: String?) {
        withTimeoutOrNull(SERVER_SIGN_OUT_TIMEOUT_MS) {
            val token = deviceLogin.tokenForSignOut(credential, heldToken) ?: return@withTimeoutOrNull
            if (installationId != null) {
                runCatching {
                    http.call("mutation", "lists/widgetDevices:unregister", mapOf("installationId" to installationId), token)
                }
            }
            deviceLogin.revoke(credential, token)
        }
    }

    /**
     * Forgets everything signed in on this phone: the device login, the widgets' lists and the
     * Firebase registration. Used on sign-out and when the server refuses the device login.
     */
    suspend fun clearDevice(forgetLogin: Boolean) {
        // First: forgetting the login shows the sign-in screen, which links any session still usable.
        spendClerkSession()
        if (forgetLogin) deviceLogin.forget()
        application.widgetStateStore.clear()
        application.listsPlace.clear()
        if (application.configuration.isConfigured) runCatching { application.convexClient.logout(application) }
        if (application.configuration.firebase.isConfigured) {
            // Not awaited: an old token the server still holds is retired on its next send.
            runCatching { FirebaseMessaging.getInstance().deleteToken() }
        }
        endClerkSession()
        val manager = GlanceAppWidgetManager(application)
        manager.getGlanceIds(DomaListWidget::class.java).forEach { glanceId -> refreshDomaWidget(application, glanceId) }
        redrawHomeWidgets(application)
    }

    private fun spendClerkSession() {
        if (application.configuration.isConfigured) Clerk.activeSession?.let { spentSession.remember(it.id) }
    }

    private suspend fun endClerkSession() {
        if (!application.configuration.isConfigured) return
        spendClerkSession()
        runCatching { if (Clerk.activeSession != null) Clerk.auth.signOut() }
    }

    private companion object {
        const val CONVEX_JWT_TEMPLATE = "convex"
        const val MAX_LABEL_LENGTH = 40
        const val SERVER_SIGN_OUT_TIMEOUT_MS = 30_000L
    }
}
