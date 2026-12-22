package com.doma.widget

import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.Serializable

/** This device's login: returned once by `devices/login:link`, then stored encrypted. */
@Serializable
data class DeviceCredential(
    val deviceId: String,
    val secret: String,
) {
    /** Never the secret, so printing one by mistake reveals nothing. */
    override fun toString(): String = "DeviceCredential(deviceId=$deviceId, secret=<redacted>)"
}

/** Where the credential lives. `read` throws when storage cannot be read, which is not the same as signed out. */
interface DeviceCredentialStorage {
    fun read(): DeviceCredential?
    fun save(credential: DeviceCredential)
    fun delete()
}

sealed interface DeviceExchangeResult {
    class Issued(val token: String, val expiresAt: Long) : DeviceExchangeResult {
        override fun toString(): String = "Issued(token=<redacted>)"
    }

    data object Rejected : DeviceExchangeResult
}

/** The server calls. Each throws on any network or server fault. */
interface DeviceLoginTransport {
    /** Throws [ConvexUnauthenticatedException] when Convex refuses the Clerk token. */
    suspend fun link(clerkToken: String, label: String): DeviceCredential
    suspend fun exchange(secret: String): DeviceExchangeResult
    suspend fun revoke(deviceId: String, token: String)
}

sealed interface DeviceTokenResult {
    class Issued(val token: String) : DeviceTokenResult {
        override fun toString(): String = "Issued(token=<redacted>)"
    }

    /** No login on this device. */
    data object NotLinked : DeviceTokenResult

    /** The server refused the login (revoked, unused for 60 days, or the account is gone). It has been forgotten here. */
    data object Rejected : DeviceTokenResult

    /** Anything that may pass: no connection, unreadable storage, a server fault. The login is kept. */
    data object Unreachable : DeviceTokenResult

    /** The login was forgotten or replaced while the exchange ran. Ask again. */
    data object Superseded : DeviceTokenResult
}

enum class DeviceLinkResult { Linked, Rejected, Unreachable }

/**
 * A Clerk sign-in links the device once; after that the stored secret is swapped for an hour-long
 * Convex token, so the device stays signed in past Clerk's 7-day session limit. Only an explicit
 * rejection from the exchange ends the login. Mirrors `DomaDeviceLogin.swift`. Secrets and tokens
 * never reach a log or an error.
 */
class DomaDeviceLogin(
    private val storage: DeviceCredentialStorage,
    private val transport: DeviceLoginTransport,
    private val now: () -> Long = System::currentTimeMillis,
) {
    private class Cached(val token: String, val expiresAt: Long, val credential: DeviceCredential)

    private val exchangeLock = Mutex()

    @Volatile
    private var cached: Cached? = null

    /** Bumped when the login is forgotten, so an exchange that started before cannot bring it back. */
    private val generation = AtomicInteger()

    private val _linked = MutableStateFlow(isLinked())

    /** [isLinked], followed live: false as soon as the login is forgotten here or refused by the server. */
    val linked: StateFlow<Boolean> = _linked.asStateFlow()

    /** Changes whenever the login is forgotten or replaced, so work begun under one login can tell it has ended. */
    fun session(): Int = generation.get()

    fun isLinked(): Boolean = runCatching { storage.read() != null }.getOrDefault(true)

    suspend fun link(clerkToken: String, label: String): DeviceLinkResult {
        val credential = try {
            transport.link(clerkToken, label)
        } catch (_: ConvexUnauthenticatedException) {
            return DeviceLinkResult.Rejected
        } catch (_: Exception) {
            return DeviceLinkResult.Unreachable
        }
        forget()
        return runCatching { storage.save(credential) }
            .onSuccess { _linked.value = true }
            .fold(onSuccess = { DeviceLinkResult.Linked }, onFailure = { DeviceLinkResult.Unreachable })
    }

    /**
     * A Convex token for this device, exchanging the secret only when the current token is near expiry,
     * or always with [forceRefresh], for when Convex refused the current one.
     */
    suspend fun token(forceRefresh: Boolean = false): DeviceTokenResult = exchangeLock.withLock {
        val credential = try {
            storage.read()
        } catch (_: Exception) {
            return DeviceTokenResult.Unreachable
        } ?: run {
            cached = null
            return DeviceTokenResult.NotLinked
        }

        cached?.let { current ->
            if (!forceRefresh && current.credential == credential && current.expiresAt - REFRESH_MARGIN_MS > now()) {
                return DeviceTokenResult.Issued(current.token)
            }
        }

        val started = generation.get()
        val result = try {
            transport.exchange(credential.secret)
        } catch (_: Exception) {
            return DeviceTokenResult.Unreachable
        }
        if (started != generation.get()) return DeviceTokenResult.Superseded

        when (result) {
            is DeviceExchangeResult.Issued -> {
                cached = Cached(result.token, result.expiresAt, credential)
                DeviceTokenResult.Issued(result.token)
            }

            DeviceExchangeResult.Rejected -> {
                // Only forget the login the server refused, not one linked since.
                if (runCatching { storage.read() }.getOrNull() == credential) forget()
                DeviceTokenResult.Rejected
            }
        }
    }

    /** The stored login and an unexpired token, read without the network, for signing out. */
    fun currentLogin(): Pair<DeviceCredential, String?>? {
        val credential = runCatching { storage.read() }.getOrNull() ?: return null
        val token = cached?.takeIf { current -> current.credential == credential && current.expiresAt > now() }?.token
        return credential to token
    }

    /** A token for the server half of signing out: the one held, or a fresh exchange of the captured login. */
    suspend fun tokenForSignOut(credential: DeviceCredential, heldToken: String?): String? =
        heldToken ?: when (val exchanged = runCatching { transport.exchange(credential.secret) }.getOrNull()) {
            is DeviceExchangeResult.Issued -> exchanged.token
            else -> null
        }

    /** Revokes a login on the server, as far as the network allows. */
    suspend fun revoke(credential: DeviceCredential, token: String) {
        runCatching { transport.revoke(credential.deviceId, token) }
    }

    /** Forgets the login on this device only. Never waits on an exchange in progress. */
    fun forget() {
        generation.incrementAndGet()
        cached = null
        runCatching { storage.delete() }
        _linked.value = false
    }

    internal companion object {
        /** A token with less than this left is replaced before use. */
        const val REFRESH_MARGIN_MS = 5 * 60 * 1000L
    }
}
