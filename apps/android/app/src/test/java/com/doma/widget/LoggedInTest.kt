package com.doma.widget

import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Test

class LoggedInTest {
    @Test
    fun `a refused login stops the call before it reaches Convex`() = runBlocking {
        val refused = DeviceLoginException(DeviceTokenResult.Rejected)
        var called = false

        val result = runCatching {
            loggedIn(login = { Result.failure(refused) }) { called = true }
        }

        assertFalse(called)
        assertSame(refused, result.exceptionOrNull())
    }

    @Test
    fun `a successful login lets the call through`() = runBlocking {
        val calls = mutableListOf<String>()

        val result = loggedIn(login = { calls += "login"; Result.success(Unit) }) { calls += "query"; "lists" }

        assertEquals("lists", result)
        assertEquals(listOf("login", "query"), calls)
    }
}
