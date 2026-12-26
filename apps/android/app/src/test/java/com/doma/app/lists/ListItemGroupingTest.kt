package com.doma.app.lists

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.Locale
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Test

/** The cases of `apps/lists/src/lib/lists/grouping.test.ts`, as iOS repeats them. Items are in manual order. */
class ListItemGroupingTest {
    private val sydney = ZoneId.of("Australia/Sydney")

    private fun item(title: String, value: ListItemPropertyValue? = null) =
        DomaListItem(title, title, propertyValues = listOfNotNull(value))

    private fun property(kind: ListPropertyKind, vararg options: String) =
        DomaListProperty("p", "Property", kind, options.map { ListPropertyOption(it.lowercase(), it) })

    private fun List<ListItemGroup>.summary() = map { group -> "${group.label}: ${group.items.joinToString { it.title }}" }

    private fun at(day: Int, hour: Int = 12) =
        LocalDateTime.of(2026, 7, day, hour, 0).atZone(sydney).toInstant().toEpochMilli().toDouble()

    @Test
    fun `select groups follow the options, keep manual order and end with Unassigned`() {
        val items = listOf(
            item("Milk", ListItemPropertyValue("p", selectOptionId = "bakery")),
            item("Carrots", ListItemPropertyValue("p", selectOptionId = "produce")),
            item("Bananas", ListItemPropertyValue("p", selectOptionId = "produce")),
            item("Batteries"),
        )
        assertEquals(
            listOf("Produce: Carrots, Bananas", "Bakery: Milk", "Unassigned: Batteries"),
            items.groupedBy(property(ListPropertyKind.Select, "Produce", "Bakery", "Household")).summary(),
        )
    }

    @Test
    fun `a value for a removed option is Unassigned`() {
        val items = listOf(item("Milk", ListItemPropertyValue("p", selectOptionId = "gone")))
        assertEquals(listOf("Unassigned: Milk"), items.groupedBy(property(ListPropertyKind.Select, "Produce")).summary())
    }

    @Test
    fun `text groups ignore case and spaces and sort alphabetically`() {
        val items = listOf(
            item("Tea", ListItemPropertyValue("p", textValue = "Pantry")),
            item("Milk", ListItemPropertyValue("p", textValue = "dairy")),
            item("Yoghurt", ListItemPropertyValue("p", textValue = " Dairy ")),
            item("Batteries"),
            item("Foil", ListItemPropertyValue("p", textValue = "  ")),
        )
        assertEquals(
            listOf("dairy: Milk, Yoghurt", "Pantry: Tea", "Unassigned: Batteries, Foil"),
            items.groupedBy(property(ListPropertyKind.Text)).summary(),
        )
    }

    @Test
    fun `number groups sort by value`() {
        val items = listOf(
            item("Bananas", ListItemPropertyValue("p", numberValue = 10.0)),
            item("Apples", ListItemPropertyValue("p", numberValue = 2.0)),
            item("Bread"),
        )
        assertEquals(
            listOf("2: Apples", "10: Bananas", "Unassigned: Bread"),
            items.groupedBy(property(ListPropertyKind.Number)).summary(),
        )
    }

    @Test
    fun `date groups are local calendar days in order`() {
        val items = listOf(
            item("Later", ListItemPropertyValue("p", dateValue = at(12))),
            item("Early", ListItemPropertyValue("p", dateValue = at(11))),
            item("Same day", ListItemPropertyValue("p", dateValue = at(11, hour = 23))),
            item("No date"),
        )
        val groups = items.groupedBy(property(ListPropertyKind.Date), sydney)
        assertEquals(listOf("date:2026-07-11", "date:2026-07-12", "unassigned"), groups.map { it.id })
        assertEquals(listOf("Early", "Same day"), groups.first().items.map { it.title })
    }

    @Test
    fun `an unticked checkbox is not Unassigned`() {
        val items = listOf(
            item("Ordinary", ListItemPropertyValue("p", checkboxValue = false)),
            item("Urgent", ListItemPropertyValue("p", checkboxValue = true)),
            item("Unknown"),
        )
        assertEquals(
            listOf("Yes: Urgent", "No: Ordinary", "Unassigned: Unknown"),
            items.groupedBy(property(ListPropertyKind.Checkbox)).summary(),
        )
    }

    @Test
    fun `labels are plain numbers, and dates with the year only when it is not this one`() {
        assertEquals("1234.5", PropertyValueFormat.number(1234.5, Locale.UK))
        val today = LocalDate.of(2026, 12, 26)
        assertEquals("3 Dec", PropertyValueFormat.date(LocalDate.of(2026, 12, 3), today, Locale.UK))
        assertEquals("3 Jan 2027", PropertyValueFormat.date(LocalDate.of(2027, 1, 3), today, Locale.UK))
    }

    @Test
    fun `the server's list decodes with its properties and values`() {
        val list = Json { ignoreUnknownKeys = true }.decodeFromString<DomaListItems>(
            """{"list":{"publicId":"list_1","name":"Groceries","visibility":"shared"},
              "properties":[{"_id":"p","name":"Section","type":"select","position":0,"options":[{"id":"dairy","label":"Dairy"}],"categorisationInstruction":"Sort"}],
              "activeItems":[{"_id":"i","title":"Milk","propertyValues":[{"_id":"v","listPropertyId":"p","selectOptionId":"dairy"}]}],"completedItems":[]}""",
        )
        assertEquals(true, list.properties.single().isCategorised)
        assertEquals(listOf("Dairy: Milk"), list.activeItems.groupedBy(list.properties.single()).summary())
    }
}
