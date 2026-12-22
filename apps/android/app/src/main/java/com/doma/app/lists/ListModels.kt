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
)

@Serializable
data class DomaListItems(
    val list: DomaList,
    val activeItems: List<DomaListItem>,
    val completedItems: List<DomaListItem>,
)
