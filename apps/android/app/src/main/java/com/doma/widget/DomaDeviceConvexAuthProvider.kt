package com.doma.widget

import android.content.Context
import dev.convex.android.AuthProvider

/** The device's failure to get a token, kept so callers can tell a refused login from a passing fault. */
class DeviceLoginException(val result: DeviceTokenResult) : Exception("Device login unavailable: ${result::class.simpleName}")

/** Gives the Convex client this device's login token. Sign-in and sign-out go through [DomaAccount]. */
class DomaDeviceConvexAuthProvider(
    private val deviceLogin: DomaDeviceLogin,
) : AuthProvider<String> {
    override suspend fun login(context: Context, onIdToken: (String?) -> Unit): Result<String> = authenticate(onIdToken)

    override suspend fun loginFromCache(onIdToken: (String?) -> Unit): Result<String> = authenticate(onIdToken)

    override suspend fun logout(context: Context): Result<Void?> = Result.success(null)

    override fun extractIdToken(authResult: String): String = authResult

    private suspend fun authenticate(onIdToken: (String?) -> Unit): Result<String> =
        when (val result = deviceLogin.token()) {
            is DeviceTokenResult.Issued -> {
                onIdToken(result.token)
                Result.success(result.token)
            }

            else -> {
                onIdToken(null)
                Result.failure(DeviceLoginException(result))
            }
        }
}
