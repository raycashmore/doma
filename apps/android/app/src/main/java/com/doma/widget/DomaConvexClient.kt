package com.doma.widget

import dev.convex.android.AuthState
import dev.convex.android.ConvexClientWithAuth

object DomaConvexClient {
    fun create(configuration: DomaConfiguration, deviceLogin: DomaDeviceLogin): ConvexClientWithAuth<String> {
        require(configuration.isConfigured) { "Doma Android companion is not configured" }

        return ConvexClientWithAuth(
            deploymentUrl = configuration.convexUrl,
            authProvider = DomaDeviceConvexAuthProvider(deviceLogin),
        )
    }
}

/**
 * Logs the client in with the device login unless it already is. The client sends no token until
 * then, and refreshes it itself afterwards. A refused login fails with [DeviceLoginException].
 */
suspend fun ConvexClientWithAuth<String>.ensureLoggedIn(): Result<Unit> =
    if (authState.value is AuthState.Authenticated) Result.success(Unit) else loginFromCache().map { }

/** Runs [load] only once [login] succeeds, so no Convex call goes out without the device login. */
internal suspend fun <T> loggedIn(login: suspend () -> Result<Unit>, load: suspend () -> T): T {
    login().getOrThrow()
    return load()
}
