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

    @Before
    fun createFixtureList() = runBlocking {
        check(BuildConfig.DOMA_CONVEX_URL.startsWith("http://127.0.0.1:")) { "Live tests run only against a local backend" }
        if (!application.account.isSignedIn) {
            val ticket = InstrumentationRegistry.getArguments().getString("ticket").orEmpty()
            assertEquals(SignInResult.SignedIn, application.signInWithTicket(ticket))
        }
        eventually(client.visibleLists()) { true }
        listId = client.createList("Live test list", ListVisibility.Personal)
    }

    @After
    fun deleteFixtureList() = runBlocking {
        if (::listId.isInitialized) client.deleteList(listId)
        Unit
    }

    private suspend fun <T> eventually(query: Flow<Result<T>>, matches: (T) -> Boolean): T =
        withTimeout(15_000) { query.map { it.getOrThrow() }.filter(matches).first() }

    private suspend fun items(matches: (DomaListItems) -> Boolean) = eventually(client.items(listId)) { it != null && matches(it) }!!

    @Test
    fun anItemIsAddedEditedTickedOffAndReopened() = runBlocking {
        val list = eventually(client.visibleLists()) { lists -> lists.any { it.publicId == listId } }.first { it.publicId == listId }
        assertEquals(DomaList(listId, "Live test list", ListVisibility.Personal), list)

        client.addItems(listId, listOf("Milk", "Eggs"))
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
    fun itemsAreReorderedDeletedAndCleared() = runBlocking {
        client.addItems(listId, listOf("Milk", "Eggs", "Bread"))
        val (milk, eggs, bread) = items { it.activeItems.size == 3 }.activeItems.map { it.id }

        client.reorderItem(bread, 0)
        assertEquals(listOf(bread, milk, eggs), items { it.activeItems.first().id == bread }.activeItems.map { it.id })

        client.deleteItem(eggs)
        items { list -> list.activeItems.map { it.id } == listOf(bread, milk) }

        client.setCompleted(milk, true)
        items { it.completedItems.size == 1 }
        client.clearCompletedItems(listId)
        assertEquals(listOf(bread), items { it.completedItems.isEmpty() }.activeItems.map { it.id })
    }

    @Test
    fun aListIsRenamedAndReordered() = runBlocking {
        client.renameList(listId, "Renamed test list")
        items { it.list.name == "Renamed test list" }

        fun personal(lists: List<DomaList>) = lists.filter { it.visibility == ListVisibility.Personal }.map { it.publicId }
        val another = client.createList("Another live test list", ListVisibility.Personal)
        try {
            val before = eventually(client.visibleLists()) { lists -> personal(lists).containsAll(listOf(listId, another)) }
            client.reorderList(another, personal(before).indexOf(listId))
            eventually(client.visibleLists()) { lists -> personal(lists).run { indexOf(another) == indexOf(listId) - 1 } }
        } finally {
            client.deleteList(another)
        }
        Unit
    }

    /** Puts the development person's own choices back afterwards. */
    @Test
    fun aListBecomesTheDefaultAndTheGroceriesList() = runBlocking {
        val default = eventually(client.defaultList()) { true }
        val groceries = eventually(client.groceriesList()) { true }
        try {
            client.setDefaultList(listId)
            client.setGroceriesList(listId)
            eventually(client.defaultList()) { it?.publicId == listId }
            eventually(client.groceriesList()) { it?.publicId == listId }
        } finally {
            default?.let { client.setDefaultList(it.publicId) }
            groceries?.let { client.setGroceriesList(it.publicId) }
        }
        Unit
    }

    @Test
    fun aListThatDoesNotExistIsNull() = runBlocking {
        assertEquals(null, eventually(client.items("list_missing")) { true })
    }
}
