package com.doma.widget

import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DomaDeviceConvexAuthProviderTest {
    private val storage = object : DeviceCredentialStorage {
        var credential: DeviceCredential? = DeviceCredential("device_1", "secret-one")
        override fun read() = credential
        override fun save(credential: DeviceCredential) {
            this.credential = credential
        }
        override fun delete() {
            credential = null
        }
    }
    private var exchanges = 0
    private var exchange: () -> DeviceExchangeResult = { DeviceExchangeResult.Issued("token-$exchanges", Long.MAX_VALUE) }
    private val transport = object : DeviceLoginTransport {
        override suspend fun link(clerkToken: String, label: String) = error("unused")
        override suspend fun exchange(secret: String): DeviceExchangeResult {
            exchanges += 1
            return this@DomaDeviceConvexAuthProviderTest.exchange()
        }
        override suspend fun revoke(deviceId: String, token: String) = Unit
    }
    private val pushed = mutableListOf<String?>()
    private var rejections = 0
    private val deviceLogin = DomaDeviceLogin(storage, transport)
    private val provider = DomaDeviceConvexAuthProvider(deviceLogin, onRejected = { rejections += 1 })

    private suspend fun refresh() = provider.loginFromCache { pushed += it }

    @Test
    fun `a refresh always swaps for a new token, since Convex may have refused the current one`() = runBlocking {
        deviceLogin.token()

        assertEquals("token-2", refresh().getOrThrow())
        assertEquals("token-3", refresh().getOrThrow())
    }

    @Test
    fun `a refresh that cannot reach the server leaves the client signed in`() = runBlocking {
        exchange = { throw IOException("offline") }

        assertTrue(refresh().isFailure)

        assertEquals(emptyList<String?>(), pushed)
        assertTrue(deviceLogin.linked.value)
        assertEquals(0, rejections)
    }

    @Test
    fun `a refused login signs the client out and says so once`() = runBlocking {
        exchange = { DeviceExchangeResult.Rejected }

        assertTrue(refresh().isFailure)
        assertTrue(refresh().isFailure)

        assertEquals(listOf<String?>(null, null), pushed)
        assertEquals(false, deviceLogin.linked.value)
        assertEquals(1, rejections)
    }
}
