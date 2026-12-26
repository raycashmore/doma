package com.doma.app.lists

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.doma.app.eventually
import com.doma.app.signedInToLocalBackend
import com.doma.widget.DomaApplication
import com.doma.widget.loggedInMutation
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/** The Convex functions are called by name, so only a real backend can prove them. Run with `scripts/test-live.sh`. */
@RunWith(AndroidJUnit4::class)
class LiveListsContractTest {
    private lateinit var application: DomaApplication
    private lateinit var client: ListsClient
    private lateinit var listId: String

    @Before
    fun createFixtureList() = runBlocking {
        application = signedInToLocalBackend()
        client = application.listsClient
        eventually(client.visibleLists()) { true }
        listId = client.createList("Live test list", ListVisibility.Personal)
    }

    @After
    fun deleteFixtureList() = runBlocking {
        if (::listId.isInitialized) client.deleteList(listId)
        Unit
    }

    private suspend fun items(matches: (DomaListItems) -> Boolean) = eventually(client.items(listId)) { it != null && matches(it) }!!

    /** Properties are set up on the web, so the app's own client cannot make one. */
    private suspend fun createSection() = application.convexClient.loggedInMutation(
        application,
        "lists/mutations:createListProperty",
        mapOf("listPublicId" to listId, "name" to "Section", "type" to "select", "options" to listOf(mapOf("id" to "dairy", "label" to "Dairy"))),
    )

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
    fun aListIsGroupedByAPropertyAndReturnedToManualOrder() = runBlocking {
        assertEquals(null, eventually(client.groupingPropertyId(listId)) { true })
        createSection()
        client.addItems(listId, listOf("Milk"))
        val list = items { it.properties.isNotEmpty() && it.activeItems.isNotEmpty() }
        val section = list.properties.single()
        assertEquals(listOf(ListPropertyOption("dairy", "Dairy")), section.options)

        application.convexClient.loggedInMutation(
            application,
            "lists/mutations:setListItemPropertyValue",
            mapOf("itemId" to list.activeItems.single().id, "propertyId" to section.id, "value" to mapOf("type" to "select", "optionId" to "dairy")),
        )
        assertEquals("dairy", items { it.activeItems.single().propertyValues.isNotEmpty() }.activeItems.single().propertyValues.single().selectOptionId)

        client.setGroupingProperty(listId, section.id)
        eventually(client.groupingPropertyId(listId)) { it == section.id }
        client.setGroupingProperty(listId, null)
        eventually(client.groupingPropertyId(listId)) { it == null }
        Unit
    }

    /** Stops short of the AI: the list has no items, so the server has nothing to send it. */
    @Test
    fun categorisingWithNothingUnassignedIsIdle() = runBlocking {
        createSection()
        val section = items { it.properties.isNotEmpty() }.properties.single()
        application.convexClient.loggedInMutation(
            application,
            "lists/mutations:setListPropertyCategorisation",
            mapOf("propertyId" to section.id, "instruction" to "Sort by supermarket section"),
        )
        assertTrue(items { it.properties.single().categorisationInstruction != null }.properties.single().isCategorised)
        assertEquals("idle", client.categoriseUnassigned(listId).status)
    }

    @Test
    fun aListThatDoesNotExistIsNull() = runBlocking {
        assertEquals(null, eventually(client.items("list_missing")) { true })
    }
}
