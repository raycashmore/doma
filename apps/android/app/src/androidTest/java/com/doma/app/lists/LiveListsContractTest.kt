package com.doma.app.lists

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.doma.widget.BuildConfig
import com.doma.widget.DomaApplication
import com.doma.widget.SignInResult
import com.doma.widget.signInWithTicket
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/** The Convex functions are called by name, so only a real backend can prove them. Run with `scripts/test-live.sh`. */
@RunWith(AndroidJUnit4::class)
class LiveListsContractTest {
    private val application = InstrumentationRegistry.getInstrumentation().targetContext.applicationContext as DomaApplication
    private val client get() = application.listsClient
    private lateinit var listId: String

    @Serializable
    private data class CreatedList(val publicId: String)

    @Before
    fun createFixtureList() = runBlocking {
        check(BuildConfig.DOMA_CONVEX_URL.startsWith("http://127.0.0.1:")) { "Live tests run only against a local backend" }
        if (!application.account.isSignedIn) {
            val ticket = InstrumentationRegistry.getArguments().getString("ticket").orEmpty()
            assertEquals(SignInResult.SignedIn, application.signInWithTicket(ticket))
        }
        eventually(client.visibleLists()) { true }
        listId = application.convexClient
            .mutation<CreatedList>("lists/mutations:createList", mapOf("name" to "Live test list", "visibility" to "personal"))
            .publicId
    }

    @After
    fun deleteFixtureList() = runBlocking {
        if (::listId.isInitialized) {
            application.convexClient.mutation<JsonElement>("lists/mutations:deleteList", mapOf("publicId" to listId))
        }
        Unit
    }

    private suspend fun <T> eventually(query: Flow<Result<T>>, matches: (T) -> Boolean): T =
        withTimeout(15_000) { query.map { it.getOrThrow() }.filter(matches).first() }

    private suspend fun items(matches: (DomaListItems) -> Boolean) = eventually(client.items(listId)) { it != null && matches(it) }!!

    @Test
    fun anItemIsAddedEditedTickedOffAndReopened() = runBlocking {
        val list = eventually(client.visibleLists()) { lists -> lists.any { it.publicId == listId } }.first { it.publicId == listId }
        assertEquals(DomaList(listId, "Live test list", ListVisibility.Personal), list)

        client.addItem(listId, "Milk")
        client.addItem(listId, "Eggs")
        val added = items { it.activeItems.size == 2 }
        assertEquals(listOf("Milk", "Eggs"), added.activeItems.map { it.title })
        val milk = added.activeItems.first().id

        client.renameItem(milk, "Oat milk")
        client.setItemNotes(milk, "Two")
        assertEquals("Oat milk" to "Two", items { it.activeItems.first().notes == "Two" }.activeItems.first().run { title to notes })
        client.setItemNotes(milk, "")
        assertTrue(items { it.activeItems.first().notes.isNullOrEmpty() }.activeItems.isNotEmpty())

        client.setCompleted(milk, true)
        assertEquals(listOf("Eggs"), items { it.completedItems.isNotEmpty() }.activeItems.map { it.title })
        client.setCompleted(milk, false)
        assertEquals(listOf("Eggs", "Oat milk"), items { it.completedItems.isEmpty() }.activeItems.map { it.title })
    }

    @Test
    fun aListThatDoesNotExistIsNull() = runBlocking {
        assertEquals(null, eventually(client.items("list_missing")) { true })
    }
}
