package com.doma.app.lists

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class ListVisibility {
    @SerialName("shared")
    Shared,

    @SerialName("personal")
    Personal,
}

@Serializable
data class DomaList(
    val publicId: String,
    val name: String,
    val visibility: ListVisibility,
)

@Serializable
data class DomaListItem(
    @SerialName("_id") val id: String,
    val title: String,
    val notes: String? = null,
    /** The app that added the item; null for items added in Doma. */
    val source: String? = null,
    val propertyValues: List<ListItemPropertyValue> = emptyList(),
) {
    val isFromPaprika: Boolean get() = source == "paprika"
}

/** The list a person has chosen for a job, such as their default or Groceries list. */
@Serializable
data class ChosenList(val publicId: String)

@Serializable
data class DomaListItems(
    val list: DomaList,
    val activeItems: List<DomaListItem>,
    val completedItems: List<DomaListItem>,
    val properties: List<DomaListProperty> = emptyList(),
)
