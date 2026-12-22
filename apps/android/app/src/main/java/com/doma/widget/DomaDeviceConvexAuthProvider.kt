package com.doma.widget

import android.content.Context
import dev.convex.android.AuthProvider

/** The device's failure to get a token, kept so callers can tell a refused login from a passing fault. */
class DeviceLoginException(val result: DeviceTokenResult) : Exception("Device login unavailable: ${result::class.simpleName}")

/**
 * Gives the Convex client this device's login token. Sign-in and sign-out go through [DomaAccount].
 *
 * [login] reuses a token with time left. The client calls [loginFromCache] itself, on every reconnect
 * and after Convex refused the current token, so that always swaps for a new one: handing a refused
 * token back would retry it forever. Only an ended login clears the client's token. A fault that may
 * pass leaves it alone, because a cleared client stays signed out when the connection returns.
 */
class DomaDeviceConvexAuthProvider(
    private val deviceLogin: DomaDeviceLogin,
    private val onRejected: () -> Unit,
) : AuthProvider<String> {
    override suspend fun login(context: Context, onIdToken: (String?) -> Unit): Result<String> =
        authenticate(forceRefresh = false, onIdToken)

    override suspend fun loginFromCache(onIdToken: (String?) -> Unit): Result<String> =
        authenticate(forceRefresh = true, onIdToken)

    override suspend fun logout(context: Context): Result<Void?> = Result.success(null)

    override fun extractIdToken(authResult: String): String = authResult

    private suspend fun authenticate(forceRefresh: Boolean, onIdToken: (String?) -> Unit): Result<String> {
        val result = deviceLogin.token(forceRefresh)
        when (result) {
            // Returned, not pushed: a push would authenticate the client a second time.
            is DeviceTokenResult.Issued -> return Result.success(result.token)
            DeviceTokenResult.Unreachable, DeviceTokenResult.Superseded -> Unit
            DeviceTokenResult.NotLinked -> onIdToken(null)
            DeviceTokenResult.Rejected -> {
                onIdToken(null)
                onRejected()
            }
        }
        return Result.failure(DeviceLoginException(result))
    }
}
