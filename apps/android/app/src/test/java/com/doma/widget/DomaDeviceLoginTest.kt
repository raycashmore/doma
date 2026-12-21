package com.doma.widget

import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DomaDeviceLoginTest {
    private val credential = DeviceCredential(deviceId = "device_1", secret = "secret-one")
    private var now = 1_000_000L

    private class FakeStorage(var credential: DeviceCredential? = null) : DeviceCredentialStorage {
        var unreadable = false

        override fun read(): DeviceCredential? {
            if (unreadable) throw IOException("locked")
            return credential
        }

        override fun save(credential: DeviceCredential) {
            this.credential = credential
        }

        override fun delete() {
            credential = null
        }
    }

    private class FakeTransport : DeviceLoginTransport {
        var exchanges = 0
        var nextExchange: suspend () -> DeviceExchangeResult = { DeviceExchangeResult.Issued("token-$exchanges", Long.MAX_VALUE) }
        var linked: suspend () -> DeviceCredential = { DeviceCredential("device_2", "secret-two") }
        val revoked = mutableListOf<String>()

        override suspend fun link(clerkToken: String, label: String): DeviceCredential = linked()

        override suspend fun exchange(secret: String): DeviceExchangeResult {
            exchanges += 1
            return nextExchange()
        }

        override suspend fun revoke(deviceId: String, token: String) {
            revoked += deviceId
        }
    }

    private fun login(storage: FakeStorage, transport: FakeTransport) = DomaDeviceLogin(storage, transport) { now }

    @Test
    fun `a device with no login is not linked`() = runBlocking {
        val deviceLogin = login(FakeStorage(), FakeTransport())

        assertFalse(deviceLogin.isLinked())
        assertEquals(DeviceTokenResult.NotLinked, deviceLogin.token())
    }

    @Test
    fun `a token is reused until five minutes before it expires`() = runBlocking {
        val transport = FakeTransport().apply {
            nextExchange = { DeviceExchangeResult.Issued("token-$exchanges", now + 60 * 60 * 1000L) }
        }
        val deviceLogin = login(FakeStorage(credential), transport)

        val first = deviceLogin.token() as DeviceTokenResult.Issued
        now += 54 * 60 * 1000L
        val reused = deviceLogin.token() as DeviceTokenResult.Issued
        now += 2 * 60 * 1000L
        val refreshed = deviceLogin.token() as DeviceTokenResult.Issued

        assertEquals("token-1", first.token)
        assertEquals("token-1", reused.token)
        assertEquals("token-2", refreshed.token)
        assertEquals(2, transport.exchanges)
    }

    @Test
    fun `callers at the same time share one exchange`() = runBlocking {
        val release = CompletableDeferred<Unit>()
        val transport = FakeTransport().apply {
            nextExchange = {
                release.await()
                DeviceExchangeResult.Issued("token-$exchanges", Long.MAX_VALUE)
            }
        }
        val deviceLogin = login(FakeStorage(credential), transport)

        val first = async { deviceLogin.token() }
        val second = async { deviceLogin.token() }
        release.complete(Unit)

        assertEquals("token-1", (first.await() as DeviceTokenResult.Issued).token)
        assertEquals("token-1", (second.await() as DeviceTokenResult.Issued).token)
        assertEquals(1, transport.exchanges)
    }

    @Test
    fun `a network failure keeps the login`() = runBlocking {
        val storage = FakeStorage(credential)
        val transport = FakeTransport().apply { nextExchange = { throw IOException("offline") } }
        val deviceLogin = login(storage, transport)

        assertEquals(DeviceTokenResult.Unreachable, deviceLogin.token())
        assertEquals(credential, storage.credential)
        assertTrue(deviceLogin.isLinked())
    }

    @Test
    fun `unreadable storage is not treated as signed out`() = runBlocking {
        val storage = FakeStorage(credential).apply { unreadable = true }
        val deviceLogin = login(storage, FakeTransport())

        assertEquals(DeviceTokenResult.Unreachable, deviceLogin.token())
        assertTrue(deviceLogin.isLinked())
    }

    @Test
    fun `a rejected login is forgotten`() = runBlocking {
        val storage = FakeStorage(credential)
        val transport = FakeTransport().apply { nextExchange = { DeviceExchangeResult.Rejected } }
        val deviceLogin = login(storage, transport)

        assertEquals(DeviceTokenResult.Rejected, deviceLogin.token())
        assertNull(storage.credential)
        assertFalse(deviceLogin.isLinked())
    }

    @Test
    fun `a rejection does not forget a login linked while the exchange ran`() = runBlocking {
        val storage = FakeStorage(credential)
        val newer = DeviceCredential("device_2", "secret-two")
        val transport = FakeTransport().apply {
            nextExchange = {
                storage.credential = newer
                DeviceExchangeResult.Rejected
            }
        }
        val deviceLogin = login(storage, transport)

        assertEquals(DeviceTokenResult.Rejected, deviceLogin.token())
        assertEquals(newer, storage.credential)
    }

    @Test
    fun `forgetting during an exchange keeps its token from being used`() = runBlocking {
        val storage = FakeStorage(credential)
        lateinit var deviceLogin: DomaDeviceLogin
        val transport = FakeTransport().apply {
            nextExchange = {
                deviceLogin.forget()
                DeviceExchangeResult.Issued("stale", Long.MAX_VALUE)
            }
        }
        deviceLogin = login(storage, transport)

        assertEquals(DeviceTokenResult.Superseded, deviceLogin.token())
        assertNull(deviceLogin.currentLogin())
    }

    @Test
    fun `linking changes the session so earlier work can tell it ended`() = runBlocking {
        val deviceLogin = login(FakeStorage(credential), FakeTransport())
        val before = deviceLogin.session()

        deviceLogin.link(clerkToken = "clerk", label = "Phone")

        assertTrue(before != deviceLogin.session())
    }

    @Test
    fun `linking replaces the previous login and its token`() = runBlocking {
        val storage = FakeStorage(credential)
        val transport = FakeTransport()
        val deviceLogin = login(storage, transport)
        deviceLogin.token()

        assertEquals(DeviceLinkResult.Linked, deviceLogin.link(clerkToken = "clerk", label = "Phone"))

        assertEquals(DeviceCredential("device_2", "secret-two"), storage.credential)
        assertEquals("token-2", (deviceLogin.token() as DeviceTokenResult.Issued).token)
    }

    @Test
    fun `linking reports a refused Clerk sign-in apart from a network failure`() = runBlocking {
        val storage = FakeStorage(credential)
        val transport = FakeTransport().apply { linked = { throw ConvexUnauthenticatedException() } }
        val deviceLogin = login(storage, transport)

        assertEquals(DeviceLinkResult.Rejected, deviceLogin.link(clerkToken = "clerk", label = "Phone"))
        transport.linked = { throw IOException("offline") }
        assertEquals(DeviceLinkResult.Unreachable, deviceLogin.link(clerkToken = "clerk", label = "Phone"))
        assertEquals(credential, storage.credential)
    }

    @Test
    fun `signing out offline still has the captured login to revoke later`() = runBlocking {
        val storage = FakeStorage(credential)
        val transport = FakeTransport()
        val deviceLogin = login(storage, transport)
        deviceLogin.token()

        val (captured, heldToken) = deviceLogin.currentLogin()!!
        deviceLogin.forget()

        assertFalse(deviceLogin.isLinked())
        val token = deviceLogin.tokenForSignOut(captured, heldToken)!!
        deviceLogin.revoke(captured, token)
        assertEquals(listOf("device_1"), transport.revoked)
    }

    @Test
    fun `printing a credential or token never shows the secret`() {
        assertFalse(credential.toString().contains("secret-one"))
        assertFalse(DeviceTokenResult.Issued("token-value").toString().contains("token-value"))
        assertFalse(DeviceExchangeResult.Issued("token-value", 0).toString().contains("token-value"))
    }
}
