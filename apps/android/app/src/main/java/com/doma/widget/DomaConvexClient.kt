package com.doma.widget

import android.content.Context
import dev.convex.android.AuthState
import dev.convex.android.ConvexClientWithAuth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.JsonElement

object DomaConvexClient {
    /** [onRejected] runs when the server refuses this device's login while the client is using it. */
    fun create(
        configuration: DomaConfiguration,
        deviceLogin: DomaDeviceLogin,
        onRejected: () -> Unit,
    ): ConvexClientWithAuth<String> {
        require(configuration.isConfigured) { "Doma Android companion is not configured" }

        return ConvexClientWithAuth(
            deploymentUrl = configuration.convexUrl,
            authProvider = DomaDeviceConvexAuthProvider(deviceLogin, onRejected),
        )
    }
}

private val loginLock = Mutex()

/**
 * Logs the client in with the device login unless it already is. The client sends no token until
 * then, and refreshes it itself afterwards. A refused login fails with [DeviceLoginException].
 * Callers at the same time share one login.
 */
suspend fun ConvexClientWithAuth<String>.ensureLoggedIn(context: Context): Result<Unit> = loginLock.withLock {
    if (authState.value is AuthState.Authenticated) Result.success(Unit) else login(context).map { }
}

/** Runs [load] only once [login] succeeds, so no Convex call goes out without the device login. */
internal suspend fun <T> loggedIn(login: suspend () -> Result<Unit>, load: suspend () -> T): T {
    login().getOrThrow()
    return load()
}

/** [subscribe], once the client is logged in. */
fun <T> ConvexClientWithAuth<String>.loggedInQuery(context: Context, subscribe: () -> Flow<Result<T>>): Flow<Result<T>> = flow {
    ensureLoggedIn(context).getOrThrow()
    emitAll(subscribe())
}

/** Throws when the change is not saved. Any reply will do: the live query brings the change back. */
suspend fun ConvexClientWithAuth<String>.loggedInMutation(context: Context, name: String, args: Map<String, Any?>) {
    ensureLoggedIn(context).getOrThrow()
    mutation<JsonElement>(name, args)
}
