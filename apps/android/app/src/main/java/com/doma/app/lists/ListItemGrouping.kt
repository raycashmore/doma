package com.doma.app.lists

import java.text.Collator
import java.time.Instant
import java.time.ZoneId

data class ListItemGroup(val id: String, val label: String, val items: List<DomaListItem>)

/**
 * These items grouped by [property]. A port of the web's `grouping.ts`; `ListItemGroupingTest` repeats
 * its cases, so keep them in step. Items arrive in manual order, which each group keeps. Missing
 * values go to a final Unassigned group, so no item is hidden by grouping.
 */
fun List<DomaListItem>.groupedBy(property: DomaListProperty, zone: ZoneId = ZoneId.systemDefault()): List<ListItemGroup> {
    fun DomaListItem.value() = propertyValues.firstOrNull { it.propertyId == property.id }

    val assigned = when (property.kind) {
        ListPropertyKind.Text -> {
            fun DomaListItem.text() = value()?.textValue?.trim()?.takeIf { it.isNotEmpty() }
            buckets { it.text()?.lowercase() }
                .toSortedMap(compareBy<String, Any>(Collator.getInstance()) { it }.thenBy { it })
                // The first spelling seen labels the group, as on the web.
                .map { (key, items) -> ListItemGroup("text:$key", items.first().text().orEmpty(), items) }
        }

        ListPropertyKind.Number -> buckets { it.value()?.numberValue }
            .toSortedMap()
            .map { (number, items) -> ListItemGroup("number:$number", PropertyValueFormat.number(number), items) }

        ListPropertyKind.Date -> buckets { item ->
            item.value()?.dateValue?.let { Instant.ofEpochMilli(it.toLong()).atZone(zone).toLocalDate() }
        }
            .toSortedMap()
            .map { (day, items) -> ListItemGroup("date:$day", PropertyValueFormat.date(day), items) }

        ListPropertyKind.Checkbox -> {
            val byAnswer = buckets { it.value()?.checkboxValue }
            listOf(true to "Yes", false to "No").mapNotNull { (answer, label) ->
                byAnswer[answer]?.let { ListItemGroup("checkbox:$answer", label, it) }
            }
        }

        ListPropertyKind.Select -> {
            val byOption = buckets { it.value()?.selectOptionId }
            property.options.orEmpty().mapNotNull { option ->
                byOption[option.id]?.let { ListItemGroup("select:${option.id}", option.label, it) }
            }
        }
    }

    // Worked out from what is left, so a value for a removed option counts as Unassigned.
    val assignedIds = assigned.flatMap { group -> group.items.map { it.id } }.toSet()
    val unassigned = filter { it.id !in assignedIds }
    return if (unassigned.isEmpty()) assigned else assigned + ListItemGroup("unassigned", "Unassigned", unassigned)
}

/** Items by [key], leaving out those without one. */
private fun <K : Any> List<DomaListItem>.buckets(key: (DomaListItem) -> K?): Map<K, List<DomaListItem>> {
    val buckets = linkedMapOf<K, MutableList<DomaListItem>>()
    for (item in this) key(item)?.let { buckets.getOrPut(it) { mutableListOf() } += item }
    return buckets
}
